package com.ourstory.content;

import com.fasterxml.jackson.databind.annotation.JsonDeserialize;
import com.ourstory.admin.FrameChoice;
import com.ourstory.admin.SceneDefinitions.EasingId;
import com.ourstory.admin.SceneDefinitions.TransitionId;
import com.ourstory.admin.WallpaperRef;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Request and response bodies of the admin content API. Distinct from the domain records. */
public final class ContentDtos {

    static final String SLUG = "^[a-z0-9]+(-[a-z0-9]+)*$";
    static final String ULID = "^[0-7][0-9A-HJKMNP-TV-Z]{25}$";
    static final String ACCENT = "^#[0-9a-fA-F]{6}$";
    /**
     * Either an https URL or a song bundled with the app. https: the authority (host[:port], up to the first of
     * / ? #) is limited to host characters, so no userinfo ('@'), quotes, angle brackets, spaces or backslashes;
     * nothing after it may contain those or control characters either. Bundled: exactly
     * {@code /assets/music/<kebab name>.(mp3|m4a|ogg|opus)}, so no '..', '//', query or fragment.
     */
    public static final String MUSIC_URL =
            "^(?:https://[A-Za-z0-9._:\\[\\]-]+(?:[/?#][^\\s<>\"'`\\\\\\x00-\\x1F\\x7F-\\x9F]*)?"
            + "|/assets/music/[a-z0-9][a-z0-9-]*\\.(?:mp3|m4a|ogg|opus))$";
    /**
     * Refuses GitHub and its file hosts (github.com, githubusercontent.com and their subdomains, any case). A
     * github.com/.../blob/... link is an HTML page an audio element cannot play; raw.githubusercontent.com links play
     * but leave the origin and depend on the public repo keeping the files. The same songs are bundled with the app.
     * Mirrored by isGitHubLink in frontend/src/services/music.ts.
     */
    public static final String NOT_GITHUB =
            "(?is)^(?!https://(?:[a-z0-9_-]+\\.)*(?:github\\.com|githubusercontent\\.com)\\.?(?:[:/?#]|$)).*$";
    /** The bundled half of {@link #MUSIC_URL}: the only audio a theme may name (com.ourstory.admin.SceneDefinitions). */
    public static final String SONG_PATH = "^/assets/music/[a-z0-9][a-z0-9-]*\\.(?:mp3|m4a|ogg|opus)$";
    static final int MAX_MOMENTS = 500;

    private ContentDtos() {
    }

    public record WorldRequest(
            @NotBlank @Size(max = 64) @Pattern(regexp = SLUG, message = "must be kebab-case (a-z, 0-9, hyphens)")
            String slug,
            @NotBlank @Size(max = 120) String title,
            @Size(max = 200) String subtitle,
            @Size(max = 200) String tagline,
            @NotNull WorldLayout layout,
            @Pattern(regexp = ULID, message = "must be a media id") String coverMediaId,
            @Pattern(regexp = ACCENT, message = "must be a #rrggbb colour") String themeAccent,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<Instant> unlockAt,
            @Size(max = 2000) String introText,
            @Size(max = 2000) String outroText,
            @Size(max = 500) @Pattern(regexp = MUSIC_URL,
                    message = "must be an https URL or a song path like /assets/music/your-song.mp3")
            @Pattern(regexp = NOT_GITHUB,
                    message = "is a GitHub link, not a playable song: choose a bundled song (/assets/music/...)")
            String musicUrl,
            Boolean published,
            // Chapter scene settings: omitted keeps the stored value, explicit null clears it (checked in WorldService)
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<String> themeId,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<String> layoutId,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<TransitionId> transitionIn,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<Integer> transitionMs,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<EasingId> transitionEasing,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<WallpaperRef> wallpaper,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<FrameChoice> frame,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<Boolean> videoParticles,
            // PHOTO when omitted on create; fixed afterwards (checked in WorldService)
            WorldKind kind) {

        /** A request without scene settings (they all keep their stored values). */
        public WorldRequest(String slug, String title, String subtitle, String tagline, WorldLayout layout,
                String coverMediaId, String themeAccent, Presence<Instant> unlockAt, String introText,
                String outroText, String musicUrl, Boolean published) {
            this(slug, title, subtitle, tagline, layout, coverMediaId, themeAccent, unlockAt, introText, outroText,
                    musicUrl, published, null, null, null, null, null, null, null, null, null);
        }

        /** unlockAt as sent, or {@code fallback} when the field was omitted (explicit null yields null). */
        Instant unlockAtOr(Instant fallback) {
            return Presence.orElse(unlockAt, fallback);
        }

        /** The scene settings as sent, each omitted part taken from {@code fallback}. */
        ChapterScene sceneOr(ChapterScene fallback) {
            return new ChapterScene(Presence.orElse(themeId, fallback.themeId()),
                    Presence.orElse(layoutId, fallback.layoutId()),
                    Presence.orElse(transitionIn, fallback.transitionIn()),
                    Presence.orElse(transitionMs, fallback.transitionMs()),
                    Presence.orElse(transitionEasing, fallback.transitionEasing()),
                    Presence.orElse(wallpaper, fallback.wallpaper()),
                    Presence.orElse(frame, fallback.frame()),
                    Presence.orElse(videoParticles, fallback.videoParticles()));
        }
    }

    public record WorldResponse(String id, String slug, String title, String subtitle, String tagline,
            WorldLayout layout, String coverMediaId, String themeAccent, int sortOrder, Instant unlockAt,
            String introText, String outroText, String musicUrl, boolean published, int momentCount,
            Instant createdAt, Instant updatedAt, String themeId, String layoutId, TransitionId transitionIn,
            Integer transitionMs, EasingId transitionEasing, WallpaperRef wallpaper, FrameChoice frame,
            Boolean videoParticles, WorldKind kind, int videoCount) {

        static WorldResponse of(World w, int momentCount, int videoCount) {
            ChapterScene s = w.scene();
            return new WorldResponse(w.id(), w.slug(), w.title(), w.subtitle(), w.tagline(), w.layout(),
                    w.coverMediaId(), w.themeAccent(), w.sortOrder(), w.unlockAt(), w.introText(), w.outroText(),
                    w.musicUrl(), w.published(), momentCount, w.createdAt(), w.updatedAt(), s.themeId(),
                    s.layoutId(), s.transitionIn(), s.transitionMs(), s.transitionEasing(), s.wallpaper(),
                    s.frame(), s.videoParticles(), w.kind(), videoCount);
        }
    }

    public record ReorderRequest(
            @NotNull List<@NotBlank @Pattern(regexp = ULID, message = "must be a world id") String> orderedIds) {
    }

    public record MomentInput(
            @NotBlank @Pattern(regexp = ULID, message = "must be a media id") String mediaId,
            @Size(max = 500) String caption,
            @Size(max = 2000) String note,
            LocalDate happenedOn,
            @Size(max = 200) String place,
            boolean favourite,
            // Map Journey coordinates (D6): omitted keeps what the same photo had in this world, null clears
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<Double> lat,
            @JsonDeserialize(using = Presence.Deserializer.class) Presence<Double> lng) {

        /** A moment without coordinates in the request (it keeps any it had). */
        public MomentInput(String mediaId, String caption, String note, LocalDate happenedOn, String place,
                boolean favourite) {
            this(mediaId, caption, note, happenedOn, place, favourite, null, null);
        }
    }

    public record MomentsRequest(@NotNull List<@NotNull @Valid MomentInput> moments) {
    }

    public record MomentResponse(String id, String mediaId, String caption, String note, LocalDate happenedOn,
            String place, int sortOrder, boolean favourite, String mimeType, Integer width, Integer height,
            String lqip, String dominantColor, Instant takenAt, Double lat, Double lng) {

        static MomentResponse of(MomentWithMedia m) {
            return new MomentResponse(m.id(), m.mediaId(), m.caption(), m.note(), m.happenedOn(), m.place(),
                    m.sortOrder(), m.favourite(), m.mimeType(), m.width(), m.height(), m.lqip(),
                    m.dominantColor(), m.takenAt(), m.lat(), m.lng());
        }
    }

    public record LetterRequest(
            @Pattern(regexp = ULID, message = "must be a world id") String worldId,
            @NotBlank @Size(max = 160) String title,
            @NotBlank @Size(max = 20000) String body,
            @NotNull RevealTrigger revealTrigger,
            Integer sortOrder) {
    }

    public record LetterResponse(String id, String worldId, String title, String body,
            RevealTrigger revealTrigger, int sortOrder, Instant createdAt) {

        static LetterResponse of(Letter l) {
            return new LetterResponse(l.id(), l.worldId(), l.title(), l.body(), l.revealTrigger(),
                    l.sortOrder(), l.createdAt());
        }
    }
}
