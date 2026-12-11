package com.ourstory.experience;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.ourstory.admin.FrameChoice;
import com.ourstory.admin.SceneDefinitions.EasingId;
import com.ourstory.admin.SceneDefinitions.TransitionId;
import com.ourstory.admin.SceneDtos.LockedSceneView;
import com.ourstory.admin.SceneDtos.SceneView;
import com.ourstory.admin.WallpaperRef;
import com.ourstory.content.RevealTrigger;
import com.ourstory.content.WorldKind;
import com.ourstory.content.WorldLayout;
import com.ourstory.video.ClipEffects;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Response shapes of the viewer API. Locked and open worlds are DIFFERENT types so a locked world cannot
 * accidentally carry cover, counts or text: the field set is fixed at compile time.
 */
public final class ExperienceDtos {

    private ExperienceDtos() {
    }

    /** Placeholder + layout data for one photo; the bytes come from /api/media/{mediaId}/{size}. */
    public record MediaRef(String mediaId, Integer width, Integer height, String lqip, String dominantColor) {
    }

    public record Profile(String id, String name, String role) {
    }

    /** One entry of {@link Experience#worlds()}: {@link LockedWorldCard} or {@link OpenWorldCard}. */
    public sealed interface WorldCard permits LockedWorldCard, OpenWorldCard {
    }

    /**
     * Teaser only: nothing beyond what the lock screen needs. {@code sceneTheme} (the look of the chapter's theme,
     * null when unset: no name, audio or photo) styles the lock screen; the layout is not needed there and is not sent.
     */
    public record LockedWorldCard(String slug, String title, String subtitle, WorldLayout layout,
            String themeAccent, int sortOrder, boolean locked, Instant unlockAt, LockedSceneView sceneTheme,
            WorldKind kind) implements WorldCard {
    }

    /**
     * {@code sceneTheme}/{@code sceneLayout}: the chapter's resolved theme and layout, null when unset. For a video
     * chapter {@code videoCount} counts its ready videos and {@code previewClipIds} names the first with a poster.
     */
    public record OpenWorldCard(String slug, String title, String subtitle, String tagline, WorldLayout layout,
            String themeAccent, int sortOrder, boolean locked, int momentCount, MediaRef cover,
            List<String> previewMediaIds, SceneView sceneTheme, SceneView sceneLayout, WorldKind kind,
            int videoCount, List<String> previewClipIds) implements WorldCard {
    }

    /** Interface sounds: preset ids and a 0 to 100 volume. */
    public record Sounds(String hover, String click, int volume) {
    }

    public record Experience(Instant serverTime, String appTitle, String tagline,
            LocalDate specialDate, List<String> easterEggNicknames, Sounds sounds, List<Profile> profiles, List<MediaRef> hero,
            List<WorldCard> worlds, @JsonInclude(JsonInclude.Include.NON_NULL) Boolean adminPreview) {
    }

    /** Body of GET /api/worlds/{slug}: {@link LockedWorldDetail} or {@link OpenWorldDetail}. */
    public sealed interface WorldDetail permits LockedWorldDetail, OpenWorldDetail {
    }

    /**
     * Same rule as {@link LockedWorldCard}: the theme's look, never the layout. The transition fields are the look of
     * the chapter's entrance (the teaser opens with it too), never content; so is {@code wallpaper}, the app's own
     * drawing (never a photo, never an uploaded video: a video wallpaper is sent as null), and so is {@code frame}.
     */
    public record LockedWorldDetail(String slug, String title, String subtitle, WorldLayout layout,
            String themeAccent, boolean locked, Instant unlockAt, Instant serverTime, LockedSceneView sceneTheme,
            TransitionId transitionIn, Integer transitionMs, EasingId transitionEasing, WallpaperRef wallpaper,
            FrameChoice frame, WorldKind kind) implements WorldDetail {
    }

    /**
     * {@code transitionIn}/{@code transitionMs}/{@code transitionEasing}: the chapter's OWN entrance settings, each null
     * when unset. They are not resolved here: the client falls back to the theme's default, then the crossfade.
     * {@code wallpaper}: the chapter's live wallpaper, null when unset; it overrides the theme's background.
     * {@code frame}: the chapter's own 4-edge frame or "none", null when unset; it overrides the theme's.
     * {@code videoParticles}: the chapter's own say on particles over a video, null for the theme's.
     * {@code videos}: the uploaded videos this chapter shows (its own wallpaper, its theme's live background), with
     * the tones its text is checked against; their bytes are /api/media/{id}/video and /api/media/{id}/poster.
     */
    public record OpenWorldDetail(String slug, String title, String subtitle, String tagline, WorldLayout layout,
            String themeAccent, boolean locked, String introText, String outroText, String musicUrl,
            String nextSlug, Instant serverTime, List<MomentView> moments, List<LetterView> letters,
            @JsonInclude(JsonInclude.Include.NON_NULL) Boolean adminPreview, SceneView sceneTheme,
            SceneView sceneLayout, TransitionId transitionIn, Integer transitionMs, EasingId transitionEasing,
            WallpaperRef wallpaper, FrameChoice frame, Boolean videoParticles,
            List<ChapterVideo> videos, WorldKind kind,
            List<ClipRef> clips) implements WorldDetail {
    }

    /** An uploaded video wallpaper of an open chapter: its size and its sampled tones (top, centre, bottom). */
    public record ChapterVideo(String id, int width, int height, List<String> tones) {
    }

    /** A ready video memory; its bytes are /api/media/clips/{id}/video and, when it has one, /poster. */
    public record ClipRef(String id, String caption, int width, int height, int durationMs, boolean hasAudio,
            boolean hasPoster, ClipEffects effects) {
    }

    /** {@code lat}/{@code lng}: where the moment happened (the map layout), both null when unset. */
    public record MomentView(String id, int sortOrder, String caption, String note, LocalDate happenedOn,
            String place, boolean favourite, MomentMedia media, Double lat, Double lng) {
    }

    public record MomentMedia(String mediaId, String mimeType, Integer width, Integer height, String lqip,
            String dominantColor, Instant takenAt) {
    }

    /** {@code body} is RAW markdown: the client must render it safely (never innerHTML). */
    public record LetterView(String id, String title, String body, RevealTrigger revealTrigger) {
    }
}
