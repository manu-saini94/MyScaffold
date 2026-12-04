package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * src/test/resources/scene-vocabulary.json lists every closed list of the scene schema. This test pins it to the Java
 * enums; frontend/src/features/scenes/vocabulary.test.ts pins the same file to the zod enums, so the two sides cannot
 * drift apart without one of them failing.
 */
class SceneVocabularyParityTest {

    private static final Map<String, Class<? extends Enum<?>>> ENUMS = Map.ofEntries(
            Map.entry("ambientLayers", SceneDefinitions.AmbientId.class),
            Map.entry("overlayFx", SceneDefinitions.OverlayFx.class),
            Map.entry("cursors", SceneDefinitions.CursorId.class),
            Map.entry("fonts", SceneDefinitions.FontId.class),
            Map.entry("transitions", SceneDefinitions.TransitionId.class),
            Map.entry("easings", SceneDefinitions.EasingId.class),
            Map.entry("motionLevels", SceneDefinitions.MotionLevel.class),
            Map.entry("backgroundTypes", SceneDefinitions.BackgroundType.class),
            Map.entry("gradientKinds", SceneDefinitions.GradientKind.class),
            Map.entry("layouts", SceneDefinitions.LayoutKind.class),
            Map.entry("wallpapers", SceneDefinitions.WallpaperId.class));

    private static JsonNode vocabulary() throws Exception {
        try (InputStream in = SceneVocabularyParityTest.class.getResourceAsStream("/scene-vocabulary.json")) {
            return new ObjectMapper().readTree(in);
        }
    }

    private static List<String> strings(JsonNode array) {
        List<String> out = new ArrayList<>();
        array.forEach(n -> out.add(n.asText()));
        return out;
    }

    @Test
    void everyEnumMatchesTheSharedVocabularyInOrder() throws Exception {
        JsonNode vocabulary = vocabulary();
        ENUMS.forEach((key, type) -> assertThat(strings(vocabulary.get(key))).as(key).containsExactlyElementsOf(
                Arrays.stream(type.getEnumConstants()).map(SceneDefinitions::wire).toList()));
    }

    @Test
    void theTypedLayoutParamChoicesMatchToo() throws Exception {
        JsonNode choices = vocabulary().get("layoutParamChoices");
        List<String> keys = new ArrayList<>();
        choices.fieldNames().forEachRemaining(keys::add);
        assertThat(keys).containsExactlyInAnyOrderElementsOf(SceneDefinitions.LAYOUT_PARAM_CHOICES.keySet());
        SceneDefinitions.LAYOUT_PARAM_CHOICES.forEach((key, values) ->
                assertThat(strings(choices.get(key))).as(key).containsExactlyElementsOf(values));
    }

    /** The server's copy of each wallpaper's wash (its background tones) is the frontend catalogue's, per mode. */
    @Test
    void theWallpaperTonesMatch() throws Exception {
        JsonNode tones = vocabulary().get("wallpaperTones");
        List<String> ids = new ArrayList<>();
        tones.fieldNames().forEachRemaining(ids::add);
        assertThat(ids).containsExactlyElementsOf(
                Arrays.stream(SceneDefinitions.WallpaperId.values()).map(SceneDefinitions::wire).toList());
        for (SceneDefinitions.WallpaperId id : SceneDefinitions.WallpaperId.values()) {
            JsonNode entry = tones.get(SceneDefinitions.wire(id));
            assertThat(id.tones("light")).as(id + " light").containsExactlyElementsOf(strings(entry.get("light")));
            assertThat(id.tones("dark")).as(id + " dark").containsExactlyElementsOf(strings(entry.get("dark")));
        }
    }

    @Test
    void theFileHasNothingTheEnumsLack() throws Exception {
        List<String> keys = new ArrayList<>();
        vocabulary().fieldNames().forEachRemaining(keys::add);
        List<String> expected = new ArrayList<>(ENUMS.keySet());
        expected.add("layoutParamChoices");
        expected.add("wallpaperTones");
        assertThat(keys).containsExactlyInAnyOrderElementsOf(expected);
    }
}
