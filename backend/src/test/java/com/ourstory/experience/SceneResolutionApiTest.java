package com.ourstory.experience;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * The viewer API carries each chapter's RESOLVED theme and layout (null when unset): open chapters both, locked ones
 * only the look of the theme (no name, song or photo: it styles the lock screen), and nothing about storage.
 */
class SceneResolutionApiTest extends ExperienceTestBase {

    @AfterEach
    void clearScenes() {
        jdbc.sql("UPDATE world SET theme_id = NULL, layout_id = NULL, transition_in = NULL, transition_ms = NULL, "
                + "transition_easing = NULL").update();
        jdbc.sql("DELETE FROM scene_theme WHERE built_in = FALSE").update();
    }

    private void customTheme(String id, String name, String definition) {
        jdbc.sql("INSERT INTO scene_theme (id, name, built_in, definition, created_at, updated_at) "
                + "VALUES (:id, :name, FALSE, :d, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
                .param("id", id).param("name", name).param("d", definition).update();
    }

    /** golden-hour's look with a spoiler name, a song and a photo background. */
    private void spoilerTheme() throws Exception {
        ObjectNode d;
        try (var in = getClass().getResourceAsStream("/scenes/themes/golden-hour.json")) {
            d = (ObjectNode) json.readTree(in).get("definition");
        }
        d.putObject("audio").put("src", "/assets/music/our-song.mp3").put("volume", 0.6).put("loop", true);
        ObjectNode background = d.putObject("background").put("type", "image");
        background.putObject("value").put("light", "01K6G2V8Q3N7X4B2C9D5E1WA01")
                .put("dark", "01K6G2V8Q3N7X4B2C9D5E1WA01");
        ((ObjectNode) d.get("ambient")).putObject("params").put("label", "she said yes").put("wind", 0.2);
        customTheme("the-ring", "The proposal at the lake", json.writeValueAsString(d));
    }

    private void setScene(String worldId, String themeId, String layoutId) {
        jdbc.sql("UPDATE world SET theme_id = :t, layout_id = :l WHERE id = :id").param("t", themeId)
                .param("l", layoutId).param("id", worldId).update();
    }

    private JsonNode card(JsonNode experience, String slug) {
        for (JsonNode w : experience.get("worlds")) {
            if (w.get("slug").asText().equals(slug)) {
                return w;
            }
        }
        throw new AssertionError("no card " + slug);
    }

    @Test
    void experienceCardsCarryTheResolvedThemeAndLayout() throws Exception {
        setScene(ONE, "twilight-blend", "masonry");
        setScene(FOREVER, "winter-snowfall", "orbit");
        RequestPostProcessor viewer = viewer();
        JsonNode root = body(mvc.perform(get("/api/experience").with(viewer)).andExpect(status().isOk()).andReturn());

        JsonNode open = card(root, "where-it-all-began");
        assertThat(fields(open.get("sceneTheme"))).isEqualTo(set("id", "name", "definition"));
        assertThat(open.at("/sceneTheme/id").asText()).isEqualTo("twilight-blend");
        assertThat(open.at("/sceneTheme/name").asText()).isEqualTo("Twilight Blend");
        assertThat(open.at("/sceneTheme/definition/palette/light/bg").asText()).isEqualTo("#eef0f8");
        assertThat(open.at("/sceneTheme/definition/palette/dark/bg").asText()).isEqualTo("#121834");
        assertThat(open.at("/sceneLayout/definition/layout").asText()).isEqualTo("masonry");

        JsonNode locked = card(root, "our-forever");
        assertThat(locked.get("locked").asBoolean()).isTrue();
        assertThat(locked.at("/sceneTheme/definition/ambient/layer").asText()).isEqualTo("snow");
        assertThat(locked.has("sceneLayout")).as("a locked teaser never carries the layout").isFalse();

        JsonNode unset = card(root, "our-firsts");
        assertThat(unset.get("sceneTheme").isNull()).isTrue();
        assertThat(unset.get("sceneLayout").isNull()).isTrue();
    }

    @Test
    void worldDetailCarriesTheResolvedThemeAndLayout() throws Exception {
        setScene(ONE, "vintage-film", "film-strip");
        setScene(FOREVER, "nebula-dream", "orbit");
        RequestPostProcessor viewer = viewer();

        JsonNode open = body(mvc.perform(get("/api/worlds/where-it-all-began").with(viewer))
                .andExpect(status().isOk()).andReturn());
        assertThat(open.at("/sceneTheme/definition/overlays/0/fx").asText()).isEqualTo("grain");
        assertThat(open.at("/sceneLayout/id").asText()).isEqualTo("film-strip");

        JsonNode locked = body(mvc.perform(get("/api/worlds/our-forever").with(viewer))
                .andExpect(status().isOk()).andReturn());
        assertThat(locked.get("locked").asBoolean()).isTrue();
        assertThat(locked.at("/sceneTheme/definition/ambient/layer").asText()).isEqualTo("nebula");
        assertThat(locked.has("sceneLayout")).isFalse();

        JsonNode unset = body(mvc.perform(get("/api/worlds/our-firsts").with(viewer))
                .andExpect(status().isOk()).andReturn());
        assertThat(unset.get("sceneTheme").isNull()).isTrue();
        assertThat(unset.get("sceneLayout").isNull()).isTrue();
    }

    @Test
    void worldDetailCarriesTheChaptersOwnTransitionUnresolvedAndNullWhenUnset() throws Exception {
        jdbc.sql("UPDATE world SET transition_in = 'shutter', transition_ms = 1800, transition_easing = 'back-out' "
                + "WHERE id = :id").param("id", ONE).update();
        jdbc.sql("UPDATE world SET transition_in = 'film-burn' WHERE id = :id").param("id", FOREVER).update();
        RequestPostProcessor viewer = viewer();

        JsonNode open = body(mvc.perform(get("/api/worlds/where-it-all-began").with(viewer))
                .andExpect(status().isOk()).andReturn());
        assertThat(open.get("transitionIn").asText()).isEqualTo("shutter");
        assertThat(open.get("transitionMs").asInt()).isEqualTo(1800);
        assertThat(open.get("transitionEasing").asText()).isEqualTo("back-out");

        // the teaser opens with its chapter's transition too: a look, like its theme, never content
        JsonNode locked = body(mvc.perform(get("/api/worlds/our-forever").with(viewer))
                .andExpect(status().isOk()).andReturn());
        assertThat(locked.get("locked").asBoolean()).isTrue();
        assertThat(locked.get("transitionIn").asText()).isEqualTo("film-burn");
        assertThat(locked.get("transitionMs").isNull()).isTrue();

        // unset stays null: the client falls back to the theme's default, then the crossfade
        JsonNode unset = body(mvc.perform(get("/api/worlds/our-firsts").with(viewer))
                .andExpect(status().isOk()).andReturn());
        assertThat(unset.get("transitionIn").isNull()).isTrue();
        assertThat(unset.get("transitionMs").isNull()).isTrue();
        assertThat(unset.get("transitionEasing").isNull()).isTrue();
    }

    @Test
    void aLockedChapterShowsTheLookOfItsThemeButNoNameSongOrPhoto() throws Exception {
        spoilerTheme();
        setScene(FOREVER, "the-ring", null);
        setScene(ONE, "the-ring", null);
        RequestPostProcessor viewer = viewer();
        JsonNode root = body(mvc.perform(get("/api/experience").with(viewer)).andExpect(status().isOk()).andReturn());
        JsonNode detail = body(mvc.perform(get("/api/worlds/our-forever").with(viewer))
                .andExpect(status().isOk()).andReturn());

        for (JsonNode locked : List.of(card(root, "our-forever").get("sceneTheme"), detail.get("sceneTheme"))) {
            assertThat(fields(locked)).isEqualTo(set("definition"));
            JsonNode d = locked.get("definition");
            assertThat(d.has("audio")).isFalse();
            assertThat(d.at("/background/type").asText()).isEqualTo("solid");
            assertThat(d.at("/background/value/light").asText()).isEqualTo(d.at("/palette/light/bg").asText());
            assertThat(d.at("/background/value/dark").asText()).isEqualTo(d.at("/palette/dark/bg").asText());
            assertThat(d.at("/ambient/params/wind").asDouble()).isEqualTo(0.2);
            assertThat(d.at("/ambient/params").has("label")).isFalse();
            assertThat(d.at("/palette/dark/accent").isTextual()).isTrue();
            assertThat(locked.toString()).doesNotContain("proposal").doesNotContain("the-ring")
                    .doesNotContain("our-song").doesNotContain("01K6G2V8Q3N7X4B2C9D5E1WA01")
                    .doesNotContain("she said yes");
        }

        JsonNode open = card(root, "where-it-all-began").get("sceneTheme");
        assertThat(open.get("name").asText()).isEqualTo("The proposal at the lake");
        assertThat(open.at("/definition/audio/src").asText()).isEqualTo("/assets/music/our-song.mp3");
    }

    @Test
    void aStoredThemeThatNoLongerParsesIsLeftOutInsteadOfFailingTheExperience() throws Exception {
        customTheme("broken-theme", "Broken", "{\"palette\":1}");
        setScene(ONE, "broken-theme", null);
        RequestPostProcessor viewer = viewer();
        JsonNode root = body(mvc.perform(get("/api/experience").with(viewer)).andExpect(status().isOk()).andReturn());
        assertThat(card(root, "where-it-all-began").get("sceneTheme").isNull()).isTrue();
        JsonNode detail = body(mvc.perform(get("/api/worlds/where-it-all-began").with(viewer))
                .andExpect(status().isOk()).andReturn());
        assertThat(detail.get("sceneTheme").isNull()).isTrue();
    }

    @Test
    void theAdminPreviewOfALockedChapterGetsTheLayoutToo() throws Exception {
        setScene(FOREVER, "nebula-dream", "orbit");
        JsonNode detail = body(mvc.perform(get("/api/worlds/our-forever").with(admin()))
                .andExpect(status().isOk()).andReturn());
        assertThat(detail.get("adminPreview").asBoolean()).isTrue();
        assertThat(detail.at("/sceneLayout/definition/layout").asText()).isEqualTo("orbit");
    }
}
