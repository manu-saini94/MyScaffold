package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ourstory.TestSupport;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The conversion queue's own decisions, with the converter and the table stood in. */
class ClipProcessorTest {

    private static final String ID = "01J0000000000000000000000A";
    private static final ClipTranscoder.Probe PROBE = new ClipTranscoder.Probe("mov", 640, 360, 2000, true, false);

    @TempDir Path data;

    private final ClipRepository clips = mock(ClipRepository.class);
    private final ClipTranscoder transcoder = mock(ClipTranscoder.class);
    private ClipStorage storage;
    private ClipProcessor processor;

    @BeforeEach
    void setUp() throws Exception {
        storage = spy(new ClipStorage(TestSupport.props(data.toString(), null, List.of("x"), 1024, 1)));
        processor = new ClipProcessor(clips, storage, transcoder);
        Clip clip = new Clip(ID, "w", "c", Clip.Status.PROCESSING, null, 640, 360, 2000, true, 4, null, 1,
                Instant.EPOCH, ClipEffects.NONE);
        when(clips.findById(ID)).thenReturn(Optional.of(clip));
        when(clips.findProcessing()).thenReturn(List.of(clip));
        when(transcoder.available()).thenReturn(true);
        when(transcoder.probe(any())).thenReturn(PROBE);
        doAnswer(call -> {
            Files.write(call.getArgument(2), new Mp4Builder().withAudio().build());
            return null;
        }).when(transcoder).convert(any(), any(), any(), anyLong());
        doAnswer(call -> {
            Files.write(call.getArgument(2), TestSupport.jpeg(java.awt.Color.PINK, 8, 8));
            return null;
        }).when(transcoder).poster(any(), anyLong(), any());
    }

    @AfterEach
    void stop() throws InterruptedException {
        processor.stop();
    }

    private Path source() throws IOException {
        Files.createDirectories(data.resolve("clips"));
        return Files.write(storage.source(ID), new byte[] {1, 2, 3});
    }

    private Path clipFile(String name) {
        return data.resolve("clips").resolve(ID + name);
    }

    @Test
    void resumeConvertsAClipLeftProcessingWhenItsSourceIsStillThere() throws Exception {
        source();
        when(clips.markReady(eq(ID), anyInt(), anyInt(), anyInt(), eq(true), anyLong(), eq("image/jpeg")))
                .thenReturn(true);

        processor.resume();

        verify(clips, timeout(5000)).markReady(eq(ID), eq(64), eq(64), anyInt(), eq(true), anyLong(),
                eq("image/jpeg"));
        verify(clips, never()).markFailed(any(), any());
    }

    @Test
    void resumeFailsAClipWhoseSourceIsGone() {
        processor.resume();

        verify(clips).markFailed(ID, "The conversion was interrupted. Upload the video again.");
        verify(clips, never()).markReady(any(), anyInt(), anyInt(), anyInt(), eq(true), anyLong(), any());
    }

    @Test
    void aClipDeletedWhileConvertingLeavesNoFilesBehind() throws Exception {
        source();
        when(clips.markReady(any(), anyInt(), anyInt(), anyInt(), eq(true), anyLong(), any())).thenReturn(false);

        processor.submit(ID);

        verify(clips, timeout(5000)).markReady(any(), anyInt(), anyInt(), anyInt(), eq(true), anyLong(), any());
        await(() -> !Files.exists(clipFile(".mp4")));
        assertThat(clipFile(".source")).doesNotExist();
        assertThat(clipFile(".poster.jpg")).doesNotExist();
    }

    @Test
    void aFailedPosterStillLeavesTheClipReadyWithoutOne() throws Exception {
        source();
        doAnswer(call -> {
            throw new IOException("no frame");
        }).when(transcoder).poster(any(), anyLong(), any());
        when(clips.markReady(any(), anyInt(), anyInt(), anyInt(), eq(true), anyLong(), any())).thenReturn(true);

        processor.submit(ID);

        verify(clips, timeout(5000)).markReady(eq(ID), eq(64), eq(64), anyInt(), eq(true), anyLong(), eq(null));
        verify(clips, never()).markFailed(any(), any());
        assertThat(clipFile(".mp4")).exists();
        assertThat(clipFile(".poster.jpg")).doesNotExist();
    }

    @Test
    void anOutputThatReachedTheSizeCapFailsWithAFixedMessage() throws Exception {
        source();
        doReturn(10L).when(storage).maxOutputBytes();

        processor.submit(ID);

        verify(clips, timeout(5000)).markFailed(ID, "The converted video would be too large.");
        verify(clips, never()).markReady(any(), anyInt(), anyInt(), anyInt(), eq(true), anyLong(), any());
        assertThat(clipFile(".mp4")).doesNotExist();
        assertThat(clipFile(".source")).doesNotExist();
    }

    private static void await(java.util.function.BooleanSupplier done) {
        org.awaitility.Awaitility.await().atMost(java.time.Duration.ofSeconds(5)).until(done::getAsBoolean);
    }
}
