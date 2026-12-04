package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

/**
 * V11 drops an external (https) song from custom themes stored before theme audio became same-origin only, and keeps
 * a bundled one. Flyway ran it on an empty database already; this runs it again over rows written the old way.
 */
class ThemeAudioMigrationTest extends ScenesTestBase {

    private void insert(String id, String definition) {
        jdbc.sql("INSERT INTO scene_theme (id, name, built_in, based_on, definition, created_at, updated_at) "
                + "VALUES (:id, 'Old', FALSE, 'minimal-blush', :d, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
                .param("id", id).param("d", definition).update();
    }

    private String stored(String id) {
        return jdbc.sql("SELECT definition FROM scene_theme WHERE id = :id").param("id", id).query(String.class)
                .single();
    }

    private void runV11() throws Exception {
        String sql = new ClassPathResource("db/migration/V11__theme_audio_same_origin.sql")
                .getContentAsString(StandardCharsets.UTF_8);
        for (String statement : sql.replaceAll("(?m)^--.*$", "").split(";")) {
            if (!statement.isBlank()) {
                jdbc.sql(statement).update();
            }
        }
    }

    private String withAudio(String src) throws Exception {
        ObjectNode definition = builtInTheme("minimal-blush");
        definition.putObject("audio").put("src", src).put("volume", 0.5).put("loop", true);
        // as SceneJson.write stores it: record order, compact
        return json.writeValueAsString(json.treeToValue(definition, SceneDefinitions.ThemeDefinition.class));
    }

    @Test
    void anExternalSongIsDroppedAndABundledOneKept() throws Exception {
        insert("old-remote", withAudio("https://cdn.example.com/song.mp3"));
        insert("old-bundled", withAudio("/assets/music/our-song.mp3"));
        runV11();

        assertThat(stored("old-remote")).doesNotContain("audio").contains("\"defaultTransition\"");
        assertThat(stored("old-bundled")).contains("\"audio\":{\"src\":\"/assets/music/our-song.mp3\"");
        mvc.perform(get("/api/admin/themes/old-remote").with(admin())).andExpect(status().isOk())
                .andExpect(jsonPath("$.definition.audio").doesNotExist())
                .andExpect(jsonPath("$.definition.palette.light.bg").exists());
    }
}
