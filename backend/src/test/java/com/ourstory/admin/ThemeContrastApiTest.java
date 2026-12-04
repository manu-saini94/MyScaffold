package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * The server-side contrast check (Phase 6): a save returns the colours the engine will adjust as
 * {@code contrastWarnings}; only a palette where nothing passes (not even black or white reads on every tone) is
 * refused with 422 {@code unreadable-palette}, on save and on import alike.
 */
class ThemeContrastApiTest extends ScenesTestBase {

    private ObjectNode copyOfBlush() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), null).andExpect(status().isCreated());
        return builtInTheme("minimal-blush");
    }

    @Test
    void aSaveReturnsTheColoursTheEngineAdjusts() throws Exception {
        ObjectNode definition = copyOfBlush();
        ((ObjectNode) definition.at("/palette/light")).put("text", "#bbbbbb").put("accent", "#ffd0d0");
        send(put("/api/admin/themes/minimal-blush-copy"), Map.of("name", "Faint", "definition", definition))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contrastWarnings[0].mode").value("light"))
                .andExpect(jsonPath("$.contrastWarnings[0].role").value("text"))
                .andExpect(jsonPath("$.contrastWarnings[0].change").value("replaced"))
                .andExpect(jsonPath("$.contrastWarnings[0].own").value("#bbbbbb"))
                .andExpect(jsonPath("$.contrastWarnings[*].role", hasItem("link")));
    }

    @Test
    void anUnreadablePaletteIsRefusedAndNothingIsStored() throws Exception {
        ObjectNode definition = copyOfBlush();
        ((ObjectNode) definition.at("/palette/dark")).put("bg", "#ffffff").put("surface", "#000000");
        send(put("/api/admin/themes/minimal-blush-copy"), Map.of("name", "Clash", "definition", definition))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unreadable-palette"))
                .andExpect(jsonPath("$.modes[0]").value("dark"));
        String stored = jdbc.sql("SELECT definition FROM scene_theme WHERE id = 'minimal-blush-copy'")
                .query(String.class).single();
        assertThat(stored).doesNotContain("\"surface\":\"#000000\"");
    }

    @Test
    void themeResponsesCarryWarningsAndLayoutResponsesDoNot() throws Exception {
        JsonNode themes = body(mvc.perform(get("/api/admin/themes").with(admin())).andExpect(status().isOk())
                .andReturn());
        for (JsonNode t : themes) {
            assertThat(t.get("contrastWarnings").isArray()).as(t.get("id").asText()).isTrue();
        }
        JsonNode layout = body(mvc.perform(get("/api/admin/layouts/masonry").with(admin())).andExpect(status().isOk())
                .andReturn());
        assertThat(layout.has("contrastWarnings")).isFalse();
    }

    @Test
    void anImportWithAnUnreadablePaletteIsRefusedWholly() throws Exception {
        ObjectNode definition = builtInTheme("minimal-blush");
        ((ObjectNode) definition.at("/palette/light")).put("bg", "#ffffff").put("surface", "#000000");
        Map<String, Object> bundle = Map.of("format", "ourstory-config", "version", 1,
                "themes", List.of(Map.of("id", "clash", "name", "Clash", "definition", definition)),
                "layouts", List.of(), "chapters", List.of());
        send(post("/api/admin/config/import"), bundle).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("themes[0].definition.palette.light"));
        assertThat(jdbc.sql("SELECT COUNT(*) FROM scene_theme WHERE id = 'clash'").query(Long.class).single())
                .isZero();
    }
}
