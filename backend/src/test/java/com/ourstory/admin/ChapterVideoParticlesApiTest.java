package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/**
 * Particles over a video wallpaper (V16): a theme's optional {@code definition.videoParticles}, off when absent, and a
 * chapter's override (null: the theme's; true; false), kept by a config export and import.
 */
class ChapterVideoParticlesApiTest extends ScenesTestBase {

    private ObjectNode worldBody() throws Exception {
        JsonNode current = body(mvc.perform(get("/api/admin/worlds/" + FIRST_WORLD).with(admin())).andReturn());
        ObjectNode b = json.createObjectNode();
        for (String f : List.of("slug", "title", "subtitle", "tagline", "layout", "coverMediaId", "themeAccent",
                "introText", "outroText", "musicUrl", "published")) {
            b.set(f, current.get(f));
        }
        return b;
    }

    private Boolean stored() {
        return jdbc.sql("SELECT video_particles FROM world WHERE id = :id").param("id", FIRST_WORLD)
                .query(Boolean.class).optional().orElse(null);
    }

    @Test
    void theOverrideIsSetKeptWhenOmittedAndClearedWithNull() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("videoParticles", false))
                .andExpect(status().isOk()).andExpect(jsonPath("$.videoParticles").value(false));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "rose-garden"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.videoParticles").value(false));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("videoParticles", true))
                .andExpect(status().isOk());
        assertThat(stored()).isTrue();
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("videoParticles"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.videoParticles").isEmpty());
        assertThat(stored()).isNull();
    }

    @Test
    void onlyABooleanIsAccepted() throws Exception {
        for (Object bad : List.of("maybe", "on", Map.of(), List.of(true))) {
            ObjectNode b = worldBody();
            b.set("videoParticles", json.valueToTree(bad));
            send(put("/api/admin/worlds/" + FIRST_WORLD), b).andExpect(status().isBadRequest());
        }
        assertThat(stored()).isNull();
    }

    @Test
    void aThemeKeepsItsSwitchAndAnOpenChapterSendsBoth() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "falling"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.definition.videoParticles").doesNotExist());
        send(put("/api/admin/themes/falling"), Map.of("name", "Falling", "definition",
                builtInTheme("minimal-blush").put("videoParticles", true))).andExpect(status().isOk())
                .andExpect(jsonPath("$.definition.videoParticles").value(true));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "falling")
                .put("videoParticles", false).put("published", true)).andExpect(status().isOk());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.videoParticles").value(false))
                .andExpect(jsonPath("$.sceneTheme.definition.videoParticles").value(true));

        // a locked chapter never gets the video, so it is not told what falls over one
        Instant later = Instant.now().plus(30, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        try {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("unlockAt", later.toString()))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                    .andExpect(jsonPath("$.locked").value(true))
                    .andExpect(jsonPath("$.videoParticles").doesNotExist());
        } finally {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("unlockAt")).andExpect(status().isOk());
        }
    }

    @Test
    void aConfigExportAndImportCarryTheOverride() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("videoParticles", false))
                .andExpect(status().isOk());
        String exported = mvc.perform(get("/api/admin/config/export").with(admin())).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(exported).contains("\"videoParticles\":false");
        jdbc.sql("UPDATE world SET video_particles = NULL").update();
        send(post("/api/admin/config/import"), exported).andExpect(status().isOk());
        assertThat(stored()).isFalse();
    }
}
