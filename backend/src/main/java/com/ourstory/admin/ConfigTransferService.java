package com.ourstory.admin;

import com.ourstory.admin.ConfigTransferDtos.ChapterEntry;
import com.ourstory.admin.ConfigTransferDtos.ConfigBundle;
import com.ourstory.admin.ConfigTransferDtos.ImportReport;
import com.ourstory.admin.ConfigTransferDtos.SceneEntry;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.content.ChapterScene;
import com.ourstory.content.World;
import com.ourstory.content.WorldRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Export and import of the admin's scene work. Import checks EVERYTHING first and reports every problem at once (400
 * validation-failed, paths like {@code themes[2].definition.palette.dark.accent}); only a clean file is applied, in
 * one transaction. It creates or updates custom scenes by id and sets the listed chapters' settings by slug; it never
 * deletes anything and never touches a built-in. A dry run checks and reports without writing.
 */
@Service
public class ConfigTransferService {

    private final SceneRepository scenes;
    private final SceneService sceneService;
    private final BuiltInScenes builtIns;
    private final SceneJson json;
    private final WorldRepository worlds;
    private final ChapterLayouts chapterLayouts;
    private final ChapterWallpapers chapterWallpapers;
    private final VideoWallpapers videos;
    private final Clock clock;

    public ConfigTransferService(SceneRepository scenes, SceneService sceneService, BuiltInScenes builtIns,
            SceneJson json, WorldRepository worlds, ChapterLayouts chapterLayouts, ChapterWallpapers chapterWallpapers,
            VideoWallpapers videos, Clock clock) {
        this.videos = videos;
        this.chapterLayouts = chapterLayouts;
        this.chapterWallpapers = chapterWallpapers;
        this.scenes = scenes;
        this.sceneService = sceneService;
        this.builtIns = builtIns;
        this.json = json;
        this.worlds = worlds;
        this.clock = clock;
    }

    public ConfigBundle export() {
        List<ChapterEntry> chapters = worlds.findAll().stream().map(ConfigTransferService::chapter).toList();
        return new ConfigBundle(ConfigTransferDtos.FORMAT, ConfigTransferDtos.VERSION, now(),
                entries(SceneKind.THEME), entries(SceneKind.LAYOUT), chapters);
    }

    @Transactional
    public ImportReport importBundle(ConfigBundle bundle, boolean dryRun) {
        List<Map<String, String>> errors = new ArrayList<>();
        Map<String, Object> themes = checkScenes(SceneKind.THEME, bundle.themes(), errors);
        Map<String, Object> layouts = checkScenes(SceneKind.LAYOUT, bundle.layouts(), errors);
        Map<String, World> chapters = checkChapters(bundle.chapters(), themes, layouts.keySet(), errors);
        checkWallpaperedChapters(bundle, themes, errors);
        if (!errors.isEmpty()) {
            throw SceneJson.invalid(errors);
        }
        List<String> themesCreated = new ArrayList<>();
        List<String> themesUpdated = new ArrayList<>();
        List<String> layoutsCreated = new ArrayList<>();
        List<String> layoutsUpdated = new ArrayList<>();
        split(SceneKind.THEME, bundle.themes(), themesCreated, themesUpdated);
        split(SceneKind.LAYOUT, bundle.layouts(), layoutsCreated, layoutsUpdated);
        List<String> chaptersUpdated = bundle.chapters().stream().map(ChapterEntry::slug).toList();
        if (!dryRun) {
            Instant now = now();
            apply(SceneKind.THEME, bundle.themes(), themes, now);
            apply(SceneKind.LAYOUT, bundle.layouts(), layouts, now);
            // chapters not in the file may use an imported layout too
            bundle.layouts().forEach(l -> chapterLayouts.resync(l.id()));
            // the scenes are written first, so a chapter's layout can be one this file brings
            for (ChapterEntry c : bundle.chapters()) {
                World world = chapters.get(c.slug());
                worlds.updateScene(world.id(), new ChapterScene(c.themeId(), c.layoutId(), c.transitionIn(),
                        c.transitionMs(), c.transitionEasing(), c.wallpaper(), c.frame(), c.videoParticles()),
                        chapterLayouts.legacyFor(c.layoutId(), world.layout()), now);
            }
        }
        return new ImportReport(dryRun, themesCreated, themesUpdated, layoutsCreated, layoutsUpdated,
                chaptersUpdated);
    }

    /** Parsed definitions by id; problems go to {@code errors}. */
    private Map<String, Object> checkScenes(SceneKind kind, List<SceneEntry> entries,
            List<Map<String, String>> errors) {
        Map<String, Object> parsed = new HashMap<>();
        for (int i = 0; i < entries.size(); i++) {
            SceneEntry e = entries.get(i);
            String at = kind.folder + "[" + i + "]";
            if (parsed.containsKey(e.id())) {
                errors.add(SceneJson.error(at + ".id", "appears twice in the file"));
                continue;
            }
            if (builtIns.find(kind, e.id()).isPresent()
                    || scenes.findById(kind, e.id()).map(SceneRow::builtIn).orElse(false)) {
                errors.add(SceneJson.error(at + ".id", "is a built-in id; built-ins cannot be imported"));
            }
            if (e.basedOn() != null && builtIns.find(kind, e.basedOn()).isEmpty()) {
                errors.add(SceneJson.error(at + ".basedOn", "must name a built-in"));
            }
            SceneJson.Parsed<?> definition = json.parse(kind, e.definition(), at + ".definition");
            errors.addAll(definition.errors());
            if (definition.ok()) {
                errors.addAll(sceneService.missingMedia(definition.value(), at + ".definition"));
                errors.addAll(sceneService.readabilityErrors(definition.value(), at + ".definition"));
            }
            parsed.put(e.id(), definition.value());
        }
        return parsed;
    }

    /** The target world of each chapter entry, by slug. */
    private Map<String, World> checkChapters(List<ChapterEntry> entries, Map<String, Object> importedThemes,
            Set<String> importedLayouts, List<Map<String, String>> errors) {
        Map<String, World> targets = new HashMap<>();
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < entries.size(); i++) {
            ChapterEntry c = entries.get(i);
            String at = "chapters[" + i + "]";
            if (!seen.add(c.slug())) {
                errors.add(SceneJson.error(at + ".slug", "appears twice in the file"));
                continue;
            }
            Optional<World> world = worlds.findBySlug(c.slug());
            if (world.isEmpty()) {
                errors.add(SceneJson.error(at + ".slug", "is not a chapter here"));
            } else {
                targets.put(c.slug(), world.get());
            }
            boolean themeKnown = c.themeId() == null || importedThemes.containsKey(c.themeId())
                    || scenes.existsById(SceneKind.THEME, c.themeId());
            boolean videoMissing = c.wallpaper() != null
                    && c.wallpaper().videoId().filter(id -> !videos.isReady(id)).isPresent();
            if (videoMissing) {
                errors.add(SceneJson.error(at + ".wallpaper", SceneService.VIDEO_MISSING));
            }
            if (!themeKnown) {
                errors.add(SceneJson.error(at + ".themeId", "is neither in the file nor here"));
            } else if (!videoMissing && c.themeId() != null && c.wallpaper() != null
                    && themeFor(c.themeId(), importedThemes) instanceof ThemeDefinition t
                    && !ChapterWallpapers.unreadableModes(t, c.wallpaper(), videos).isEmpty()) {
                errors.add(SceneJson.error(at + ".wallpaper", "no text colour of the theme reads on this wallpaper"));
            }
            if (c.layoutId() != null && !importedLayouts.contains(c.layoutId())
                    && !scenes.existsById(SceneKind.LAYOUT, c.layoutId())) {
                errors.add(SceneJson.error(at + ".layoutId", "is neither in the file nor here"));
            }
        }
        return targets;
    }

    /**
     * Stored chapters this file does not list keep their theme and their own wallpaper: each imported theme's new palette
     * must still read over those wallpapers (the listed chapters are checked with their new settings).
     */
    private void checkWallpaperedChapters(ConfigBundle bundle, Map<String, Object> themes, List<Map<String, String>> errors) {
        Set<String> listed = new HashSet<>(bundle.chapters().stream().map(ChapterEntry::slug).toList());
        for (int i = 0; i < bundle.themes().size(); i++) {
            String id = bundle.themes().get(i).id();
            List<String> unreadable = chapterWallpapers.unreadableChapters(id, themes.get(id)).stream()
                    .filter(slug -> !listed.contains(slug)).toList();
            if (!unreadable.isEmpty()) {
                errors.add(SceneJson.error("themes[" + i + "].definition", ChapterWallpapers.UNREADABLE + " of chapter(s) "
                        + String.join(", ", unreadable)));
            }
        }
    }

    /** The chapter's theme as it will be after the import: the file's copy first, else the stored one; null if none. */
    private Object themeFor(String id, Map<String, Object> imported) {
        if (imported.containsKey(id)) {
            return imported.get(id);
        }
        // a stored theme that no longer parses or passes the schema: nothing to check it against
        return chapterWallpapers.storedTheme(id);
    }

    private void split(SceneKind kind, List<SceneEntry> entries, List<String> created, List<String> updated) {
        for (SceneEntry e : entries) {
            (scenes.existsById(kind, e.id()) ? updated : created).add(e.id());
        }
    }

    private void apply(SceneKind kind, List<SceneEntry> entries, Map<String, Object> parsed, Instant now) {
        for (SceneEntry e : entries) {
            String definition = json.write(parsed.get(e.id()));
            SceneRow row = new SceneRow(e.id(), e.name().strip(), false, e.basedOn(), definition, now, now);
            if (!scenes.updateCustom(kind, row)) {
                scenes.insert(kind, row);
            }
        }
    }

    private List<SceneEntry> entries(SceneKind kind) {
        return scenes.findCustom(kind).stream().map(r -> new SceneEntry(r.id(), r.name(), r.basedOn(),
                json.tree(json.read(kind, r.definition())))).toList();
    }

    private static ChapterEntry chapter(World w) {
        ChapterScene s = w.scene();
        return new ChapterEntry(w.slug(), s.themeId(), s.layoutId(), s.transitionIn(), s.transitionMs(),
                s.transitionEasing(), s.wallpaper(), s.frame(), s.videoParticles());
    }

    private Instant now() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
    }
}
