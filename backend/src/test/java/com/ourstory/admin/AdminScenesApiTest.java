package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** /api/admin/themes and /api/admin/layouts: list, get, duplicate, update, delete and reset (decision D4). */
class AdminScenesApiTest extends ScenesTestBase {

    @Autowired SceneRepository scenes;

    private JsonNode duplicate(String path, Object body) throws Exception {
        return body(send(post(path + "/duplicate"), body).andExpect(status().isCreated()).andReturn());
    }

    private void useTheme(String worldId, String themeId) {
        jdbc.sql("UPDATE world SET theme_id = :t WHERE id = :id").param("t", themeId).param("id", worldId).update();
    }

    @Test
    void listsTheBuiltInsFirstWithTheirDefinitionAndUsage() throws Exception {
        useTheme(FIRST_WORLD, "golden-hour");
        mvc.perform(get("/api/admin/themes").with(admin())).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(28)))
                .andExpect(jsonPath("$[0].builtIn").value(true))
                .andExpect(jsonPath("$[?(@.id == 'golden-hour')].usedBy[0]").value(FIRST_SLUG))
                .andExpect(jsonPath("$[?(@.id == 'twilight-blend')].definition.palette.dark.bg").value("#121834"));
        mvc.perform(get("/api/admin/layouts").with(admin())).andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(31)));
        mvc.perform(get("/api/admin/layouts/coverflow").with(admin())).andExpect(status().isOk())
                .andExpect(jsonPath("$.definition.layout").value("coverflow"))
                .andExpect(jsonPath("$.definition.mobileFallback").value("netflix-rows"))
                .andExpect(jsonPath("$.usedBy", hasSize(0)));
    }

    @Test
    void unknownIdsAre404AndMalformedIds400() throws Exception {
        mvc.perform(get("/api/admin/themes/no-such-theme").with(admin())).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:not-found"));
        mvc.perform(get("/api/admin/themes/Bad_Id").with(admin())).andExpect(status().isBadRequest());
        send(delete("/api/admin/layouts/" + "a".repeat(65)), null).andExpect(status().isBadRequest());
    }

    @Test
    void duplicateMakesAnEditableCopyThatRemembersItsBuiltIn() throws Exception {
        JsonNode copy = duplicate("/api/admin/themes/love-letter", null);
        assertThat(copy.get("id").asText()).isEqualTo("love-letter-copy");
        assertThat(copy.get("name").asText()).isEqualTo("Love Letter (copy)");
        assertThat(copy.get("builtIn").asBoolean()).isFalse();
        assertThat(copy.get("basedOn").asText()).isEqualTo("love-letter");

        assertThat(duplicate("/api/admin/themes/love-letter", null).get("id").asText()).isEqualTo("love-letter-copy-2");
        JsonNode named = duplicate("/api/admin/themes/love-letter-copy", Map.of("id", "our-letter", "name", "Ours"));
        assertThat(named.get("basedOn").asText()).as("a copy of a copy keeps the built-in").isEqualTo("love-letter");
        send(post("/api/admin/themes/love-letter/duplicate"), Map.of("id", "our-letter"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:scene-id-conflict"));
        send(post("/api/admin/themes/love-letter/duplicate"), Map.of("id", "Not Kebab"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("id"));
        send(post("/api/admin/layouts/masonry/duplicate"), null).andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/admin/layouts/masonry-copy"));
    }

    @Test
    void builtInsAreReadOnly() throws Exception {
        ObjectNode definition = builtInTheme("twilight-blend");
        send(put("/api/admin/themes/twilight-blend"), Map.of("name", "Mine", "definition", definition))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:built-in-read-only"));
        send(delete("/api/admin/themes/twilight-blend"), null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:built-in-read-only"));
        send(post("/api/admin/layouts/masonry/reset"), null).andExpect(status().isConflict());
    }

    @Test
    void aBuiltInInUseStillCannotBeDeleted() throws Exception {
        useTheme(FIRST_WORLD, "starlit-portal");
        send(delete("/api/admin/themes/starlit-portal"), null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:built-in-read-only"));
        assertThat(jdbc.sql("SELECT COUNT(*) FROM scene_theme WHERE id = 'starlit-portal'").query(Long.class)
                .single()).isEqualTo(1);
    }

    @Test
    void updateValidatesTheDefinitionStrictlyWithFullPaths() throws Exception {
        duplicate("/api/admin/themes/twilight-blend", null);
        ObjectNode definition = builtInTheme("twilight-blend");
        ((ObjectNode) definition.get("palette")).remove("dark");
        ((ObjectNode) definition.at("/palette/light")).put("accent", "url(x)");
        send(put("/api/admin/themes/twilight-blend-copy"), Map.of("name", "Mine", "definition", definition))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:validation-failed"))
                .andExpect(jsonPath("$.errors[*].field", hasItem("definition.palette.dark")))
                .andExpect(jsonPath("$.errors[*].field", hasItem("definition.palette.light.accent")))
                .andExpect(jsonPath("$.errors[*].message", not(hasItem("url(x)"))));
        send(put("/api/admin/themes/twilight-blend-copy"), Map.of("name", " ", "definition", definition))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("name"));
    }

    @Test
    void updateStoresTheNewLookAndResetPutsTheBuiltInBack() throws Exception {
        duplicate("/api/admin/themes/twilight-blend", null);
        ObjectNode definition = builtInTheme("twilight-blend");
        ((ObjectNode) definition.at("/palette/dark")).put("accent", "#00ff00");
        send(put("/api/admin/themes/twilight-blend-copy"), Map.of("name", "  Green  ", "definition", definition))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Green"))
                .andExpect(jsonPath("$.definition.palette.dark.accent").value("#00ff00"));

        send(post("/api/admin/themes/twilight-blend-copy/reset"), null).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Green"))
                .andExpect(jsonPath("$.definition.palette.dark.accent").value("#e8a598"));
    }

    @Test
    void aTypedLayoutParamSentAsNullIsRefused() throws Exception {
        duplicate("/api/admin/layouts/masonry", null);
        send(put("/api/admin/layouts/masonry-copy"), """
                {"name":"Mine","definition":{"layout":"masonry","params":{"columns":null}}}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("definition.params"));
    }

    @Test
    void theApiWritePathNeverTouchesABuiltInRow() {
        SceneRow builtIn = scenes.findById(SceneKind.THEME, "golden-hour").orElseThrow();
        assertThat(scenes.updateCustom(SceneKind.THEME, new SceneRow(builtIn.id(), "Hijacked", false, null,
                builtIn.definition(), builtIn.createdAt(), builtIn.updatedAt()))).isFalse();
        assertThat(scenes.findById(SceneKind.THEME, "golden-hour").orElseThrow().name()).isEqualTo("Golden Hour");
    }

    @Test
    void aCopyWithoutABuiltInHasNothingToResetTo() throws Exception {
        jdbc.sql("INSERT INTO scene_layout (id, name, built_in, based_on, definition, created_at, updated_at) "
                + "VALUES ('lonely', 'Lonely', FALSE, NULL, '{\"layout\":\"masonry\"}', CURRENT_TIMESTAMP, "
                + "CURRENT_TIMESTAMP)").update();
        send(post("/api/admin/layouts/lonely/reset"), null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:no-preset"));
    }

    @Test
    void aThemeBackgroundImageMustBeInTheLibrary() throws Exception {
        duplicate("/api/admin/themes/minimal-blush", null);
        ObjectNode definition = builtInTheme("minimal-blush");
        ObjectNode background = (ObjectNode) definition.get("background");
        background.put("type", "image");
        ((ObjectNode) background.get("value")).put("light", "01K6G2V8Q3N7X4B2C9D5E1WA01")
                .put("dark", "01K6G2V8Q3N7X4B2C9D5E1WA02");
        send(put("/api/admin/themes/minimal-blush-copy"), Map.of("name", "Photo", "definition", definition))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("definition.background.value.light"))
                .andExpect(jsonPath("$.errors[1].field").value("definition.background.value.dark"))
                .andExpect(jsonPath("$.errors[0].message").value("must be a photo in the library"));
    }

    @Test
    void aCustomSceneInUseCannotBeDeletedUntilTheChapterLetsGo() throws Exception {
        duplicate("/api/admin/themes/aurora-night", null);
        useTheme(FIRST_WORLD, "aurora-night-copy");
        send(delete("/api/admin/themes/aurora-night-copy"), null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:scene-in-use"))
                .andExpect(jsonPath("$.usedBy[0]").value(FIRST_SLUG));

        useTheme(FIRST_WORLD, null);
        send(delete("/api/admin/themes/aurora-night-copy"), null).andExpect(status().isNoContent());
        mvc.perform(get("/api/admin/themes/aurora-night-copy").with(admin())).andExpect(status().isNotFound());
        send(delete("/api/admin/themes/aurora-night-copy"), null).andExpect(status().isNotFound());
    }
}
