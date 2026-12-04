package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.ourstory.TestSupport;
import com.ourstory.common.ApiException;
import com.ourstory.common.UlidGenerator;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.HttpStatus;

/** The service's own rules, with the repository stood in: what is left on disk when a step fails, one upload at a time. */
class VideoServiceTest {

    @TempDir Path data;

    private final WallpaperVideoRepository repository = mock(WallpaperVideoRepository.class);

    private VideoService service() {
        VideoStorage storage = new VideoStorage(TestSupport.props(data.toString(), null, List.of("x"), 1024, 1));
        return new VideoService(repository, storage, new UlidGenerator(), Clock.fixed(Instant.EPOCH, ZoneOffset.UTC));
    }

    private List<String> files() throws IOException {
        Path videos = data.resolve("videos");
        if (!Files.isDirectory(videos)) {
            return List.of();
        }
        try (Stream<Path> all = Files.list(videos)) {
            return all.map(p -> p.getFileName().toString()).toList();
        }
    }

    @Test
    void aVideoWhoseRowCannotBeWrittenLeavesNoFileBehind() throws IOException {
        doThrow(new DataAccessResourceFailureException("disk")).when(repository).insert(any());
        VideoService service = service();
        assertThatThrownBy(() -> service.upload("Clip", new ByteArrayInputStream(new Mp4Builder().build())))
                .isInstanceOf(DataAccessResourceFailureException.class);
        assertThat(files()).isEmpty();
    }

    @Test
    void aPosterForAVideoDeletedMeanwhileIsRemovedAndAnswered404() throws IOException {
        String id = "01J0000000000000000000000A";
        WallpaperVideo video = new WallpaperVideo(id, "Clip", 64, 64, 2000, false, 10, null, List.of(), Instant.EPOCH);
        when(repository.findById(id)).thenReturn(Optional.of(video));
        when(repository.setPoster(anyString(), anyString(), anyList())).thenReturn(false);
        BufferedImage image = new BufferedImage(64, 64, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream png = new ByteArrayOutputStream();
        ImageIO.write(image, "png", png);

        assertThatThrownBy(() -> service().setPoster(id, png.toByteArray(), "#000000", "#000000", "#000000"))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.status()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThat(files()).isEmpty();
    }

    @Test
    void oneUploadAtATime() throws Exception {
        CountDownLatch reading = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        byte[] clip = new Mp4Builder().build();
        InputStream slow = new InputStream() {
            private final InputStream rest = new ByteArrayInputStream(clip);

            @Override
            public int read() throws IOException {
                return rest.read();
            }

            @Override
            public int read(byte[] b, int off, int len) throws IOException {
                reading.countDown();
                try {
                    release.await(10, TimeUnit.SECONDS);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                return rest.read(b, off, len);
            }
        };
        VideoService service = service();
        CompletableFuture<VideoService.VideoView> first = CompletableFuture.supplyAsync(() -> {
            try {
                return service.upload("First", slow);
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        });
        assertThat(reading.await(10, TimeUnit.SECONDS)).isTrue();

        assertThatThrownBy(() -> service.upload("Second", new ByteArrayInputStream(clip)))
                .isInstanceOfSatisfying(ApiException.class, e -> {
                    assertThat(e.status()).isEqualTo(HttpStatus.CONFLICT);
                    assertThat(e.code()).isEqualTo("upload-in-progress");
                });
        release.countDown();
        assertThat(first.get(10, TimeUnit.SECONDS).name()).isEqualTo("First");
        // and the next one goes through
        assertThat(service.upload("Third", new ByteArrayInputStream(clip)).name()).isEqualTo("Third");
    }
}
