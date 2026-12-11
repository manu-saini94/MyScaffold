package com.ourstory.video;

import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Converts uploads one at a time, in order. A clip stays PROCESSING (with its source file) until it is READY or
 * FAILED, so one interrupted by a restart is simply converted again at the next start.
 */
@Component
class ClipProcessor {

    private static final Logger log = LoggerFactory.getLogger(ClipProcessor.class);
    private static final String FAILED = "The video could not be converted.";
    private static final String TOO_LARGE = "The converted video would be too large.";

    private final ExecutorService worker = Executors.newSingleThreadExecutor(
            Thread.ofPlatform().name("clip-converter").daemon().factory());
    private final ClipRepository clips;
    private final ClipStorage storage;
    private final ClipTranscoder transcoder;

    ClipProcessor(ClipRepository clips, ClipStorage storage, ClipTranscoder transcoder) {
        this.clips = clips;
        this.storage = storage;
        this.transcoder = transcoder;
    }

    void submit(String clipId) {
        worker.execute(() -> process(clipId));
    }

    @EventListener(ApplicationReadyEvent.class)
    void resume() {
        for (Clip clip : clips.findProcessing()) {
            if (transcoder.available() && Files.isRegularFile(storage.source(clip.id()))) {
                submit(clip.id());
            } else {
                clips.markFailed(clip.id(), "The conversion was interrupted. Upload the video again.");
            }
        }
    }

    @PreDestroy
    void stop() throws InterruptedException {
        worker.shutdownNow();
        worker.awaitTermination(15, TimeUnit.SECONDS);
    }

    private void process(String id) {
        Path video = null;
        Path poster = null;
        try {
            if (clips.findById(id).filter(c -> c.status() == Clip.Status.PROCESSING).isEmpty()) {
                storage.delete(id);
                return;
            }
            Path source = storage.source(id);
            ClipTranscoder.Probe probe = transcoder.probe(source);
            if (!storage.hasSpaceFor(Files.size(source))) {
                fail(id, "The server's disk is nearly full.");
                return;
            }
            video = storage.workFile(".mp4");
            long cap = storage.maxOutputBytes();
            transcoder.convert(source, probe, video, cap);
            // ffmpeg stops quietly at its size cap, leaving a cut-short file that looks like a success.
            if (Files.size(video) >= cap) {
                fail(id, TOO_LARGE);
                return;
            }
            // Checks the result and zeroes anything left that says where or when.
            Mp4Inspector.Facts facts = Mp4Inspector.clean(video, ClipService.MAX_MILLIS);
            long size = Files.size(video);
            storage.keep(video, id);
            poster = storage.workFile(".jpg");
            String posterType = makePoster(id, facts.durationMillis(), poster);
            if (clips.markReady(id, facts.width(), facts.height(), (int) facts.durationMillis(), facts.hasAudio(),
                    size, posterType)) {
                Files.deleteIfExists(source);
            } else {
                storage.delete(id);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt(); // the server is stopping: stays PROCESSING and is done again
        } catch (VideoRejectedException e) {
            fail(id, e.getMessage());
        } catch (IOException | RuntimeException e) {
            log.warn("Converting clip {} failed", id, e);
            fail(id, FAILED);
        } finally {
            discard(video);
            discard(poster);
        }
    }

    /** The poster is a nicety (the browser draws one when it is missing), so its failure never costs the video. */
    private String makePoster(String id, long durationMillis, Path poster) throws InterruptedException {
        try {
            transcoder.poster(storage.findVideo(id).orElseThrow(), durationMillis, poster);
            storage.writePoster(id, "image/jpeg", Files.readAllBytes(poster));
            return "image/jpeg";
        } catch (IOException | RuntimeException e) {
            log.warn("No poster for clip {}; the video is kept without one", id, e);
            return null;
        }
    }

    private void fail(String id, String why) {
        if (Thread.currentThread().isInterrupted()) {
            return;
        }
        clips.markFailed(id, why);
        try {
            storage.delete(id);
        } catch (IOException e) {
            log.warn("Could not remove the files of failed clip {}", id);
        }
    }

    private static void discard(Path workFile) {
        if (workFile != null) {
            try {
                Files.deleteIfExists(workFile);
            } catch (IOException e) {
                log.warn("Could not remove a conversion work file");
            }
        }
    }
}
