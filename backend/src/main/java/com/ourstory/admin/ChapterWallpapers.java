package com.ourstory.admin;

import com.ourstory.admin.SceneDefinitions.Background;
import com.ourstory.admin.SceneDefinitions.BackgroundType;
import com.ourstory.admin.SceneDefinitions.BackgroundValue;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.common.ApiException;
import com.ourstory.content.World;
import com.ourstory.content.WorldRepository;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

/**
 * A chapter's wallpaper replaces its theme's background, so the theme's text must still read on the wallpaper's wash:
 * the chapter is checked as it will be drawn (ThemeContrast on the theme with the wallpaper in place), both when the
 * chapter is saved and when its theme changes. A chapter with no theme wears the site's own palette, which reads on
 * every wash (pinned by the frontend's catalogue test).
 */
@Component
public class ChapterWallpapers {

    static final String UNREADABLE = "no text colour of the theme reads on this wallpaper";

    private final SceneRepository scenes;
    private final SceneJson json;
    private final WorldRepository worlds;
    private final VideoWallpapers videos;

    public ChapterWallpapers(SceneRepository scenes, SceneJson json, WorldRepository worlds, VideoWallpapers videos) {
        this.scenes = scenes;
        this.json = json;
        this.worlds = worlds;
        this.videos = videos;
    }

    /** {@code theme} with its background replaced by {@code wallpaper} in both modes. */
    public static ThemeDefinition withWallpaper(ThemeDefinition theme, WallpaperRef wallpaper) {
        String id = wallpaper.value();
        return new ThemeDefinition(theme.palette(), new Background(BackgroundType.LIVE, new BackgroundValue(id, id), null),
                theme.ambient(), theme.overlays(), theme.typography(), theme.cursor(), theme.audio(),
                theme.defaultTransition(), theme.defaultTransitionMs(), theme.motion(), theme.frame(),
                theme.videoParticles());
    }

    /**
     * The modes in which no text colour reads on {@code theme} under {@code wallpaper} (a video counts its sampled
     * tones from {@code videos}).
     */
    public static List<String> unreadableModes(ThemeDefinition theme, WallpaperRef wallpaper,
            ThemeContrast.VideoTones videos) {
        if (wallpaper == null) {
            return List.of();
        }
        ThemeContrast.Report report = ThemeContrast.report(withWallpaper(theme, wallpaper), videos);
        return Stream.of(report.light(), report.dark()).filter(m -> !m.readable()).map(ThemeContrast.ModeReport::mode)
                .toList();
    }

    /**
     * @throws ApiException 422 unknown-video, with a {@code wallpaper} field error, when {@code wallpaper} is a video
     *         this server does not have or that has no poster yet
     */
    public void requireVideoReady(WallpaperRef wallpaper) {
        if (wallpaper != null && wallpaper.videoId().filter(id -> !videos.isReady(id)).isPresent()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "unknown-video", "This video is not uploaded "
                    + "here, or has no poster yet. Choose it again from your videos.",
                    Map.of("errors", List.of(Map.of("field", "wallpaper", "message", SceneService.VIDEO_MISSING))));
        }
    }

    /**
     * @throws ApiException 422 unreadable-palette, with the failing {@code modes} and a {@code wallpaper} field
     *         error, when theme {@code themeId} cannot be read under {@code wallpaper}. Nothing to check when either is
     *         absent, when the theme is missing (reported as unknown-theme first) or no longer parses (the viewer then
     *         shows the plain look, which reads on every wash)
     */
    public void requireReadable(String themeId, WallpaperRef wallpaper) {
        if (themeId == null || wallpaper == null) {
            return;
        }
        ThemeDefinition theme = storedTheme(themeId);
        if (theme == null) {
            return;
        }
        List<String> modes = unreadableModes(theme, wallpaper, videos);
        if (!modes.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "unreadable-palette", "No text colour of the "
                    + "theme reads on this wallpaper in " + String.join(" and ", modes) + " mode, not even black "
                    + "or white. Choose another wallpaper, or another theme.",
                    Map.of("modes", modes, "errors", List.of(Map.of("field", "wallpaper", "message", UNREADABLE))));
        }
    }

    /** The slugs of the chapters on theme {@code themeId} that {@code definition} would leave unreadable. */
    public List<String> unreadableChapters(String themeId, Object definition) {
        if (!(definition instanceof ThemeDefinition theme)) {
            return List.of();
        }
        List<String> slugs = new ArrayList<>();
        for (World w : worlds.findWallpaperedByTheme(themeId)) {
            if (!unreadableModes(theme, w.scene().wallpaper(), videos).isEmpty()) {
                slugs.add(w.slug());
            }
        }
        return slugs;
    }

    /**
     * @throws ApiException 422 unreadable-palette, with the {@code modes} and the chapters ({@code usedBy}), when
     *         saving {@code definition} as theme {@code themeId} would leave a chapter on it unreadable over its own
     *         wallpaper
     */
    public void requireChaptersReadable(String themeId, Object definition) {
        if (!(definition instanceof ThemeDefinition theme)) {
            return;
        }
        Set<String> modes = new LinkedHashSet<>();
        List<String> slugs = new ArrayList<>();
        for (World w : worlds.findWallpaperedByTheme(themeId)) {
            List<String> failing = unreadableModes(theme, w.scene().wallpaper(), videos);
            if (!failing.isEmpty()) {
                modes.addAll(failing);
                slugs.add(w.slug());
            }
        }
        if (!slugs.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "unreadable-palette", "With this palette, no text "
                    + "colour reads on the wallpaper of " + String.join(", ", slugs) + " in "
                    + String.join(" and ", modes) + " mode. Change the palette, or those chapters' wallpapers.",
                    Map.of("modes", List.copyOf(modes), "usedBy", slugs));
        }
    }

    /**
     * The stored theme, checked as strictly as a new one; null when there is none, or when it no longer parses or no
     * longer passes the schema (a stored row that predates a rule): such a theme cannot be checked, so nothing is.
     */
    public ThemeDefinition storedTheme(String themeId) {
        try {
            return scenes.findById(SceneKind.THEME, themeId).map(row -> {
                SceneJson.Parsed<?> strict = json.parse(SceneKind.THEME, json.tree(json.read(SceneKind.THEME,
                        row.definition())), "definition");
                return strict.ok() ? (ThemeDefinition) strict.value() : null;
            }).orElse(null);
        } catch (IllegalStateException unreadable) {
            return null;
        }
    }
}
