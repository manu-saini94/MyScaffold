package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ourstory.admin.SceneDefinitions.Overlay;
import com.ourstory.admin.SceneDefinitions.Palette;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/**
 * Pins every built-in theme to the owner's 20-theme table (docs/our-world-plan.md, "The owner's 20-theme table")
 * and the eight added in UX round 3:
 * ambient layer, overlay effects and default transition. A change to a built-in that drifts from the table fails here.
 * Also checks that body text stays readable (WCAG AA, 4.5:1) on every background tone in both modes.
 */
class BuiltInThemeTableTest {

    /** id -> {ambient layer, default transition, overlay fx...}. Table wording mapped to our ids in the comments. */
    private static final Map<String, List<String>> TABLE = Map.ofEntries(
            Map.entry("twilight-blend", List.of("merged", "color-morph", "vignette")), // stars and petals mixed
            Map.entry("starlit-portal", List.of("starfield", "portal", "bloom")), // + rune ring (runeRing param)
            Map.entry("floating-isles", List.of("isles", "camera-parallax", "lightLeak")), // light rays, cinematic camera
            Map.entry("firefly-forest", List.of("fireflies", "particle-dissolve", "vignette", "blur")), // fog = blur
            Map.entry("cotton-candy-sky", List.of("clouds", "color-morph", "grain")), // paper texture = grain
            Map.entry("golden-hour", List.of("bokeh", "match-cut", "lightLeak")),
            Map.entry("love-letter", List.of("petals", "letter-reveal", "grain")), // falling rose petals, paper grain
            Map.entry("rose-petal-drift", List.of("petals", "liquid-wipe", "bloom")), // soft glow = bloom
            Map.entry("aurora-night", List.of("aurora", "crossfade", "grain")),
            Map.entry("moonlit-lake", List.of("waves", "zoom-through", "vignette")), // shimmer, ripples
            Map.entry("sakura-breeze", List.of("blossoms", "liquid-wipe", "bloom")), // light bloom
            Map.entry("monsoon-window", List.of("glass-rain", "crossfade", "blur", "vignette")), // condensation param
            Map.entry("festival-of-lights", List.of("lanterns", "bloom", "bokeh")), // diyas/lanterns, warm bokeh
            Map.entry("vintage-film", List.of("dust", "film-burn", "grain")), // flicker, scratches as params
            Map.entry("ocean-sunset", List.of("waves", "camera-parallax", "lightLeak")), // lens flare, parallax
            Map.entry("winter-snowfall", List.of("snow", "crossfade", "vignette")), // frost vignette
            Map.entry("nebula-dream", List.of("nebula", "portal", "bloom")),
            Map.entry("candlelight", List.of("embers", "bloom", "vignette")), // candle flicker glow points
            Map.entry("paper-hearts", List.of("hearts", "page-turn", "grain")), // origami param, paper texture
            Map.entry("minimal-blush", List.of("none", "crossfade")),
            // UX round 3 (docs/ux-round3-plan.md, Phase 5)
            Map.entry("royal-peacock", List.of("bokeh", "color-morph", "vignette")),
            Map.entry("marigold-mandap", List.of("petals", "bloom", "bokeh")),
            Map.entry("mehndi-night", List.of("fireflies", "particle-dissolve", "vignette")),
            Map.entry("lavender-dusk", List.of("dust", "crossfade", "bloom")),
            Map.entry("emerald-forest", List.of("fireflies", "zoom-through", "lightLeak", "vignette")),
            Map.entry("midnight-roses", List.of("petals", "letter-reveal", "vignette")),
            Map.entry("desert-dunes", List.of("dust", "camera-parallax", "grain", "lightLeak")),
            Map.entry("blue-pottery", List.of("none", "page-turn", "grain")));

    private static ValidatorFactory factory;
    private static BuiltInScenes builtIns;

    @BeforeAll
    static void load() {
        factory = Validation.buildDefaultValidatorFactory();
        ObjectMapper mapper = new ObjectMapper();
        builtIns = new BuiltInScenes(mapper, new SceneJson(mapper, factory.getValidator()));
    }

    @AfterAll
    static void close() {
        factory.close();
    }

    private static ThemeDefinition theme(String id) {
        return (ThemeDefinition) builtIns.find(SceneKind.THEME, id).orElseThrow().definition();
    }

    @Test
    void theBuiltInsAreExactlyTheTables() {
        assertThat(builtIns.all(SceneKind.THEME).keySet()).containsExactlyInAnyOrderElementsOf(TABLE.keySet());
    }

    @Test
    void everyThemeHasTheTablesLayerTransitionAndEffects() {
        TABLE.forEach((id, row) -> {
            ThemeDefinition t = theme(id);
            assertThat(SceneDefinitions.wire(t.ambient().layer())).as(id + " layer").isEqualTo(row.get(0));
            assertThat(SceneDefinitions.wire(t.defaultTransition())).as(id + " transition").isEqualTo(row.get(1));
            assertThat(t.overlays().stream().map(Overlay::fx).map(SceneDefinitions::wire).toList())
                    .as(id + " overlays").containsExactlyElementsOf(row.subList(2, row.size()));
        });
    }

    @Test
    void theTablesExtrasAreExplicitParams() {
        assertThat(theme("starlit-portal").ambient().params()).containsEntry("runeRing", true);
        assertThat(theme("floating-isles").ambient().params()).containsKey("mist");
        assertThat(theme("monsoon-window").ambient().params()).containsKey("condensation");
        assertThat(theme("vintage-film").ambient().params()).containsEntry("scratches", true);
    }

    @Test
    void bodyTextPassesAaOnEveryBackgroundToneInBothModes() {
        TABLE.keySet().forEach(id -> {
            ThemeDefinition t = theme(id);
            for (Palette p : List.of(t.palette().light(), t.palette().dark())) {
                for (String tone : List.of(p.bg(), p.bgAlt(), p.surface())) {
                    assertThat(contrast(p.text(), tone)).as(id + " text " + p.text() + " on " + tone)
                            .isGreaterThanOrEqualTo(4.5);
                }
            }
        });
        // kraft: the light background is a brown/tan, not near-white
        assertThat(luminance(theme("paper-hearts").palette().light().bg())).isLessThan(0.6);
    }

    private static double contrast(String a, String b) {
        double la = luminance(a);
        double lb = luminance(b);
        return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    }

    /** WCAG relative luminance of a #rrggbb colour (the built-ins use that form for palette values). */
    private static double luminance(String hex) {
        double[] c = new double[3];
        for (int i = 0; i < 3; i++) {
            double v = Integer.parseInt(hex.substring(1 + 2 * i, 3 + 2 * i), 16) / 255.0;
            c[i] = v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        }
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    }
}
