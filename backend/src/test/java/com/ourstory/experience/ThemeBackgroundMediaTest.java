package com.ourstory.experience;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.Cookie;
import java.io.InputStream;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * A theme's background photo (Our World Phase 3): a viewer may read it only while the theme is on an OPEN,
 * PUBLISHED chapter, and the admin cannot delete a photo a theme uses.
 */
class ThemeBackgroundMediaTest extends ExperienceTestBase {

    private static final String THEME = "photo-theme";

    @AfterEach
    void dropThemes() {
        jdbc.sql("UPDATE world SET theme_id = NULL").update();
        jdbc.sql("DELETE FROM scene_theme WHERE built_in = FALSE").update();
    }

    /**
     * DELETE as the admin with the real XSRF cookie and header. (The csrf() post-processor would swap the shared
     * filter's token repository, and later viewer() calls would get no XSRF cookie.)
     */
    private ResultActions adminDelete(String id) throws Exception {
        String token = mvc.perform(get("/api/auth/status")).andReturn().getResponse().getCookie("XSRF-TOKEN")
                .getValue();
        return mvc.perform(delete("/api/admin/media/" + id).with(admin()).cookie(new Cookie("XSRF-TOKEN", token))
                .header("X-XSRF-TOKEN", token));
    }

    private int thumb(String id, RequestPostProcessor viewer) throws Exception {
        return mvc.perform(get("/api/media/" + id + "/thumb").with(viewer)).andReturn().getResponse().getStatus();
    }

    /** A custom theme (minimal-blush's look) with the given background, stored as the admin API would store it. */
    private void insertTheme(Map<String, Object> background, Map<String, Object> params) throws Exception {
        ObjectNode definition;
        try (InputStream in = getClass().getResourceAsStream("/scenes/themes/minimal-blush.json")) {
            definition = (ObjectNode) json.readTree(in).get("definition");
        }
        definition.set("background", json.valueToTree(background));
        ((ObjectNode) definition.get("ambient")).set("params", json.valueToTree(params));
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        jdbc.sql("INSERT INTO scene_theme (id, name, built_in, based_on, definition, created_at, updated_at) "
                        + "VALUES (:id, 'Photo', FALSE, NULL, :definition, :now, :now)")
                .param("id", THEME).param("definition", json.writeValueAsString(definition)).param("now", now)
                .update();
    }

    private void photoTheme(String light, String dark) throws Exception {
        insertTheme(Map.of("type", "image", "value", Map.of("light", light, "dark", dark)), Map.of());
    }

    private void useTheme(String worldId) {
        jdbc.sql("UPDATE world SET theme_id = :t WHERE id = :id").param("t", THEME).param("id", worldId).update();
    }

    @Test
    void theThemePhotoOfAnOpenChapterIsReadableOnBothSides() throws Exception {
        String light = newMediaWithFile();
        String dark = newMediaWithFile();
        photoTheme(light, dark);
        useTheme(ONE);
        RequestPostProcessor viewer = viewer();

        assertThat(thumb(light, viewer)).isEqualTo(200);
        assertThat(thumb(dark, viewer)).isEqualTo(200);
    }

    @Test
    void theSamePhotoWithTheThemeOnlyOnALockedChapterIs404() throws Exception {
        String photo = newMediaWithFile();
        photoTheme(photo, photo);
        useTheme(FOREVER);

        assertThat(thumb(photo, viewer())).isEqualTo(404);
        mvc.perform(get("/api/media/" + photo + "/thumb").with(admin())).andExpect(status().isOk());
    }

    @Test
    void theThemePhotoOfAnUnpublishedChapterIs404() throws Exception {
        String photo = newMediaWithFile();
        photoTheme(photo, photo);
        newWorld("draft", 30, false, null, null);
        useTheme(worlds.findBySlug("draft").orElseThrow().id());

        assertThat(thumb(photo, viewer())).isEqualTo(404);
    }

    @Test
    void aThemeThatIsOnNoChapterGrantsNothing() throws Exception {
        String photo = newMediaWithFile();
        photoTheme(photo, photo);

        assertThat(thumb(photo, viewer())).isEqualTo(404);
    }

    @Test
    void anIdOutsideTheBackgroundFieldsGrantsNothing() throws Exception {
        String photo = newMediaWithFile();
        insertTheme(Map.of("type", "solid", "value", Map.of("light", "#ffffff", "dark", "#000000")),
                Map.of("note", photo));
        useTheme(ONE);

        assertThat(thumb(photo, viewer())).isEqualTo(404);
    }

    @Test
    void deletingAPhotoThatIsAThemeBackgroundIs409AndKeepsIt() throws Exception {
        String photo = newMediaWithFile();
        photoTheme(photo, newMedia());

        adminDelete(photo)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:media-in-use"))
                .andExpect(jsonPath("$.themes[0]").value(THEME));
        assertThat(media.existsById(photo)).isTrue();
    }

    @Test
    void aStoredDefinitionThatDoesNotParseGrantsAndBlocksNothing() throws Exception {
        String photo = newMediaWithFile();
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        jdbc.sql("INSERT INTO scene_theme (id, name, built_in, based_on, definition, created_at, updated_at) "
                        + "VALUES (:id, 'Broken', FALSE, NULL, :definition, :now, :now)")
                .param("id", THEME).param("definition", "{\"background\": \"" + photo).param("now", now).update();
        useTheme(ONE);

        assertThat(thumb(photo, viewer())).isEqualTo(404);
        adminDelete(photo).andExpect(status().isNoContent());
    }

    @Test
    void aPhotoNoThemeUsesStillDeletes() throws Exception {
        String photo = newMediaWithFile();
        insertTheme(Map.of("type", "solid", "value", Map.of("light", "#ffffff", "dark", "#000000")),
                Map.of("note", photo));

        adminDelete(photo).andExpect(status().isNoContent());
        assertThat(media.existsById(photo)).isFalse();
    }
}
