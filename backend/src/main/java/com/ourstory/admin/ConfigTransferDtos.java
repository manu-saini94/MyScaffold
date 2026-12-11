package com.ourstory.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.ourstory.admin.SceneDefinitions.EasingId;
import com.ourstory.admin.SceneDefinitions.TransitionId;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;

/**
 * The config export/import file: custom themes, custom layouts and every chapter's scene settings (by slug, so a
 * file moves between installs). Built-ins are never in it (they ship with the app) and neither are media files: a
 * theme background image refers to a photo id that must exist on the target install.
 */
public final class ConfigTransferDtos {

    public static final String FORMAT = "ourstory-config";
    public static final int VERSION = 1;
    static final int MAX_SCENES = 200;
    static final int MAX_CHAPTERS = 500;

    private ConfigTransferDtos() {
    }

    public record ConfigBundle(
            @NotNull @Pattern(regexp = "^" + FORMAT + "$", message = "must be " + FORMAT) String format,
            @NotNull @Min(VERSION) @Max(VERSION) Integer version,
            Instant exportedAt,
            @NotNull @Size(max = MAX_SCENES) List<@NotNull @Valid SceneEntry> themes,
            @NotNull @Size(max = MAX_SCENES) List<@NotNull @Valid SceneEntry> layouts,
            @NotNull @Size(max = MAX_CHAPTERS) List<@NotNull @Valid ChapterEntry> chapters) {
    }

    /** One custom theme or layout; {@code definition} is parsed strictly on import. */
    public record SceneEntry(
            @NotBlank @Size(max = SceneDefinitions.ID_MAX) @Pattern(regexp = SceneDefinitions.SLUG,
                    message = "must be kebab-case (a-z, 0-9, hyphens)") String id,
            @NotBlank @Size(max = SceneDefinitions.NAME_MAX) String name,
            @Size(max = SceneDefinitions.ID_MAX) @Pattern(regexp = SceneDefinitions.SLUG,
                    message = "must be kebab-case (a-z, 0-9, hyphens)") String basedOn,
            @NotNull JsonNode definition) {
    }

    /** A chapter's scene settings; null (or an absent key) clears one. */
    public record ChapterEntry(
            @NotBlank @Size(max = 64) @Pattern(regexp = SceneDefinitions.SLUG,
                    message = "must be kebab-case (a-z, 0-9, hyphens)") String slug,
            @Size(max = SceneDefinitions.ID_MAX) @Pattern(regexp = SceneDefinitions.SLUG,
                    message = "must be a theme id") String themeId,
            @Size(max = SceneDefinitions.ID_MAX) @Pattern(regexp = SceneDefinitions.SLUG,
                    message = "must be a layout id") String layoutId,
            TransitionId transitionIn,
            @Min(SceneDefinitions.TRANSITION_MS_MIN) @Max(SceneDefinitions.TRANSITION_MS_MAX) Integer transitionMs,
            EasingId transitionEasing,
            WallpaperRef wallpaper,
            FrameChoice frame,
            Boolean videoParticles) {
    }

    /** What an import did, or (dry run) would do. Lists hold ids or chapter slugs. */
    public record ImportReport(boolean dryRun, List<String> themesCreated, List<String> themesUpdated,
            List<String> layoutsCreated, List<String> layoutsUpdated, List<String> chaptersUpdated) {
    }
}
