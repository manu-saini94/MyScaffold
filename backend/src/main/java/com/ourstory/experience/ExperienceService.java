package com.ourstory.experience;

import com.ourstory.admin.SceneDtos.SceneView;
import com.ourstory.admin.SceneKind;
import com.ourstory.admin.SceneService;
import com.ourstory.content.MomentRepository;
import com.ourstory.content.World;
import com.ourstory.content.WorldRepository;
import com.ourstory.experience.ExperienceDtos.Experience;
import com.ourstory.experience.ExperienceDtos.LockedWorldCard;
import com.ourstory.experience.ExperienceDtos.MediaRef;
import com.ourstory.experience.ExperienceDtos.OpenWorldCard;
import com.ourstory.experience.ExperienceDtos.Profile;
import com.ourstory.experience.ExperienceDtos.WorldCard;
import com.ourstory.media.MediaCard;
import com.ourstory.media.MediaRepository;
import com.ourstory.settings.SettingsService;
import java.time.Clock;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.stereotype.Service;

/**
 * Builds the single aggregated payload the SPA needs after unlock. A fixed number of SQL statements
 * regardless of how many worlds or moments exist (grouped queries, no per-world lookups). Nothing is cached:
 * locking is by time and {@code serverTime} must be fresh.
 */
@Service
public class ExperienceService {

    static final int PREVIEW_LIMIT = 3;
    static final int HERO_FALLBACK_MAX = 8;

    private final WorldRepository worlds;
    private final MomentRepository moments;
    private final MediaRepository media;
    private final SettingsService settings;
    private final SceneService scenes;
    private final Clock clock;

    public ExperienceService(WorldRepository worlds, MomentRepository moments, MediaRepository media,
            SettingsService settings, SceneService scenes, Clock clock) {
        this.worlds = worlds;
        this.moments = moments;
        this.media = media;
        this.settings = settings;
        this.scenes = scenes;
        this.clock = clock;
    }

    /** @param admin true for an ADMIN caller: unpublished worlds are included and nothing is locked */
    public Experience build(boolean admin) {
        Instant now = clock.instant();
        List<World> all = admin ? worlds.findAll() : worlds.findPublished();
        List<World> open = all.stream().filter(w -> admin || !WorldAccess.isTimeLocked(w, now)).toList();
        Map<String, List<String>> previews = moments.firstMediaIdsByWorld(PREVIEW_LIMIT);
        List<String> configuredHero = configuredHeroIds(admin, now);
        List<String> fallbackHero = fallbackHeroIds(open, previews);

        Set<String> cardIds = new LinkedHashSet<>(configuredHero);
        cardIds.addAll(fallbackHero);
        Map<String, MediaCard> cards = media.findCards(cardIds);

        Map<String, Integer> counts = moments.countsByWorld();
        Scenes resolved = new Scenes(
                scenes.views(SceneKind.THEME, all.stream().map(w -> w.scene().themeId()).toList()),
                scenes.views(SceneKind.LAYOUT, all.stream().map(w -> w.scene().layoutId()).toList()));
        List<WorldCard> cardsOut = all.stream()
                .map(w -> card(w, admin, now, cards, counts, previews, resolved)).toList();
        return new Experience(now, settings.appTitle(), settings.tagline(),
                settings.specialDate(), settings.easterEggNicknames(),
                List.of(new Profile("her", settings.herName(), "viewer"),
                        new Profile("me", settings.myName(), "decoy")),
                hero(configuredHero, fallbackHero, cards), cardsOut, admin ? Boolean.TRUE : null);
    }

    /** The resolved themes and layouts the cards point at, by id (one query each, none when nothing is set). */
    private record Scenes(Map<String, SceneView> themes, Map<String, SceneView> layouts) {
        SceneView theme(World w) {
            return w.scene().themeId() == null ? null : themes.get(w.scene().themeId());
        }

        SceneView layout(World w) {
            return w.scene().layoutId() == null ? null : layouts.get(w.scene().layoutId());
        }
    }

    private WorldCard card(World w, boolean admin, Instant now, Map<String, MediaCard> cards,
            Map<String, Integer> counts, Map<String, List<String>> previews, Scenes resolved) {
        if (!admin && WorldAccess.isTimeLocked(w, now)) {
            return new LockedWorldCard(w.slug(), w.title(), w.subtitle(), w.layout(), w.themeAccent(),
                    w.sortOrder(), true, w.unlockAt(), SceneService.teaser(resolved.theme(w)));
        }
        MediaCard cover = w.coverMediaId() == null ? null : cards.get(w.coverMediaId());
        return new OpenWorldCard(w.slug(), w.title(), w.subtitle(), w.tagline(), w.layout(), w.themeAccent(),
                w.sortOrder(), false, counts.getOrDefault(w.id(), 0), cover == null ? null : ref(cover),
                previews.getOrDefault(w.id(), List.of()), resolved.theme(w), resolved.layout(w));
    }

    /** Hero ids from settings that a viewer may see (admin: all); stale or foreign ids simply fall away. */
    private List<String> configuredHeroIds(boolean admin, Instant now) {
        List<String> configured = settings.heroMediaIds();
        if (admin) {
            return configured;
        }
        Set<String> visible = media.findViewerVisibleIds(configured, now);
        return configured.stream().filter(visible::contains).toList();
    }

    /** Covers of open worlds first, then the first moment photo of each open world. */
    private static List<String> fallbackHeroIds(List<World> open, Map<String, List<String>> previews) {
        Set<String> ids = new LinkedHashSet<>();
        open.stream().map(World::coverMediaId).filter(Objects::nonNull).forEach(ids::add);
        open.forEach(w -> previews.getOrDefault(w.id(), List.of()).stream().findFirst().ifPresent(ids::add));
        return List.copyOf(ids);
    }

    private static List<MediaRef> hero(List<String> configured, List<String> fallback,
            Map<String, MediaCard> cards) {
        List<MediaRef> hero = configured.stream().distinct().map(cards::get).filter(Objects::nonNull)
                .map(ExperienceService::ref).toList();
        if (!hero.isEmpty()) {
            return hero;
        }
        return fallback.stream().map(cards::get).filter(Objects::nonNull).limit(HERO_FALLBACK_MAX)
                .map(ExperienceService::ref).toList();
    }

    private static MediaRef ref(MediaCard c) {
        return new MediaRef(c.id(), c.width(), c.height(), c.lqip(), c.dominantColor());
    }
}
