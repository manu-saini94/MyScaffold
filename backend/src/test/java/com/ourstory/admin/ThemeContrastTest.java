package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.admin.ThemeContrast.ModeReport;
import com.ourstory.admin.ThemeContrast.Report;
import com.ourstory.admin.ThemeContrast.RoleCheck;
import com.ourstory.admin.ThemeContrast.Warning;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

/**
 * The Java mirror of readableText.ts: the same numbers as contrastReport.test.ts for a known palette, and the same
 * report as the TypeScript side for all 20 built-ins (src/test/resources/contrast-parity.json, written by
 * frontend/src/features/scenes/theme/contrastParity.test.ts).
 */
class ThemeContrastTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static ValidatorFactory factory;
    private static SceneJson json;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        json = new SceneJson(MAPPER, factory.getValidator());
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    private static final String KNOWN = """
            {"palette":{
              "light":{"bg":"#ffffff","bgAlt":"#ffffff","surface":"#fff4e8","accent":"#ff0000","accent2":"#0000ff",
                       "text":"#777777","glow":"#ff0000"},
              "dark":{"bg":"#000000","bgAlt":"#000000","surface":"#111111","accent":"#ffcc00","accent2":"#ff88cc",
                      "text":"#ffffff","glow":"#ffcc00"}},
             "background":{"type":"solid","value":{"light":"#fff4e8","dark":"#000000"}},
             "ambient":{"layer":"none","density":0.5,"speed":1},
             "overlays":[],"defaultTransition":"crossfade","motion":"medium"}""";

    static ThemeDefinition theme(String text) throws Exception {
        SceneJson.Parsed<ThemeDefinition> parsed = json.parse(MAPPER.readTree(text), ThemeDefinition.class, "d");
        assertThat(parsed.errors()).isEmpty();
        return parsed.value();
    }

    private static RoleCheck role(ModeReport mode, String name) {
        return mode.roles().stream().filter(r -> r.role().equals(name)).findFirst().orElseThrow();
    }

    @Test
    void knownPaletteGivesTheSameNumbersAsTheEditor() throws Exception {
        Report report = ThemeContrast.report(theme(KNOWN));
        ModeReport light = report.light();
        assertThat(light.tones()).extracting(ThemeContrast.Tone::colour)
                .containsExactly("#ffffff", "#ffffff", "#fff4e8", "#fff4e8");

        RoleCheck text = role(light, "text");
        assertThat(List.of(text.own(), text.used(), text.change())).containsExactly("#777777", "#000000", "replaced");
        assertThat(text.min()).isCloseTo(19.357512498565402, within(1e-10));
        assertThat(text.ownMin()).isCloseTo(4.127841550824516, within(1e-10));

        RoleCheck muted = role(light, "muted");
        assertThat(List.of(muted.used(), muted.change())).containsExactly("#4d4d4d", "kept");
        assertThat(muted.min()).isCloseTo(7.79202817816274, within(1e-10));

        RoleCheck link = role(light, "link");
        assertThat(List.of(link.own(), link.used(), link.change())).containsExactly("#ff0000", "#e00000", "nudged");
        assertThat(link.min()).isCloseTo(4.642691988618861, within(1e-10));

        RoleCheck button = role(light, "button");
        assertThat(List.of(button.used(), button.change())).containsExactly("#ffffff", "kept");
        assertThat(button.against().get(0).ratio()).isCloseTo(5.036625019264309, within(1e-10));

        assertThat(report.warnings()).containsExactly(
                new Warning("light", "text", "replaced", "#777777", "#000000"),
                new Warning("light", "link", "nudged", "#ff0000", "#e00000"),
                new Warning("light", "heading1", "nudged", "#ff0000", "#e00000"));
        assertThat(report.unreadable()).isFalse();
    }

    @Test
    void aPaletteWhereNeitherBlackNorWhiteReadsIsUnreadable() throws Exception {
        String clash = KNOWN.replace("\"bg\":\"#000000\"", "\"bg\":\"#ffffff\"")
                .replace("\"surface\":\"#111111\"", "\"surface\":\"#000000\"");
        Report report = ThemeContrast.report(theme(clash));
        assertThat(report.dark().readable()).isFalse();
        assertThat(report.unreadable()).isTrue();
    }

    @Test
    void rgbaWithoutAnAlphaIsOpaque() {
        assertThat(ThemeContrast.alphaOf("rgba(10, 20, 30)")).isEqualTo(1);
        assertThat(ThemeContrast.over("rgba(10, 20, 30)", "#ffffff")).isEqualTo("#0a141e");
        assertThat(ThemeContrast.over("#00000080", "#ffffff")).isEqualTo("#7f7f7f");
    }

    @Test
    void theTwentyBuiltInsMatchTheTypeScriptReport() throws Exception {
        JsonNode fixture;
        try (InputStream in = getClass().getResourceAsStream("/contrast-parity.json")) {
            fixture = MAPPER.readTree(in).get("themes");
        }
        Map<String, BuiltInScenes.Preset> builtIns = new BuiltInScenes(MAPPER, json).all(SceneKind.THEME);
        List<String> ids = new ArrayList<>();
        fixture.fieldNames().forEachRemaining(ids::add);
        assertThat(ids).containsExactlyInAnyOrderElementsOf(builtIns.keySet());

        for (String id : ids) {
            Report report = ThemeContrast.report((ThemeDefinition) builtIns.get(id).definition());
            JsonNode expected = fixture.get(id);
            assertThat(report.unreadable()).as(id).isEqualTo(expected.get("unreadable").asBoolean());
            compare(id + " light", report.light(), expected.get("light"));
            compare(id + " dark", report.dark(), expected.get("dark"));
        }
    }

    /**
     * The crafted themes of the fixture reach what no built-in does: replaced text, an unreadable mode with the button
     * text falling back, translucent stops (rgba and #rrggbbaa), 3-digit hex, an accent replaced by the text, rgba()
     * without an alpha.
     */
    @Test
    void theCraftedThemesMatchTheTypeScriptReport() throws Exception {
        JsonNode synthetic;
        Map<String, List<String>> videos = new HashMap<>();
        try (InputStream in = getClass().getResourceAsStream("/contrast-parity.json")) {
            JsonNode root = MAPPER.readTree(in);
            synthetic = root.get("synthetic");
            root.get("videos").fields().forEachRemaining(e -> {
                List<String> tones = new ArrayList<>();
                e.getValue().forEach(t -> tones.add(t.asText()));
                videos.put(e.getKey(), tones);
            });
        }
        // the uploaded videos the crafted themes show: their sampled tones, as the video repository answers
        ThemeContrast.VideoTones tones = id -> videos.getOrDefault(id, List.of());
        List<String> names = new ArrayList<>();
        synthetic.fieldNames().forEachRemaining(names::add);
        assertThat(names).contains("text-replaced", "unreadable-dark", "alpha-stops", "short-hex", "accent-replaced",
                "rgba-no-alpha", "live-video", "live-video-unreadable", "live-video-unknown");
        for (String name : names) {
            JsonNode entry = synthetic.get(name);
            Report report = ThemeContrast.report(theme(MAPPER.writeValueAsString(entry.get("definition"))), tones);
            JsonNode expected = entry.get("report");
            assertThat(report.unreadable()).as(name).isEqualTo(expected.get("unreadable").asBoolean());
            compare(name + " light", report.light(), expected.get("light"));
            compare(name + " dark", report.dark(), expected.get("dark"));
        }
        Report unreadable = ThemeContrast.report(theme(MAPPER.writeValueAsString(synthetic.at("/unreadable-dark/definition"))));
        assertThat(role(unreadable.dark(), "button").change()).isEqualTo("replaced");
    }

    private static void compare(String where, ModeReport actual, JsonNode expected) {
        List<String> tones = actual.tones().stream().map(t -> t.name() + " " + t.colour()).toList();
        List<String> expectedTones = new ArrayList<>();
        expected.get("tones").forEach(t -> expectedTones.add(t.asText()));
        assertThat(tones).as(where).containsExactlyElementsOf(expectedTones);
        assertThat(actual.readable()).as(where).isEqualTo(expected.get("readable").asBoolean());

        Iterator<String> roles = expected.get("roles").fieldNames();
        List<String> names = new ArrayList<>();
        roles.forEachRemaining(names::add);
        assertThat(actual.roles()).extracting(RoleCheck::role).as(where).containsExactlyElementsOf(names);
        for (RoleCheck r : actual.roles()) {
            JsonNode e = expected.get("roles").get(r.role());
            String at = where + " " + r.role();
            assertThat(List.of(r.own(), r.used(), r.change())).as(at)
                    .containsExactly(e.get("own").asText(), e.get("used").asText(), e.get("change").asText());
            assertThat(r.against()).as(at).hasSize(e.get("ratios").size());
            for (int i = 0; i < r.against().size(); i++) {
                double rounded = Math.round(r.against().get(i).ratio() * 1e6) / 1e6;
                assertThat(rounded).as(at + " #" + i).isEqualTo(e.get("ratios").get(i).asDouble());
            }
        }
    }
}
