package com.ourstory.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.ourstory.admin.SceneDefinitions.Ambient;
import com.ourstory.admin.SceneDefinitions.Background;
import com.ourstory.admin.SceneDefinitions.BackgroundType;
import com.ourstory.admin.SceneDefinitions.BackgroundValue;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.admin.SceneDtos.DuplicateRequest;
import com.ourstory.admin.SceneDtos.LockedSceneView;
import com.ourstory.admin.SceneDtos.SceneResponse;
import com.ourstory.admin.SceneDtos.SceneUpdateRequest;
import com.ourstory.admin.SceneDtos.SceneView;
import com.ourstory.common.ApiException;
import com.ourstory.media.MediaRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Theme and layout rules (decision D4): built-ins are read-only, the admin edits a duplicate; "reset" puts a duplicate
 * back to the built-in it was based on, re-copied from the classpath. A scene a chapter uses cannot be deleted.
 */
@Service
public class SceneService {

    private static final Logger log = LoggerFactory.getLogger(SceneService.class);

    private static final Pattern SLUG = Pattern.compile(SceneDefinitions.SLUG);
    private static final int MAX_COPY_SUFFIX = 99;

    /** The field message for a video reference this server cannot show (videos are files, not part of an export). */
    public static final String VIDEO_MISSING = "must be one of your uploaded videos (videos are not part of an export)";

    private final SceneRepository scenes;
    private final BuiltInScenes builtIns;
    private final SceneJson json;
    private final MediaRepository media;
    private final ChapterLayouts chapterLayouts;
    private final ChapterWallpapers chapterWallpapers;
    private final VideoWallpapers videos;
    private final Clock clock;

    public SceneService(SceneRepository scenes, BuiltInScenes builtIns, SceneJson json, MediaRepository media,
            ChapterLayouts chapterLayouts, ChapterWallpapers chapterWallpapers, VideoWallpapers videos, Clock clock) {
        this.videos = videos;
        this.chapterLayouts = chapterLayouts;
        this.chapterWallpapers = chapterWallpapers;
        this.scenes = scenes;
        this.builtIns = builtIns;
        this.json = json;
        this.media = media;
        this.clock = clock;
    }

    public List<SceneResponse> list(SceneKind kind) {
        Map<String, List<String>> usage = scenes.usage(kind);
        return scenes.findAll(kind).stream().map(r -> response(kind, r, usage.getOrDefault(r.id(), List.of())))
                .toList();
    }

    public SceneResponse get(SceneKind kind, String id) {
        return response(kind, require(kind, id), scenes.usedBy(kind, id));
    }

    /** A new custom copy; it remembers the built-in it descends from, so it can be reset later. */
    public SceneResponse duplicate(SceneKind kind, String sourceId, DuplicateRequest request) {
        SceneRow source = require(kind, sourceId);
        String id = request != null && request.id() != null ? request.id() : freeCopyId(kind, source.id());
        String name = request != null && request.name() != null && !request.name().isBlank()
                ? request.name().strip() : copyName(source.name());
        String basedOn = source.builtIn() ? source.id() : source.basedOn();
        Instant now = now();
        SceneRow copy = new SceneRow(id, name, false, basedOn, source.definition(), now, now);
        try {
            scenes.insert(kind, copy);
        } catch (DuplicateKeyException taken) {
            throw idConflict(kind, id);
        }
        return response(kind, copy, List.of());
    }

    public SceneResponse update(SceneKind kind, String id, SceneUpdateRequest request) {
        SceneRow existing = requireCustom(kind, id);
        Object definition = validated(kind, request.definition(), "definition");
        requireReadable(definition);
        // its chapters with a wallpaper of their own must still read over it (ChapterWallpapers)
        chapterWallpapers.requireChaptersReadable(id, definition);
        SceneRow updated = new SceneRow(id, request.name().strip(), false, existing.basedOn(), json.write(definition),
                existing.createdAt(), now());
        if (!scenes.updateCustom(kind, updated)) {
            throw ApiException.notFound(kind.label);
        }
        resyncChapters(kind, id);
        return response(kind, updated, scenes.usedBy(kind, id));
    }

    public void delete(SceneKind kind, String id) {
        requireCustom(kind, id);
        List<String> usedBy = scenes.usedBy(kind, id);
        if (!usedBy.isEmpty()) {
            throw inUse(kind, usedBy);
        }
        try {
            if (!scenes.deleteCustom(kind, id)) {
                throw ApiException.notFound(kind.label);
            }
        } catch (DataIntegrityViolationException raced) {
            // a chapter picked it between the check and the delete
            throw inUse(kind, scenes.usedBy(kind, id));
        }
    }

    /** Puts a duplicate's definition back to its built-in's (as shipped on the classpath); the name stays. */
    public SceneResponse reset(SceneKind kind, String id) {
        SceneRow existing = requireCustom(kind, id);
        BuiltInScenes.Preset preset = existing.basedOn() == null ? null
                : builtIns.find(kind, existing.basedOn()).orElse(null);
        if (preset == null) {
            throw new ApiException(HttpStatus.CONFLICT, "no-preset", "This " + kind.label.toLowerCase(Locale.ROOT)
                    + " was not duplicated from a built-in, so there is nothing to reset it to");
        }
        chapterWallpapers.requireChaptersReadable(id, preset.definition());
        SceneRow reset = new SceneRow(id, existing.name(), false, existing.basedOn(), json.write(preset.definition()),
                existing.createdAt(), now());
        if (!scenes.updateCustom(kind, reset)) {
            throw ApiException.notFound(kind.label);
        }
        resyncChapters(kind, id);
        return response(kind, reset, scenes.usedBy(kind, id));
    }

    /** An edited layout may name another preset: its chapters' legacy column follows (ChapterLayouts). */
    private void resyncChapters(SceneKind kind, String id) {
        if (kind == SceneKind.LAYOUT) {
            chapterLayouts.resync(id);
        }
    }

    /**
     * Strict parse plus the rules a schema cannot check: a theme's background images must be in our own library.
     *
     * @throws ApiException 400 validation-failed with full field paths
     */
    public Object validated(SceneKind kind, JsonNode definition, String path) {
        SceneJson.Parsed<?> parsed = json.parse(kind, definition, path);
        if (!parsed.ok()) {
            throw SceneJson.invalid(parsed.errors());
        }
        List<Map<String, String>> missing = missingMedia(parsed.value(), path);
        if (!missing.isEmpty()) {
            throw SceneJson.invalid(missing);
        }
        return parsed.value();
    }

    /**
     * A theme whose body text cannot read in some mode, not even as black or white (ThemeContrast): the one contrast
     * problem the engine cannot fix, so it is refused. Every other adjustment is only a warning in the response.
     *
     * @throws ApiException 422 unreadable-palette, with the failing {@code modes}
     */
    private void requireReadable(Object definition) {
        List<String> modes = unreadableModes(definition);
        if (!modes.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "unreadable-palette", "No text colour reads on "
                    + "every background in " + String.join(" and ", modes) + " mode, not even black or white. Bring "
                    + "bg, bgAlt, surface and the background colours closer together.", Map.of("modes", modes));
        }
    }

    /** The import's form of {@link #requireReadable}: one validation error per unreadable mode. */
    List<Map<String, String>> readabilityErrors(Object definition, String path) {
        return unreadableModes(definition).stream()
                .map(mode -> SceneJson.error(path + ".palette." + mode, "no text colour reads on every background"))
                .toList();
    }

    private List<String> unreadableModes(Object definition) {
        if (!(definition instanceof ThemeDefinition theme)) {
            return List.of();
        }
        ThemeContrast.Report report = ThemeContrast.report(theme, videos);
        return Stream.of(report.light(), report.dark()).filter(m -> !m.readable()).map(ThemeContrast.ModeReport::mode)
                .toList();
    }

    /**
     * Background image ids of a theme that are not in the media library, and video wallpapers that are not uploaded
     * here (or have no poster yet), as validation errors.
     */
    List<Map<String, String>> missingMedia(Object definition, String path) {
        List<Map<String, String>> errors = new ArrayList<>();
        if (definition instanceof ThemeDefinition theme && theme.background() != null) {
            if (theme.background().type() == BackgroundType.IMAGE) {
                checkImage(theme.background().value().light(), path + ".background.value.light", errors);
                checkImage(theme.background().value().dark(), path + ".background.value.dark", errors);
            } else if (theme.background().type() == BackgroundType.LIVE) {
                checkVideo(theme.background().value().light(), path + ".background.value.light", errors);
                checkVideo(theme.background().value().dark(), path + ".background.value.dark", errors);
            }
        }
        return errors;
    }

    private void checkVideo(Object side, String field, List<Map<String, String>> errors) {
        WallpaperRef.videoIdOf(side).filter(id -> !videos.isReady(id))
                .ifPresent(id -> errors.add(SceneJson.error(field, VIDEO_MISSING)));
    }

    private void checkImage(Object mediaId, String field, List<Map<String, String>> errors) {
        if (mediaId instanceof String id && !media.existsById(id)) {
            errors.add(SceneJson.error(field, "must be a photo in the library"));
        }
    }

    /**
     * Viewer shape of the given scenes, by id, in one query. Unknown ids are simply absent, and so is a stored
     * definition that no longer parses (logged by id, never its content): one bad row must not break the experience.
     */
    public Map<String, SceneView> views(SceneKind kind, Collection<String> ids) {
        List<String> wanted = ids.stream().filter(Objects::nonNull).distinct().toList();
        Map<String, SceneView> views = new LinkedHashMap<>();
        for (SceneRow r : scenes.findByIds(kind, wanted).values()) {
            try {
                views.put(r.id(), new SceneView(r.id(), r.name(), json.read(kind, r.definition())));
            } catch (IllegalStateException unreadable) {
                log.warn("Stored {} '{}' does not parse; left out of the viewer response", kind.label, r.id());
            }
        }
        return Map.copyOf(views);
    }

    /**
     * What a LOCKED chapter may show of its theme: the look only. No name (it can be a spoiler), no audio, no photo
     * and no uploaded video (an image background, or a live one with a video in either mode, becomes the palette
     * background colour of each mode), and ambient params keep only numbers and booleans (a short text could be a
     * spoiler too).
     */
    public static LockedSceneView teaser(SceneView view) {
        if (view == null) {
            return null;
        }
        ThemeDefinition t = (ThemeDefinition) view.definition();
        Background background = !showsUpload(t.background()) ? t.background()
                : new Background(BackgroundType.SOLID,
                        new BackgroundValue(t.palette().light().bg(), t.palette().dark().bg()), null);
        Ambient a = t.ambient();
        Map<String, Object> params = a.params() == null ? null : a.params().entrySet().stream()
                .filter(e -> !(e.getValue() instanceof String))
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue, (x, y) -> x, LinkedHashMap::new));
        Ambient ambient = new Ambient(a.layer(), a.density(), a.speed(), a.color(), params);
        return new LockedSceneView(new ThemeDefinition(t.palette(), background, ambient, t.overlays(),
                t.typography(), t.cursor(), null, t.defaultTransition(), t.defaultTransitionMs(), t.motion(), t.frame(),
                t.videoParticles()));
    }

    /** Whether the background is one of the admin's own files: a library photo or an uploaded video. */
    private static boolean showsUpload(Background background) {
        return background.type() == BackgroundType.IMAGE || background.type() == BackgroundType.LIVE
                && (WallpaperRef.videoIdOf(background.value().light()).isPresent()
                        || WallpaperRef.videoIdOf(background.value().dark()).isPresent());
    }

    /** Path ids are checked before they reach the database. */
    private static String requireId(String id, SceneKind kind) {
        if (id == null || id.length() > SceneDefinitions.ID_MAX || !SLUG.matcher(id).matches()) {
            throw ApiException.badRequest("Invalid " + kind.label.toLowerCase(Locale.ROOT) + " id");
        }
        return id;
    }

    private SceneRow require(SceneKind kind, String id) {
        return scenes.findById(kind, requireId(id, kind)).orElseThrow(() -> ApiException.notFound(kind.label));
    }

    private SceneRow requireCustom(SceneKind kind, String id) {
        SceneRow row = require(kind, id);
        if (row.builtIn()) {
            throw new ApiException(HttpStatus.CONFLICT, "built-in-read-only",
                    "Built-in " + kind.folder + " are read-only. Duplicate it and edit the copy.");
        }
        return row;
    }

    private String freeCopyId(SceneKind kind, String sourceId) {
        String base = sourceId.length() > SceneDefinitions.ID_MAX - 8
                ? sourceId.substring(0, SceneDefinitions.ID_MAX - 8).replaceAll("-+$", "") : sourceId;
        return Stream.iterate(1, n -> n + 1).limit(MAX_COPY_SUFFIX)
                .map(n -> n == 1 ? base + "-copy" : base + "-copy-" + n)
                .filter(candidate -> !scenes.existsById(kind, candidate)).findFirst()
                .orElseThrow(() -> idConflict(kind, base + "-copy"));
    }

    private static String copyName(String name) {
        String copy = name + " (copy)";
        return copy.length() <= SceneDefinitions.NAME_MAX ? copy : copy.substring(0, SceneDefinitions.NAME_MAX);
    }

    private SceneResponse response(SceneKind kind, SceneRow r, List<String> usedBy) {
        Object definition = json.read(kind, r.definition());
        List<ThemeContrast.Warning> warnings = definition instanceof ThemeDefinition theme
                ? ThemeContrast.report(theme, videos).warnings() : null;
        return new SceneResponse(r.id(), r.name(), r.builtIn(), r.basedOn(), definition, usedBy, r.createdAt(),
                r.updatedAt(), warnings);
    }

    private Instant now() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
    }

    private static ApiException idConflict(SceneKind kind, String id) {
        return new ApiException(HttpStatus.CONFLICT, "scene-id-conflict",
                "A " + kind.label.toLowerCase(Locale.ROOT) + " with id '" + id + "' exists");
    }

    private static ApiException inUse(SceneKind kind, List<String> usedBy) {
        String what = kind.label.toLowerCase(Locale.ROOT);
        return new ApiException(HttpStatus.CONFLICT, "scene-in-use", "This " + what + " is used by " + usedBy.size()
                + " chapter(s). Pick another " + what + " for them first.", Map.of("usedBy", usedBy));
    }
}
