package com.ourstory.content;

import static com.ourstory.content.ContentSupport.blankToNull;
import static com.ourstory.content.ContentSupport.unprocessable;

import com.ourstory.admin.ChapterLayouts;
import com.ourstory.admin.ChapterWallpapers;
import com.ourstory.admin.SceneDefinitions;
import com.ourstory.admin.SceneKind;
import com.ourstory.admin.SceneRepository;
import com.ourstory.common.ApiException;
import com.ourstory.common.UlidGenerator;
import com.ourstory.content.ContentDtos.ReorderRequest;
import com.ourstory.content.ContentDtos.WorldRequest;
import com.ourstory.content.ContentDtos.WorldResponse;
import com.ourstory.media.MediaRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** World CRUD rules. Field-shape rules (lengths, patterns) are bean validation on the request DTO. */
@Service
public class WorldService {

    private static final Pattern SCENE_ID = Pattern.compile(SceneDefinitions.SLUG);

    private final WorldRepository worlds;
    private final MomentRepository moments;
    private final MediaRepository media;
    private final SceneRepository scenes;
    private final ChapterLayouts chapterLayouts;
    private final ChapterWallpapers chapterWallpapers;
    private final UlidGenerator ulids;
    private final Clock clock;
    private final ChapterClips clips;

    public WorldService(WorldRepository worlds, MomentRepository moments, MediaRepository media,
            SceneRepository scenes, ChapterLayouts chapterLayouts, ChapterWallpapers chapterWallpapers,
            UlidGenerator ulids, Clock clock, ChapterClips clips) {
        this.clips = clips;
        this.clock = clock;
        this.chapterLayouts = chapterLayouts;
        this.chapterWallpapers = chapterWallpapers;
        this.worlds = worlds;
        this.moments = moments;
        this.media = media;
        this.scenes = scenes;
        this.ulids = ulids;
    }

    public List<WorldResponse> listAll() {
        Map<String, Integer> counts = moments.countsByWorld();
        Map<String, Integer> videos = clips.countsByWorld();
        return worlds.findAll().stream().map(w -> WorldResponse.of(w, counts.getOrDefault(w.id(), 0),
                videos.getOrDefault(w.id(), 0))).toList();
    }

    public WorldResponse get(String id) {
        return response(require(id));
    }

    public WorldResponse create(WorldRequest req) {
        requireSlugFree(req.slug(), null);
        requireCoverExists(req.coverMediaId());
        ChapterScene scene = req.sceneOr(ChapterScene.NONE);
        requireSceneValid(scene);
        Instant now = ContentSupport.now(clock);
        World world = build(ulids.next(), req, scene, chapterLayouts.legacyFor(scene.layoutId(), req.layout()),
                worlds.nextSortOrder(), now, now, null);
        try {
            worlds.insert(world);
        } catch (DuplicateKeyException race) {
            throw slugConflict(req.slug());
        } catch (DataIntegrityViolationException raced) {
            throw sceneRaced();
        }
        return WorldResponse.of(world, 0, 0);
    }

    public WorldResponse update(String id, WorldRequest req) {
        World existing = require(id);
        if (req.kind() != null && req.kind() != existing.kind()) {
            throw unprocessable("kind-fixed", "A chapter cannot change between photos and videos");
        }
        requireSlugFree(req.slug(), id);
        requireCoverExists(req.coverMediaId());
        ChapterScene scene = req.sceneOr(existing.scene());
        requireSceneValid(scene);
        World updated = build(id, req, scene, chapterLayouts.legacyFor(scene.layoutId(), req.layout()),
                existing.sortOrder(), existing.createdAt(), ContentSupport.now(clock), existing);
        try {
            if (!worlds.update(updated)) {
                throw ApiException.notFound("World");
            }
        } catch (DuplicateKeyException race) {
            throw slugConflict(req.slug());
        } catch (DataIntegrityViolationException raced) {
            throw sceneRaced();
        }
        return response(updated);
    }

    /**
     * Deleting a world removes its moments (database cascade) but KEEPS its letters (world_id becomes NULL;
     * world-less letters are never shown to viewers). Because that is destructive the caller must confirm.
     */
    public void delete(String id, boolean confirmed) {
        require(id);
        if (!confirmed) {
            int momentCount = moments.countsByWorld().getOrDefault(id, 0);
            int videoCount = clips.idsIn(id).size();
            throw new ApiException(HttpStatus.BAD_REQUEST, "confirmation-required",
                    "Deleting this world removes its " + momentCount + " moment(s) and " + videoCount
                            + " video(s); its letters are kept but no longer shown to viewers. Repeat the request "
                            + "with ?confirm=true to proceed.",
                    Map.of("momentCount", momentCount, "videoCount", videoCount));
        }
        List<String> videos = clips.idsIn(id);
        if (!worlds.delete(id)) {
            throw ApiException.notFound("World");
        }
        clips.deleteFiles(videos);
    }

    /** The ids must be exactly the existing world ids, each once, in the wanted order. */
    public List<WorldResponse> reorder(ReorderRequest req) {
        List<String> ordered = List.copyOf(req.orderedIds());
        var existing = new HashSet<>(worlds.findAll().stream().map(World::id).toList());
        if (ordered.size() != existing.size() || !existing.equals(new HashSet<>(ordered))) {
            throw unprocessable("invalid-order", "orderedIds must list every world id exactly once");
        }
        worlds.reorder(ordered);
        return listAll();
    }

    private WorldResponse response(World w) {
        return WorldResponse.of(w, moments.countsByWorld().getOrDefault(w.id(), 0),
                clips.countsByWorld().getOrDefault(w.id(), 0));
    }

    private World require(String id) {
        return worlds.findById(id).orElseThrow(() -> ApiException.notFound("World"));
    }

    private void requireSlugFree(String slug, String selfId) {
        worlds.findBySlug(slug).filter(w -> !w.id().equals(selfId)).ifPresent(w -> {
            throw slugConflict(slug);
        });
    }

    private void requireCoverExists(String coverMediaId) {
        if (coverMediaId != null && !media.existsById(coverMediaId)) {
            throw unprocessable("unknown-media", "Cover media does not exist");
        }
    }

    /**
     * Shape (ids are kebab-case, the duration in range) as a 400 like bean validation, then existence as 422 like a
     * missing cover. Unchanged stored values pass trivially: they were checked when they were set.
     */
    private void requireSceneValid(ChapterScene scene) {
        List<Map<String, String>> errors = new ArrayList<>();
        if (scene.themeId() != null && !isSceneId(scene.themeId())) {
            errors.add(Map.of("field", "themeId", "message", "must be a theme id"));
        }
        if (scene.layoutId() != null && !isSceneId(scene.layoutId())) {
            errors.add(Map.of("field", "layoutId", "message", "must be a layout id"));
        }
        Integer ms = scene.transitionMs();
        if (ms != null && (ms < SceneDefinitions.TRANSITION_MS_MIN || ms > SceneDefinitions.TRANSITION_MS_MAX)) {
            errors.add(Map.of("field", "transitionMs", "message", "must be between "
                    + SceneDefinitions.TRANSITION_MS_MIN + " and " + SceneDefinitions.TRANSITION_MS_MAX));
        }
        if (!errors.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "validation-failed", "Validation failed",
                    Map.of("errors", List.copyOf(errors)));
        }
        if (scene.themeId() != null && !scenes.existsById(SceneKind.THEME, scene.themeId())) {
            throw unprocessable("unknown-theme", "Theme '" + scene.themeId() + "' does not exist");
        }
        if (scene.layoutId() != null && !scenes.existsById(SceneKind.LAYOUT, scene.layoutId())) {
            throw unprocessable("unknown-layout", "Layout '" + scene.layoutId() + "' does not exist");
        }
        chapterWallpapers.requireVideoReady(scene.wallpaper());
        chapterWallpapers.requireReadable(scene.themeId(), scene.wallpaper());
    }

    private static boolean isSceneId(String id) {
        return id.length() <= SceneDefinitions.ID_MAX && SCENE_ID.matcher(id).matches();
    }

    /** The chosen theme or layout was deleted between the check and the write. */
    private static ApiException sceneRaced() {
        return new ApiException(HttpStatus.CONFLICT, "scene-conflict",
                "The theme or layout changed while saving. Reload and try again.");
    }

    private static ApiException slugConflict(String slug) {
        return new ApiException(HttpStatus.CONFLICT, "slug-conflict", "A world with slug '" + slug + "' exists");
    }

    /**
     * @param scene    the scene settings to store (the request's; omitted ones kept from the stored world)
     * @param layout   the legacy layout to store: the scene layout's twin when it has one, else the request's
     * @param existing the stored world on update (omitted {@code published} and {@code unlockAt} keep its values), or
     *                 null on create (published defaults to true, unlockAt to open)
     */
    private static World build(String id, WorldRequest r, ChapterScene scene, WorldLayout layout, int sortOrder,
            Instant created, Instant updated, World existing) {
        boolean published = r.published() != null ? r.published() : existing == null || existing.published();
        Instant unlockAt = r.unlockAtOr(existing == null ? null : existing.unlockAt());
        return new World(id, r.slug(), r.title().strip(), blankToNull(r.subtitle()), blankToNull(r.tagline()),
                layout, r.coverMediaId(), r.themeAccent(), sortOrder, unlockAt,
                blankToNull(r.introText()), blankToNull(r.outroText()), r.musicUrl(), published, created, updated,
                scene, existing != null ? existing.kind() : r.kind());
    }
}
