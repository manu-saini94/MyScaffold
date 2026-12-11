package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.ourstory.admin.SceneDefinitions.BackgroundType;
import com.ourstory.admin.SceneDefinitions.LayoutDefinition;
import com.ourstory.admin.SceneDefinitions.LayoutKind;
import com.ourstory.admin.SceneDefinitions.ThemeDefinition;
import com.ourstory.content.WorldLayout;
import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import java.io.InputStream;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The theme and layout schema: the owner's shapes, the plan's safety rules (Part B) and decision D7 (light AND dark). */
class SceneDefinitionValidationTest {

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

    private static ObjectNode definition(String folder, String id) throws Exception {
        try (InputStream in = SceneDefinitionValidationTest.class
                .getResourceAsStream("/scenes/" + folder + "/" + id + ".json")) {
            return (ObjectNode) MAPPER.readTree(in).get("definition");
        }
    }

    /** twilight-blend: a gradient background, an ambient colour and params, two overlays. */
    private static ObjectNode theme() throws Exception {
        return definition("themes", "twilight-blend");
    }

    private static List<String> themeFields(JsonNode definition) {
        return fields(json.parse(definition, ThemeDefinition.class, "definition").errors());
    }

    private static List<String> layoutFields(JsonNode definition) {
        return fields(json.parse(definition, LayoutDefinition.class, "definition").errors());
    }

    private static List<String> fields(List<Map<String, String>> errors) {
        return errors.stream().map(e -> e.get("field")).toList();
    }

    private static List<Map<String, String>> themeErrors(JsonNode definition) {
        return json.parse(definition, ThemeDefinition.class, "definition").errors();
    }

    // --- built-ins -----------------------------------------------------------------------------------

    @Test
    void everyBuiltInThemeAndLayoutLoadsAndValidates() {
        BuiltInScenes builtIns = new BuiltInScenes(MAPPER, json);
        assertThat(builtIns.all(SceneKind.THEME)).hasSize(28).containsKeys("twilight-blend", "starlit-portal",
                "floating-isles", "firefly-forest", "cotton-candy-sky", "golden-hour", "love-letter",
                "rose-petal-drift", "aurora-night", "moonlit-lake", "sakura-breeze", "monsoon-window",
                "festival-of-lights", "vintage-film", "ocean-sunset", "winter-snowfall", "nebula-dream",
                "candlelight", "paper-hearts", "minimal-blush", "royal-peacock", "marigold-mandap", "mehndi-night",
                "lavender-dusk", "emerald-forest", "midnight-roses", "desert-dunes", "blue-pottery");
        assertThat(builtIns.all(SceneKind.LAYOUT)).hasSize(31).containsKeys("netflix-rows", "ken-burns", "masonry",
                "polaroid-scatter", "film-strip", "timeline", "scrapbook", "coverflow", "split-story", "card-stack",
                "bento", "heart-mosaic", "constellation", "parallax-scroll", "magazine", "gallery-wall",
                "map-journey", "orbit", "envelopes", "letterbox", "postcards", "photo-booth", "clothesline",
                "calendar", "filmstrip-reel", "hero-spotlight", "justified-rows", "mosaic-quilt", "flower-bloom",
                "wave-ribbon", "diary-pages");
        builtIns.all(SceneKind.THEME).values().forEach(p -> {
            ThemeDefinition t = (ThemeDefinition) p.definition();
            assertThat(t.palette().light()).as(p.id()).isNotNull();
            assertThat(t.palette().dark()).as(p.id()).isNotNull();
            assertThat(t.background().value().light()).as(p.id()).isNotNull();
            assertThat(t.background().value().dark()).as(p.id()).isNotNull();
            assertThat(t.background().type()).as(p.id() + ": no built-in needs a photo").isNotEqualTo(
                    BackgroundType.IMAGE);
        });
        builtIns.all(SceneKind.LAYOUT).forEach((id, p) ->
                assertThat(SceneDefinitions.wire(((LayoutDefinition) p.definition()).layout())).isEqualTo(id));
    }

    @Test
    void onlyTheSixOriginalLayoutsHaveALegacyTwin() {
        Map<LayoutKind, WorldLayout> twins = new EnumMap<>(LayoutKind.class);
        for (LayoutKind kind : LayoutKind.values()) {
            if (kind.legacyTwin() != null) {
                twins.put(kind, kind.legacyTwin());
            }
        }
        assertThat(twins).containsExactlyInAnyOrderEntriesOf(Map.of(
                LayoutKind.POLAROID_SCATTER, WorldLayout.POLAROID_TABLE, LayoutKind.FILM_STRIP, WorldLayout.FILM_STRIP,
                LayoutKind.GALLERY_WALL, WorldLayout.MEMORY_WALL, LayoutKind.ENVELOPES, WorldLayout.ENVELOPE,
                LayoutKind.CONSTELLATION, WorldLayout.CONSTELLATION, LayoutKind.POSTCARDS, WorldLayout.POSTCARDS));
        assertThat(List.of(LayoutKind.PHOTO_BOOTH, LayoutKind.CLOTHESLINE, LayoutKind.CALENDAR,
                LayoutKind.FILMSTRIP_REEL)).allSatisfy(kind -> assertThat(kind.legacyTwin()).isNull());
    }

    @Test
    void everyVocabularyConstantSerialisesAsItsWireName() throws Exception {
        for (Class<?> type : SceneDefinitions.class.getDeclaredClasses()) {
            if (!type.isEnum()) {
                continue;
            }
            for (Object constant : type.getEnumConstants()) {
                Enum<?> value = (Enum<?>) constant;
                assertThat(MAPPER.writeValueAsString(value)).isEqualTo("\"" + SceneDefinitions.wire(value) + "\"");
                assertThat(SceneDefinitions.fromWire(value.getDeclaringClass(), SceneDefinitions.wire(value)))
                        .isSameAs(value);
            }
        }
        assertThat(SceneDefinitions.wire(SceneDefinitions.OverlayFx.LIGHT_LEAK)).isEqualTo("lightLeak");
        assertThat(SceneDefinitions.wire(SceneDefinitions.CursorId.TRAIL_HEARTS)).isEqualTo("trail-hearts");
    }

    // --- D7: both looks are required -----------------------------------------------------------------

    @Test
    void aThemeWithoutItsDarkLookIsRejected() throws Exception {
        ObjectNode noDarkPalette = theme();
        ((ObjectNode) noDarkPalette.get("palette")).remove("dark");
        assertThat(themeFields(noDarkPalette)).containsExactly("definition.palette.dark");

        ObjectNode noLightBackground = theme();
        ((ObjectNode) noLightBackground.at("/background/value")).remove("light");
        assertThat(themeFields(noLightBackground)).containsExactly("definition.background.value.light");

        ObjectNode halfAmbientColour = theme();
        ((ObjectNode) halfAmbientColour.at("/ambient/color")).remove("dark");
        assertThat(themeFields(halfAmbientColour)).containsExactly("definition.ambient.color.dark");

        ObjectNode noAmbientColour = theme();
        ((ObjectNode) noAmbientColour.get("ambient")).remove("color");
        assertThat(themeFields(noAmbientColour)).as("the ambient colour is optional, as a pair").isEmpty();
    }

    @Test
    void thePaletteHasExactlyTheSpecKeys() throws Exception {
        ObjectNode missing = theme();
        ((ObjectNode) missing.at("/palette/light")).remove("glow");
        assertThat(themeFields(missing)).containsExactly("definition.palette.light.glow");

        ObjectNode extra = theme();
        ((ObjectNode) extra.at("/palette/dark")).put("muted", "#999999");
        assertThat(themeFields(extra)).containsExactly("definition.palette.dark.muted");
    }

    // --- structured values, never CSS ----------------------------------------------------------------

    @ParameterizedTest
    @ValueSource(strings = {"#fff", "#A1b2C3", "#a1b2c3d4", "rgb(1, 2, 3)", "rgb(255,255,255)", "rgba(0, 0, 0, 0.5)",
            "rgba(10,20,30,1)"})
    void hexAndRgbColoursPass(String colour) throws Exception {
        ObjectNode t = theme();
        ((ObjectNode) t.at("/palette/light")).put("accent", colour);
        assertThat(themeErrors(t)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"red", "#12345", "#ggg", "rgb(256, 0, 0)", "rgb(1,2)", "hsl(0, 50%, 50%)",
            "var(--accent)", "url(https://x.test/a.png)", "#fff;background:url(x)", "rgba(0,0,0,2)",
            "expression(alert(1))", ""})
    void anythingElseIsNotAColour(String colour) throws Exception {
        ObjectNode t = theme();
        ((ObjectNode) t.at("/palette/dark")).put("text", colour);
        assertThat(themeErrors(t)).singleElement().satisfies(e -> {
            assertThat(e.get("field")).isEqualTo("definition.palette.dark.text");
            assertThat(e.get("message")).contains("hex colour");
        });
    }

    @Test
    void unknownFieldsAreErrorsNotSilentlyDropped() throws Exception {
        ObjectNode t = theme();
        t.put("css", "body { color: red }");
        assertThat(themeErrors(t)).singleElement().satisfies(e -> {
            assertThat(e.get("field")).isEqualTo("definition.css");
            assertThat(e.get("message")).isEqualTo("is not a known field");
        });
        ObjectNode topParams = theme();
        topParams.putObject("params").put("x", 1);
        assertThat(themeFields(topParams)).as("theme params live in ambient.params").containsExactly(
                "definition.params");
    }

    @Test
    void videoBackgroundsAreRefused() throws Exception {
        ObjectNode video = theme();
        ((ObjectNode) video.get("background")).put("type", "video");
        assertThat(themeFields(video)).containsExactly("definition.background.type");
    }

    @Test
    void eachBackgroundSideMustHaveTheShapeOfItsType() throws Exception {
        ObjectNode solid = theme();
        ObjectNode bg = (ObjectNode) solid.get("background");
        bg.remove("animateGradient");
        bg.put("type", "solid");
        assertThat(themeFields(solid)).containsExactly("definition.background.value.light",
                "definition.background.value.dark");
        ((ObjectNode) bg.get("value")).put("light", "#000000").put("dark", "url(x)");
        assertThat(themeFields(solid)).containsExactly("definition.background.value.dark");

        ObjectNode image = theme();
        ObjectNode imageBg = (ObjectNode) image.get("background");
        imageBg.remove("animateGradient");
        imageBg.put("type", "image");
        ((ObjectNode) imageBg.get("value")).put("light", "01K6G2V8Q3N7X4B2C9D5E1WA01")
                .put("dark", "https://x.test/a.jpg");
        assertThat(themeFields(image)).containsExactly("definition.background.value.dark");

        ObjectNode notAGradient = theme();
        ((ObjectNode) notAGradient.at("/background/value")).put("light", "#ffffff");
        assertThat(themeFields(notAGradient)).containsExactly("definition.background.value.light");
    }

    @Test
    void aLiveBackgroundIsOneOfTheWallpaperIdsPerModeAndNeverAnimates() throws Exception {
        ObjectNode live = theme();
        ObjectNode bg = (ObjectNode) live.get("background");
        bg.remove("animateGradient");
        bg.put("type", "live");
        ((ObjectNode) bg.get("value")).put("light", "rose-garden").put("dark", "lantern-festival");
        assertThat(themeFields(live)).isEmpty();
        ThemeDefinition parsed = (ThemeDefinition) json.parse(live, ThemeDefinition.class, "definition").value();
        assertThat(parsed.background().type()).isEqualTo(BackgroundType.LIVE);

        ((ObjectNode) bg.get("value")).put("light", "tulip-field").put("dark", "https://x.test/a.png");
        assertThat(themeFields(live)).containsExactly("definition.background.value.light",
                "definition.background.value.dark");
        ((ObjectNode) bg.get("value")).put("light", "rose-garden").put("dark", "#ffffff");
        assertThat(themeFields(live)).containsExactly("definition.background.value.dark");

        ((ObjectNode) bg.get("value")).put("dark", "rose-garden");
        bg.put("animateGradient", true);
        assertThat(themeFields(live)).containsExactly("definition.background.animationForGradient");
    }

    @Test
    void gradientSidesAreParsedAsStrictlyAsTheRest() throws Exception {
        ObjectNode oneStop = theme();
        ArrayNode stops = (ArrayNode) oneStop.at("/background/value/light/stops");
        while (stops.size() > 1) {
            stops.remove(0);
        }
        assertThat(themeFields(oneStop)).containsExactly("definition.background.value.light.stops");

        ObjectNode badStop = theme();
        ((ObjectNode) badStop.at("/background/value/dark/stops/1")).put("at", 101);
        assertThat(themeFields(badStop)).containsExactly("definition.background.value.dark.stops[1].at");

        ObjectNode badKind = theme();
        ((ObjectNode) badKind.at("/background/value/light")).put("kind", "repeating-linear");
        assertThat(themeFields(badKind)).containsExactly("definition.background.value.light.kind");

        ObjectNode extra = theme();
        ((ObjectNode) extra.at("/background/value/light")).put("css", "x");
        assertThat(themeErrors(extra)).singleElement().satisfies(e -> {
            assertThat(e.get("field")).isEqualTo("definition.background.value.light.css");
            assertThat(e.get("message")).isEqualTo("is not a known field");
        });
    }

    @Test
    void onlyAGradientAnimates() throws Exception {
        ObjectNode t = definition("themes", "minimal-blush");
        ((ObjectNode) t.get("background")).put("animateGradient", true);
        assertThat(themeFields(t)).containsExactly("definition.background.animationForGradient");
    }

    @Test
    void layersEffectsCursorsFontsTransitionsAndMotionAreClosedLists() throws Exception {
        String[][] cases = {{"/typography", "accentFont", "Comic Sans"}, {"", "cursor", "url(evil.cur)"},
                {"/ambient", "layer", "confetti-cannon"}, {"", "defaultTransition", "explode"},
                {"", "motion", "wild"}};
        for (String[] c : cases) {
            ObjectNode t = theme();
            ((ObjectNode) (c[0].isEmpty() ? t : t.at(c[0]))).put(c[1], c[2]);
            String field = "definition" + c[0].replace('/', '.') + "." + c[1];
            assertThat(themeFields(t)).as(field).containsExactly(field);
        }
        ObjectNode overlay = theme();
        ((ObjectNode) overlay.at("/overlays/0")).put("fx", "blur-everything");
        assertThat(themeFields(overlay)).containsExactly("definition.overlays[0].fx");
    }

    @Test
    void optionalPartsMayBeLeftOut() throws Exception {
        ObjectNode t = theme();
        t.remove(List.of("typography", "cursor", "audio", "defaultTransitionMs"));
        assertThat(themeErrors(t)).isEmpty();
    }

    @Test
    void overlaysAreBoundedAndDistinct() throws Exception {
        ObjectNode twice = theme();
        ((ArrayNode) twice.get("overlays")).add(twice.at("/overlays/0").deepCopy());
        assertThat(themeFields(twice)).containsExactly("definition.overlaysDistinct");

        ObjectNode tooMany = theme();
        ArrayNode list = (ArrayNode) tooMany.get("overlays");
        list.removeAll();
        for (String fx : List.of("grain", "lightLeak", "vignette", "bokeh", "scanlines", "blur", "bloom")) {
            list.addObject().put("fx", fx).put("intensity", 0.1);
        }
        assertThat(themeFields(tooMany)).containsExactly("definition.overlays");
    }

    @Test
    void numbersAreNeverCoercedFromStringsAndIntegersStayIntegers() throws Exception {
        ObjectNode stringDensity = theme();
        ((ObjectNode) stringDensity.get("ambient")).put("density", "0.5");
        assertThat(themeFields(stringDensity)).containsExactly("definition.ambient.density");

        ObjectNode fractionalMs = theme();
        fractionalMs.put("defaultTransitionMs", 1200.5);
        assertThat(themeFields(fractionalMs)).containsExactly("definition.defaultTransitionMs");

        ObjectNode tooSlow = theme();
        tooSlow.put("defaultTransitionMs", 60000);
        assertThat(themeFields(tooSlow)).containsExactly("definition.defaultTransitionMs");

        ObjectNode heavy = theme();
        ((ObjectNode) heavy.get("typography")).put("headingWeight", 1000);
        assertThat(themeFields(heavy)).containsExactly("definition.typography.headingWeight");

        ObjectNode enumAsNumber = theme();
        enumAsNumber.put("motion", 1);
        assertThat(themeFields(enumAsNumber)).containsExactly("definition.motion");

        ObjectNode intAsBoolean = theme();
        intAsBoolean.putObject("audio").put("src", "/assets/music/our-song.mp3").put("volume", 0.5).put("loop", 1);
        assertThat(themeFields(intAsBoolean)).containsExactly("definition.audio.loop");

        ObjectNode numberAsText = theme();
        ((ObjectNode) numberAsText.at("/palette/light")).put("bg", 123);
        assertThat(themeFields(numberAsText)).containsExactly("definition.palette.light.bg");
    }

    @Test
    void audioIsOnlyABundledSongNeverAnExternalUrl() throws Exception {
        ObjectNode bundled = theme();
        bundled.putObject("audio").put("src", "/assets/music/our-song.mp3").put("volume", 0.6).put("loop", true);
        assertThat(themeErrors(bundled)).isEmpty();

        // no third-party requests (privacy rule): an https URL is refused for theme audio, unlike chapter music
        for (String bad : List.of("https://x.test/a.mp3", "https://cdn.example.com/song.ogg", "//x.test/a.mp3",
                "http://x.test/a.mp3", "javascript:alert(1)", "/assets/music/../secret.mp3", "/api/media/x/full",
                "/assets/music/a.mp3?x=1", "https://user@x.test/a.mp3", "data:audio/mp3;base64,AA==")) {
            ObjectNode t = theme();
            t.putObject("audio").put("src", bad).put("volume", 0.6).put("loop", true);
            assertThat(themeFields(t)).as(bad).containsExactly("definition.audio.src");
        }
    }

    // --- params --------------------------------------------------------------------------------------

    @Test
    void ambientParamsTakeNumbersBooleansAndShortPlainText() throws Exception {
        ObjectNode t = theme();
        ((ObjectNode) t.get("ambient")).putObject("params").put("wind", -0.25).put("on", false)
                .put("label", "by-month, 2:1 #3");
        assertThat(themeErrors(t)).isEmpty();
    }

    @Test
    void ambientParamsRefuseNestingNullsCssLikeTextHugeNumbersBadKeysAndTooManyEntries() throws Exception {
        List<Consumer<ObjectNode>> bad = List.of(
                p -> p.putObject("nested").put("x", 1),
                p -> p.putArray("list").add(1),
                p -> p.putNull("nothing"),
                p -> p.put("style", "red; background: url(x)"),
                p -> p.put("quote", "a\"b"),
                p -> p.put("long", "x".repeat(SceneDefinitions.PARAM_STRING_MAX + 1)),
                p -> p.put("big", 1e7),
                p -> p.put("Bad-Key", 1),
                p -> {
                    for (int i = 0; i <= SceneDefinitions.PARAMS_MAX; i++) {
                        p.put("k" + i, i);
                    }
                });
        for (Consumer<ObjectNode> mutate : bad) {
            ObjectNode t = theme();
            mutate.accept(((ObjectNode) t.get("ambient")).putObject("params"));
            assertThat(themeFields(t)).containsExactly("definition.ambient.params");
        }
    }

    // --- layouts -------------------------------------------------------------------------------------

    @Test
    void layoutsNameAPresetAnOptionalMobileFallbackAndParams() throws Exception {
        assertThat(layoutFields(definition("layouts", "coverflow"))).isEmpty();
        assertThat(layoutFields(MAPPER.readTree("{\"layout\":\"masonry\"}"))).isEmpty();
        assertThat(layoutFields(MAPPER.readTree("{\"layout\":\"three-d-globe\"}"))).containsExactly(
                "definition.layout");
        assertThat(layoutFields(MAPPER.readTree("{\"kind\":\"masonry\"}"))).containsExactly("definition.kind");
        assertThat(layoutFields(MAPPER.readTree("{\"params\":{}}"))).containsExactly("definition.layout");
    }

    @Test
    void theOwnersTypedLayoutParamsAreChecked() throws Exception {
        String ok = """
                {"layout":"masonry","params":{"columns":3,"gap":16.5,"aspectRatio":"4/5","cardRadius":12,
                 "shadow":"glow","captionPosition":"side","captionStyle":"typewriter","autoplay":true,
                 "intervalMs":5000,"entranceAnimation":"stagger","hoverEffect":"tilt","anyOther":"fine"}}""";
        assertThat(layoutFields(MAPPER.readTree(ok))).isEmpty();
        for (String params : List.of("{\"columns\":0}", "{\"columns\":2.5}", "{\"columns\":\"3\"}",
                "{\"gap\":-1}", "{\"aspectRatio\":\"4:5\"}", "{\"aspectRatio\":\"0/5\"}", "{\"cardRadius\":101}",
                "{\"shadow\":\"hard\"}", "{\"captionPosition\":\"top\"}", "{\"captionStyle\":\"bounce\"}",
                "{\"autoplay\":\"yes\"}", "{\"intervalMs\":100}", "{\"entranceAnimation\":\"spin\"}",
                "{\"hoverEffect\":\"glow\"}", "{\"other\":{\"nested\":1}}", "{\"columns\":null}",
                "{\"shadow\":null}")) {
            assertThat(layoutFields(MAPPER.readTree("{\"layout\":\"masonry\",\"params\":" + params + "}")))
                    .as(params).containsExactly("definition.params");
        }
    }

    @Test
    void nonObjectsAndNullAreRejectedWithThePath() throws Exception {
        assertThat(json.parse(MAPPER.readTree("[]"), ThemeDefinition.class, "definition").errors())
                .singleElement().satisfies(e -> assertThat(e.get("message")).isEqualTo("must be an object"));
        assertThat(json.parse(null, ThemeDefinition.class, "definition").errors())
                .singleElement().satisfies(e -> assertThat(e.get("field")).isEqualTo("definition"));
    }

    @Test
    void validatedDefinitionsRoundTripThroughTheStoredText() throws Exception {
        Object parsed = json.parse(theme(), ThemeDefinition.class, "definition").value();
        String stored = json.write(parsed);
        assertThat(json.read(SceneKind.THEME, stored)).isEqualTo(parsed);
        assertThat(MAPPER.readTree(stored)).isEqualTo(theme());
        assertThat(stored).doesNotContain("overlaysDistinct").doesNotContain("animationForGradient")
                .doesNotContain("null");
    }
}
