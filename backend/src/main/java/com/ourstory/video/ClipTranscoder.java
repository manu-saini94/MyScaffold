package com.ourstory.video;

import java.io.IOException;
import java.nio.file.Path;

/** Turns an uploaded video into the copy that is kept. */
public interface ClipTranscoder {

    /** What the upload is, read before anything is converted. */
    record Probe(String format, int width, int height, long durationMillis, boolean hasAudio, boolean hdr) {
    }

    /** False when no converter is installed: only H.264 MP4 can then be kept, as it is. */
    boolean available();

    /** @throws VideoRejectedException when this is not a video that can be converted or it is too long or large */
    Probe probe(Path source) throws IOException;

    /**
     * Writes the 720p H.264/AAC fast-start copy to {@code out}, without any of the source's metadata. The converter
     * stops writing at {@code maxBytes}; a file that size has been cut short and must not be kept.
     */
    void convert(Path source, Probe probe, Path out, long maxBytes) throws IOException, InterruptedException;

    /** Writes a JPEG of an early frame of {@code video} to {@code out}. */
    void poster(Path video, long durationMillis, Path out) throws IOException, InterruptedException;
}
