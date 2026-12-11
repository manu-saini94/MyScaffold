package com.ourstory.video;

import java.time.Instant;

/** One video memory of a chapter. Only a READY clip is shown to viewers or served. */
public record Clip(String id, String worldId, String caption, Status status, String failure, int width, int height,
        int durationMs, boolean hasAudio, long sizeBytes, String posterType, int sortOrder, Instant createdAt,
        ClipEffects effects) {

    public enum Status {
        PROCESSING, READY, FAILED
    }
}
