package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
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
import org.springframework.dao.DataIntegrityViolationException;

/**
 * The optional 4-edge frame (docs/ux-round3-plan.md, Phase 4): on a theme (its definition) and on a chapter
 * (world.frame, V15), one of the closed list of drawn borders (request validation, then the CHECK), shown to viewers
 * open or locked, kept by a config export and import.
 */
class ChapterFrameApiTest extends ScenesTestBase {

    private ObjectNode worldBody() throws Exception {
        JsonNode current = body(mvc.perform(get("/api/admin/worlds/" + FIRST_WORLD).with(admin())).andReturn());
        ObjectNode b = json.createObjectNode();
        for (String f : List.of("slug", "title", "subtitle", "tagline", "layout", "coverMediaId", "themeAccent",
                "introText", "outroText", "musicUrl", "published")) {
            b.set(f, current.get(f));
        }
        return b;
    }

    private String stored() {
        return jdbc.sql("SELECT frame FROM world WHERE id = :id").param("id", FIRST_WORLD).query(String.class)
                .optional().orElse(null);
    }

    @Test
    void theFrameIsSetKeptWhenOmittedAndClearedWithNull() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("frame", "lotus-pond"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.frame").value("lotus-pond"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "rose-garden"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.frame").value("lotus-pond"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("frame"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.frame").isEmpty())
                .andExpect(jsonPath("$.wallpaper").value("rose-garden"));
        assertThat(stored()).isNull();
    }

    @Test
    void onlyTheDrawnBordersAreAccepted() throws Exception {
        for (Object bad : List.of("tulip-field", "Rose-Garden", "url(x)", "video:01JD3X5W8E2R7T9Y4V6H0Q1P2A",
                "ROSE_GARDEN", "rose-garden ", "", 0, 14)) {
            ObjectNode b = worldBody();
            b.set("frame", json.valueToTree(bad));
            send(put("/api/admin/worlds/" + FIRST_WORLD), b).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].field").value("frame"));
        }
        assertThat(stored()).isNull();
    }

    @Test
    void theDatabaseCheckListsExactlyTheDrawnBorders() {
        assertThatThrownBy(() -> jdbc.sql("UPDATE world SET frame = 'tulip-field' WHERE id = :id")
                .param("id", FIRST_WORLD).update()).isInstanceOf(DataIntegrityViolationException.class);
        for (SceneDefinitions.WallpaperId id : SceneDefinitions.WallpaperId.values()) {
            jdbc.sql("UPDATE world SET frame = :f WHERE id = :id").param("f", SceneDefinitions.wire(id))
                    .param("id", FIRST_WORLD).update();
            assertThat(stored()).isEqualTo(SceneDefinitions.wire(id));
        }
    }

    @Test
    void aThemeKeepsAValidFrameAndRefusesAnyOther() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "framed")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.definition.frame").doesNotExist());
        for (String bad : List.of("tulip-field", "video:01JD3X5W8E2R7T9Y4V6H0Q1P2A", "url(x)", "")) {
            send(put("/api/admin/themes/framed"), Map.of("name", "Framed", "definition",
                    builtInTheme("minimal-blush").put("frame", bad))).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.errors[0].field").value("definition.frame"));
        }
        send(put("/api/admin/themes/framed"), Map.of("name", "Framed", "definition",
                builtInTheme("minimal-blush").put("frame", "winter-rose"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.definition.frame").value("winter-rose"))
                .andExpect(jsonPath("$.contrastWarnings").exists());
    }

    @Test
    void viewersSeeBothFramesOpenOrLocked() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "framed")).andExpect(status().isCreated());
        send(put("/api/admin/themes/framed"), Map.of("name", "Framed", "definition",
                builtInTheme("minimal-blush").put("frame", "winter-rose"))).andExpect(status().isOk());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "framed").put("frame", "lotus-pond")
                .put("published", true)).andExpect(status().isOk());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(false))
                .andExpect(jsonPath("$.frame").value("lotus-pond"))
                .andExpect(jsonPath("$.sceneTheme.definition.frame").value("winter-rose"));

        Instant later = Instant.now().plus(30, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        try {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("unlockAt", later.toString()))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                    .andExpect(jsonPath("$.locked").value(true))
                    .andExpect(jsonPath("$.frame").value("lotus-pond"))
                    .andExpect(jsonPath("$.sceneTheme.definition.frame").value("winter-rose"));
        } finally {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("unlockAt")).andExpect(status().isOk());
        }
    }

    /** "none" takes the theme's frame off this chapter; null still means "use the theme's" (V16). */
    @Test
    void noFrameIsStoredSentToViewersAndCarriedByTheConfig() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("frame", "none").put("published", true))
                .andExpect(status().isOk()).andExpect(jsonPath("$.frame").value("none"));
        assertThat(stored()).isEqualTo("none");
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.frame").value("none"));
        String exported = mvc.perform(get("/api/admin/config/export").with(admin())).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        jdbc.sql("UPDATE world SET frame = NULL").update();
        send(post("/api/admin/config/import"), exported).andExpect(status().isOk());
        assertThat(stored()).isEqualTo("none");
    }

    /** A theme has no frame by leaving the field out: "none" is a chapter's word only. */
    @Test
    void aThemeCannotSayNone() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "framed")).andExpect(status().isCreated());
        send(put("/api/admin/themes/framed"), Map.of("name", "Framed", "definition",
                builtInTheme("minimal-blush").put("frame", "none"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("definition.frame"));
    }

    @Test
    void aConfigExportAndImportCarryTheFrame() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("frame", "lotus-pond"))
                .andExpect(status().isOk());
        String exported = mvc.perform(get("/api/admin/config/export").with(admin())).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(exported).contains("\"frame\":\"lotus-pond\"");
        jdbc.sql("UPDATE world SET frame = NULL").update();
        send(post("/api/admin/config/import"), exported).andExpect(status().isOk());
        assertThat(stored()).isEqualTo("lotus-pond");
        send(post("/api/admin/config/import"), exported.replace("lotus-pond", "tulip-field"))
                .andExpect(status().isBadRequest());
        assertThat(stored()).isEqualTo("lotus-pond");
    }
}
