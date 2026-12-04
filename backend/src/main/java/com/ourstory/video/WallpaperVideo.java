package com.ourstory.video;

import java.time.Instant;
import java.util.List;

/**
 * An uploaded video wallpaper. {@code posterType} and {@code tones} (top, centre, bottom of the first frame, #rrggbb)
 * arrive after the upload, from the admin's browser; until then the video cannot be chosen.
 */
public record WallpaperVideo(String id, String name, int width, int height, int durationMs, boolean hasAudio,
        long sizeBytes, String posterType, List<String> tones, Instant createdAt) {

    public WallpaperVideo {
        tones = tones == null ? List.of() : List.copyOf(tones);
    }

    public boolean ready() {
        return posterType != null;
    }
}
