package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** /api/admin/config/export and /import: custom scenes plus chapter settings, dry run, all-or-nothing validation. */
class ConfigTransferTest extends ScenesTestBase {

    private long count(String sql) {
        return jdbc.sql(sql).query(Long.class).single();
    }

    /** A custom theme (copy of golden-hour, renamed), a custom layout, and the first chapter using both. */
    private void someWork() throws Exception {
        send(post("/api/admin/themes/golden-hour/duplicate"), Map.of("id", "our-sunset", "name", "Our sunset"))
                .andExpect(status().isCreated());
        send(post("/api/admin/layouts/bento/duplicate"), Map.of("id", "our-bento")).andExpect(status().isCreated());
        jdbc.sql("UPDATE world SET theme_id = 'our-sunset', layout_id = 'our-bento', transition_in = 'shutter', "
                + "transition_ms = 900, transition_easing = 'back-out', wallpaper = 'lotus-pond' WHERE id = :id")
                .param("id", FIRST_WORLD)
                .update();
    }

    private JsonNode export() throws Exception {
        return body(mvc.perform(get("/api/admin/config/export").with(admin())).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"ourstory-config.json\""))
                .andReturn());
    }

    @Test
    void exportHoldsOnlyCustomScenesAndEveryChaptersSettings() throws Exception {
        someWork();
        JsonNode file = export();
        assertThat(file.get("format").asText()).isEqualTo("ourstory-config");
        assertThat(file.get("version").asInt()).isEqualTo(1);
        assertThat(file.get("themes")).hasSize(1);
        assertThat(file.at("/themes/0/id").asText()).isEqualTo("our-sunset");
        assertThat(file.at("/themes/0/basedOn").asText()).isEqualTo("golden-hour");
        assertThat(file.at("/themes/0/definition/palette/dark/bg").asText()).isEqualTo("#22150b");
        assertThat(file.get("layouts")).hasSize(1);
        assertThat(file.get("chapters")).hasSize(6);
        assertThat(file.at("/chapters/0/slug").asText()).isEqualTo(FIRST_SLUG);
        assertThat(file.at("/chapters/0/transitionEasing").asText()).isEqualTo("back-out");
        assertThat(file.at("/chapters/1/themeId").isNull()).isTrue();
        assertThat(file.at("/chapters/0/wallpaper").asText()).isEqualTo("lotus-pond");
        assertThat(file.at("/chapters/1/wallpaper").isNull()).isTrue();
        assertThat(file.toString()).doesNotContain("\"type\":\"image\"").doesNotContain("\"builtIn\"");
    }

    @Test
    void aDryRunReportsWithoutWritingAndTheRealImportRestoresEverything() throws Exception {
        someWork();
        JsonNode file = export();
        cleanScenes(); // back to a fresh install: built-ins only, no chapter settings

        send(post("/api/admin/config/import?dryRun=true"), file).andExpect(status().isOk())
                .andExpect(jsonPath("$.dryRun").value(true))
                .andExpect(jsonPath("$.themesCreated[0]").value("our-sunset"))
                .andExpect(jsonPath("$.layoutsCreated[0]").value("our-bento"))
                .andExpect(jsonPath("$.chaptersUpdated.length()").value(6));
        assertThat(count("SELECT COUNT(*) FROM scene_theme WHERE built_in = FALSE")).isZero();
        assertThat(count("SELECT COUNT(*) FROM world WHERE theme_id IS NOT NULL")).isZero();
        assertThat(count("SELECT COUNT(*) FROM world WHERE wallpaper IS NOT NULL")).isZero();

        send(post("/api/admin/config/import"), file).andExpect(status().isOk())
                .andExpect(jsonPath("$.dryRun").value(false));
        assertThat(export().get("themes")).isEqualTo(file.get("themes"));
        assertThat(export().get("chapters")).isEqualTo(file.get("chapters"));

        send(post("/api/admin/config/import"), file).andExpect(status().isOk())
                .andExpect(jsonPath("$.themesCreated.length()").value(0))
                .andExpect(jsonPath("$.themesUpdated[0]").value("our-sunset"));
    }

    private String layoutOf(String id) {
        return jdbc.sql("SELECT layout FROM world WHERE id = :id").param("id", id).query(String.class).single();
    }

    @Test
    void anImportedChapterLayoutWithALegacyTwinSetsTheLegacyLayout() throws Exception {
        String original = layoutOf(FIRST_WORLD);
        try {
            send(post("/api/admin/layouts/film-strip/duplicate"), Map.of("id", "our-reel")).andExpect(status().isCreated());
            jdbc.sql("UPDATE world SET layout_id = 'our-reel' WHERE id = :id").param("id", FIRST_WORLD).update();
            JsonNode file = export();
            cleanScenes();
            jdbc.sql("UPDATE world SET layout = 'POLAROID_TABLE' WHERE id = :id").param("id", FIRST_WORLD).update();
            String second = file.at("/chapters/1/slug").asText();
            String secondBefore = jdbc.sql("SELECT layout FROM world WHERE slug = :slug").param("slug", second)
                    .query(String.class).single();

            send(post("/api/admin/config/import?dryRun=true"), file).andExpect(status().isOk());
            assertThat(layoutOf(FIRST_WORLD)).isEqualTo("POLAROID_TABLE"); // a dry run writes nothing

            send(post("/api/admin/config/import"), file).andExpect(status().isOk());
            assertThat(layoutOf(FIRST_WORLD)).isEqualTo("FILM_STRIP");
            assertThat(jdbc.sql("SELECT layout FROM world WHERE slug = :slug").param("slug", second).query(String.class)
                    .single()).isEqualTo(secondBefore); // no scene layout: the legacy column is left alone
        } finally {
            jdbc.sql("UPDATE world SET layout = :layout WHERE id = :id").param("layout", original).param("id", FIRST_WORLD)
                    .update();
        }
    }

    @Test
    void anInvalidFileReportsEveryProblemAndChangesNothing() throws Exception {
        ObjectNode file = (ObjectNode) export();
        ObjectNode goodTheme = json.createObjectNode().put("id", "fine-theme").put("name", "Fine");
        goodTheme.set("definition", builtInTheme("candlelight"));
        ObjectNode badColour = json.createObjectNode().put("id", "bad-colour").put("name", "Bad");
        ObjectNode definition = builtInTheme("candlelight");
        ((ObjectNode) definition.at("/palette/light")).put("bg", "javascript:alert(1)");
        badColour.set("definition", definition);
        ObjectNode builtInId = json.createObjectNode().put("id", "candlelight").put("name", "Mine");
        builtInId.set("definition", builtInTheme("candlelight"));
        ((ArrayNode) file.get("themes")).add(goodTheme).add(badColour).add(builtInId);
        ((ObjectNode) file.at("/chapters/0")).put("themeId", "fine-theme");
        ((ObjectNode) file.at("/chapters/1")).put("themeId", "nowhere");
        ((ObjectNode) file.at("/chapters/2")).put("slug", "not-a-chapter-here");

        send(post("/api/admin/config/import?dryRun=true"), file).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:validation-failed"))
                .andExpect(jsonPath("$.errors[*].field", containsInAnyOrder("themes[1].definition.palette.light.bg",
                        "themes[2].id", "chapters[1].themeId", "chapters[2].slug")));
        send(post("/api/admin/config/import"), file).andExpect(status().isBadRequest());
        assertThat(count("SELECT COUNT(*) FROM scene_theme WHERE built_in = FALSE")).isZero();
        assertThat(count("SELECT COUNT(*) FROM world WHERE theme_id IS NOT NULL")).isZero();
        assertThat(count("SELECT COUNT(*) FROM world WHERE wallpaper IS NOT NULL")).isZero();
    }

    @Test
    void theEnvelopeIsChecked() throws Exception {
        ObjectNode file = (ObjectNode) export();
        send(post("/api/admin/config/import"), file.deepCopy().put("format", "something-else"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("format"));
        send(post("/api/admin/config/import"), file.deepCopy().put("version", 2))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("version"));
        ObjectNode noChapters = file.deepCopy();
        noChapters.remove("chapters");
        send(post("/api/admin/config/import"), noChapters)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("chapters"));
        ObjectNode twice = file.deepCopy();
        ((ArrayNode) twice.get("chapters")).add(twice.at("/chapters/0").deepCopy());
        send(post("/api/admin/config/import"), twice).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("chapters[6].slug"));
        send(put("/api/admin/config/import"), file).andExpect(status().isMethodNotAllowed());
    }
}
