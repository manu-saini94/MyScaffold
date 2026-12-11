package com.ourstory.experience;

import com.ourstory.admin.SceneDefinitions.BackgroundType;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.admin.SceneDtos.SceneView;
import com.ourstory.admin.SceneKind;
import com.ourstory.admin.SceneService;
import com.ourstory.admin.WallpaperRef;
import com.ourstory.common.ApiException;
import com.ourstory.content.ChapterScene;
import com.ourstory.content.Letter;
import com.ourstory.content.LetterRepository;
import com.ourstory.content.MomentRepository;
import com.ourstory.content.MomentWithMedia;
import com.ourstory.content.World;
import com.ourstory.content.WorldKind;
import com.ourstory.content.WorldRepository;
import com.ourstory.experience.ExperienceDtos.ChapterVideo;
import com.ourstory.experience.ExperienceDtos.ClipRef;
import com.ourstory.experience.ExperienceDtos.LetterView;
import com.ourstory.experience.ExperienceDtos.LockedWorldDetail;
import com.ourstory.experience.ExperienceDtos.MomentMedia;
import com.ourstory.experience.ExperienceDtos.MomentView;
import com.ourstory.experience.ExperienceDtos.OpenWorldDetail;
import com.ourstory.experience.ExperienceDtos.WorldDetail;
import com.ourstory.video.Clip;
import com.ourstory.video.ClipRepository;
import com.ourstory.video.WallpaperVideo;
import com.ourstory.video.WallpaperVideoRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

/** One world for the viewer: full content when open, a teaser when locked, 404 when not visible. */
@Service
public class WorldViewService {

    static final Pattern SLUG = Pattern.compile("^[a-z0-9]+(-[a-z0-9]+)*$");
    static final int SLUG_MAX = 64;
    private static final Comparator<World> DISPLAY_ORDER =
            Comparator.comparingInt(World::sortOrder).thenComparing(World::id);

    private final WorldRepository worlds;
    private final MomentRepository moments;
    private final LetterRepository letters;
    private final SceneService scenes;
    private final WallpaperVideoRepository videos;
    private final ClipRepository clips;
    private final Clock clock;

    public WorldViewService(WorldRepository worlds, MomentRepository moments, LetterRepository letters,
            SceneService scenes, WallpaperVideoRepository videos, ClipRepository clips, Clock clock) {
        this.clips = clips;
        this.videos = videos;
        this.worlds = worlds;
        this.moments = moments;
        this.letters = letters;
        this.scenes = scenes;
        this.clock = clock;
    }

    /**
     * @throws ApiException 400 for a malformed slug; 404 (same body) for an unknown world and, for viewers,
     *         for an unpublished one
     */
    public WorldDetail view(String slug, boolean admin) {
        if (slug == null || slug.length() > SLUG_MAX || !SLUG.matcher(slug).matches()) {
            throw ApiException.badRequest("Invalid world slug");
        }
        World world = worlds.findBySlug(slug).filter(w -> admin || w.published())
                .orElseThrow(() -> ApiException.notFound("World"));
        Instant now = clock.instant();
        boolean timeLocked = WorldAccess.isTimeLocked(world, now);
        ChapterScene chapter = world.scene();
        SceneView theme = scene(SceneKind.THEME, chapter.themeId());
        if (timeLocked && !admin) {
            return new LockedWorldDetail(world.slug(), world.title(), world.subtitle(), world.layout(),
                    world.themeAccent(), true, world.unlockAt(), now, SceneService.teaser(theme),
                    chapter.transitionIn(), chapter.transitionMs(), chapter.transitionEasing(),
                    drawnOnly(chapter.wallpaper()), chapter.frame(), world.kind());
        }
        boolean preview = admin && (timeLocked || !world.published());
        return new OpenWorldDetail(world.slug(), world.title(), world.subtitle(), world.tagline(), world.layout(),
                world.themeAccent(), false, world.introText(), world.outroText(), world.musicUrl(),
                nextSlug(world), now,
                moments.listByWorld(world.id()).stream().map(m -> moment(m, admin)).toList(),
                letters.findByWorld(world.id()).stream().map(WorldViewService::letter).toList(),
                preview ? Boolean.TRUE : null, theme, scene(SceneKind.LAYOUT, chapter.layoutId()),
                chapter.transitionIn(), chapter.transitionMs(), chapter.transitionEasing(), chapter.wallpaper(),
                chapter.frame(), chapter.videoParticles(), videos(theme, chapter.wallpaper()), world.kind(),
                clips(world));
    }

    /** A video chapter's ready videos in display order; a photo chapter has none (no query then). */
    private List<ClipRef> clips(World world) {
        if (world.kind() != WorldKind.VIDEO) {
            return List.of();
        }
        return clips.findByWorld(world.id()).stream().filter(c -> c.status() == Clip.Status.READY)
                .map(c -> new ClipRef(c.id(), c.caption(), c.width(), c.height(), c.durationMs(), c.hasAudio(),
                        c.posterType() != null, c.effects())).toList();
    }

    /** A locked chapter's wallpaper: a drawn one is the app's own look; an uploaded video is never sent. */
    private static WallpaperRef drawnOnly(WallpaperRef wallpaper) {
        return wallpaper == null || wallpaper.videoId().isPresent() ? null : wallpaper;
    }

    /**
     * The uploaded videos an open chapter shows: its own wallpaper, or else its theme's live background sides (a
     * chapter's own wallpaper replaces the theme's background).
     */
    private List<ChapterVideo> videos(SceneView theme, WallpaperRef wallpaper) {
        Set<String> ids = new LinkedHashSet<>();
        if (wallpaper != null) {
            wallpaper.videoId().ifPresent(ids::add);
        } else if (theme != null && theme.definition() instanceof ThemeDefinition t
                && t.background().type() == BackgroundType.LIVE) {
            WallpaperRef.videoIdOf(t.background().value().light()).ifPresent(ids::add);
            WallpaperRef.videoIdOf(t.background().value().dark()).ifPresent(ids::add);
        }
        if (ids.isEmpty()) {
            return List.of();
        }
        return videos.findByIds(List.copyOf(ids)).stream().filter(WallpaperVideo::ready)
                .map(v -> new ChapterVideo(v.id(), v.width(), v.height(), v.tones())).toList();
    }

    /** The resolved theme or layout, or null when the chapter has none (no query then). */
    private SceneView scene(SceneKind kind, String id) {
        return id == null ? null : scenes.views(kind, List.of(id)).get(id);
    }

    /** The next PUBLISHED world in display order (it may itself be locked), or null for the last one. */
    private String nextSlug(World current) {
        return worlds.findPublished().stream().filter(w -> DISPLAY_ORDER.compare(w, current) > 0)
                .min(DISPLAY_ORDER).map(World::slug).orElse(null);
    }

    /**
     * A viewer gets the moment's coordinates rounded to 2 decimals (about 1.1 km): enough for the map, never a precise
     * spot such as a home. The admin's preview keeps the precise values, as the editor does.
     */
    private static MomentView moment(MomentWithMedia m, boolean admin) {
        return new MomentView(m.id(), m.sortOrder(), m.caption(), m.note(), m.happenedOn(), m.place(),
                m.favourite(), new MomentMedia(m.mediaId(), m.mimeType(), m.width(), m.height(), m.lqip(),
                        m.dominantColor(), m.takenAt()), admin ? m.lat() : coarse(m.lat()),
                admin ? m.lng() : coarse(m.lng()));
    }

    /** {@code v} to 2 decimals; null stays null. */
    static Double coarse(Double v) {
        return v == null ? null : Math.round(v * 100.0) / 100.0;
    }

    private static LetterView letter(Letter l) {
        return new LetterView(l.id(), l.title(), l.body(), l.revealTrigger());
    }
}
