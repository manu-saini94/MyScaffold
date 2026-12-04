package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ourstory.TestSupport;
import com.ourstory.common.RequestBodyTooLargeException;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The upload copy enforces its own cap as it reads (whatever the filter in front did), and keeps nothing past it. */
class VideoStorageTest {

    @TempDir Path data;

    /** {@code length} bytes, delivered a few at a time with no length known up front (like a chunked body). */
    private static InputStream trickle(long length) {
        return new InputStream() {
            private long left = length;

            @Override
            public int read() {
                return left-- > 0 ? 7 : -1;
            }

            @Override
            public int read(byte[] b, int off, int len) {
                if (left <= 0) {
                    return -1;
                }
                int n = (int) Math.min(Math.min(len, 1000), left);
                left -= n;
                return n;
            }
        };
    }

    private VideoStorage storage() {
        return new VideoStorage(TestSupport.props(data.toString(), null, List.of("x"), 1024, 1));
    }

    private long files() throws IOException {
        try (Stream<Path> all = Files.list(data.resolve("videos"))) {
            return all.count();
        }
    }

    @Test
    void anUploadUpToTheCapIsReceived() throws IOException {
        Path temp = storage().receive(trickle(10_000), 10_000);
        assertThat(Files.size(temp)).isEqualTo(10_000);
    }

    @Test
    void oneByteMoreFailsWhileReadingAndLeavesNothing() throws IOException {
        assertThatThrownBy(() -> storage().receive(trickle(10_001), 10_000))
                .isInstanceOf(RequestBodyTooLargeException.class);
        assertThat(files()).isZero();
    }

    @Test
    void aKeptVideoIsNamedByItsIdOnly() throws IOException {
        VideoStorage storage = storage();
        Path temp = storage.receive(trickle(10), 100);
        storage.keep(temp, "01J0000000000000000000000A");
        assertThat(storage.findVideo("01J0000000000000000000000A")).isPresent();
        assertThat(storage.findVideo("../01J0000000000000000000000A")).isEmpty();
        assertThatThrownBy(() -> storage.keep(temp, "../../evil")).isInstanceOf(IllegalArgumentException.class);
        // a plain name inside the folder is not an id either
        assertThatThrownBy(() -> storage.keep(temp, "not-an-id")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> storage.writePoster("not-an-id", "image/png", new byte[] {1}))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void leftoverTemporaryFilesAreSweptAtStartAndVideosKept() throws IOException {
        Path videos = Files.createDirectories(data.resolve("videos"));
        Files.write(videos.resolve("upload-123.tmp"), new byte[] {1});
        Files.write(videos.resolve("poster-456.tmp"), new byte[] {1});
        Files.write(videos.resolve("01J0000000000000000000000A.mp4"), new byte[] {1});
        storage().sweepTemporaryFiles();
        try (Stream<Path> all = Files.list(videos)) {
            assertThat(all.map(p -> p.getFileName().toString())).containsExactly("01J0000000000000000000000A.mp4");
        }
    }
}
