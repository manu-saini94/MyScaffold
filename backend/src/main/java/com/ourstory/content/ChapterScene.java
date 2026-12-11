package com.ourstory.content;

import com.ourstory.admin.FrameChoice;
import com.ourstory.admin.SceneDefinitions.EasingId;
import com.ourstory.admin.SceneDefinitions.TransitionId;
import com.ourstory.admin.WallpaperRef;

/**
 * A chapter's scene settings (docs/our-world-plan.md, Part E): theme and layout ids plus the transition that brings
 * the chapter in, a live wallpaper (drawn, or an uploaded video) that overrides the theme's background, and a 4-edge
 * frame that overrides (or removes) the theme's, and whether particles fall over a video. Every part is optional;
 * {@code layoutId} null falls back to the world's old {@code layout} column, so a chapter without settings renders
 * exactly as before.
 */
public record ChapterScene(String themeId, String layoutId, TransitionId transitionIn, Integer transitionMs,
        EasingId transitionEasing, WallpaperRef wallpaper, FrameChoice frame,
        Boolean videoParticles) {

    public static final ChapterScene NONE = new ChapterScene(null, null, null, null, null, null, null, null);
}
