package com.ourstory.video;

/**
 * How a video plays in its chapter's reel. The file is never changed: the browser applies all of it.
 * {@code transition} is how the reel moves from this video into the next; {@code trimEndMs} null plays to the end.
 */
public record ClipEffects(Filter filter, Transition transition, int trimStartMs, Integer trimEndMs) {

    /** The shortest part of a video a trim may leave. */
    public static final int MIN_PLAYED_MS = 1000;
    public static final ClipEffects NONE = new ClipEffects(Filter.NONE, Transition.CUT, 0, null);

    public enum Filter {
        NONE, WARM, COOL, MONO, SEPIA, VIVID, DREAM
    }

    public enum Transition {
        CUT, FADE, SLIDE, ZOOM, WIPE
    }

    /** Whether the trim leaves at least {@link #MIN_PLAYED_MS} inside a video of {@code durationMs}. */
    boolean fits(int durationMs) {
        if (trimStartMs == 0 && trimEndMs == null) {
            return true;
        }
        int end = trimEndMs == null ? durationMs : trimEndMs;
        return trimStartMs >= 0 && end <= durationMs && (long) end - trimStartMs >= MIN_PLAYED_MS;
    }
}
