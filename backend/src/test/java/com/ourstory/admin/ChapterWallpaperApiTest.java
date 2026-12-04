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
 * A chapter's optional live wallpaper (docs/wallpapers.md): it overrides the theme's background, works without a
 * theme, is one of the closed list (request validation, then the V13 CHECK), shows to viewers, open or locked (it is
 * the app's own drawing, never a photo), and a theme it makes unreadable is refused like an unreadable theme.
 */
class ChapterWallpaperApiTest extends ScenesTestBase {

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
        return jdbc.sql("SELECT wallpaper FROM world WHERE id = :id").param("id", FIRST_WORLD).query(String.class)
                .optional().orElse(null);
    }

    @Test
    void theWallpaperIsSetKeptWhenOmittedAndClearedWithNull() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "lotus-pond"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.wallpaper").value("lotus-pond"))
                .andExpect(jsonPath("$.themeId").isEmpty());
        assertThat(stored()).isEqualTo("lotus-pond");

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "golden-hour"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.wallpaper").value("lotus-pond"));

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("wallpaper"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.wallpaper").isEmpty())
                .andExpect(jsonPath("$.themeId").value("golden-hour"));
        assertThat(stored()).isNull();
    }

    @Test
    void onlyTheFifteenAreAccepted() throws Exception {
        for (String bad : List.of("tulip-field", "Rose-Garden", "https://x.test/a.png", "url(x)", "14", "ROSE_GARDEN",
                "rose-garden ", " rose-garden", "rose-garden\u0000", "")) {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", bad))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("wallpaper"));
        }
        // an ordinal is not an id either
        for (int ordinal : List.of(0, 14)) {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", ordinal))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("wallpaper"));
        }
        assertThat(stored()).isNull();
    }

    @Test
    void theDatabaseRefusesAnyOtherValueToo() {
        assertThatThrownBy(() -> jdbc.sql("UPDATE world SET wallpaper = 'tulip-field' WHERE id = :id")
                .param("id", FIRST_WORLD).update()).isInstanceOf(DataIntegrityViolationException.class);
        jdbc.sql("UPDATE world SET wallpaper = 'moonlit-lilies' WHERE id = :id").param("id", FIRST_WORLD).update();
        assertThat(stored()).isEqualTo("moonlit-lilies");
    }

    /** A theme readable on its own (white text on a black page) but not under a pale wash: refused, nothing stored. */
    @Test
    void aWallpaperThatMakesTheChaptersThemeUnreadableIsRefused() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "night-page")).andExpect(status().isCreated());
        ObjectNode definition = builtInTheme("minimal-blush");
        ((ObjectNode) definition.at("/palette/light")).put("bg", "#000000").put("bgAlt", "#000000")
                .put("surface", "#000000").put("text", "#ffffff");
        ObjectNode bg = (ObjectNode) definition.get("background");
        bg.put("type", "solid").remove("animateGradient");
        bg.set("value", json.createObjectNode().put("light", "#000000").put("dark", "#1a1418"));
        send(put("/api/admin/themes/night-page"), Map.of("name", "Night page", "definition", definition))
                .andExpect(status().isOk());

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "night-page").put("wallpaper", "rose-garden"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unreadable-palette"))
                .andExpect(jsonPath("$.modes[0]").value("light"))
                .andExpect(jsonPath("$.errors[0].field").value("wallpaper"));
        assertThat(stored()).isNull();

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "night-page").put("wallpaper", "starry-vines"))
                .andExpect(status().isUnprocessableEntity());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "night-page"))
                .andExpect(status().isOk());
    }

    @Test
    void theCheckListsExactlyTheFifteen() {
        for (SceneDefinitions.WallpaperId id : SceneDefinitions.WallpaperId.values()) {
            jdbc.sql("UPDATE world SET wallpaper = :w WHERE id = :id").param("w", SceneDefinitions.wire(id))
                    .param("id", FIRST_WORLD).update();
            assertThat(stored()).isEqualTo(SceneDefinitions.wire(id));
        }
    }

    @Test
    void anImportedChapterWhoseWallpaperMakesItsThemeUnreadableIsRefusedWholly() throws Exception {
        ObjectNode definition = builtInTheme("minimal-blush");
        ((ObjectNode) definition.at("/palette/light")).put("bg", "#000000").put("bgAlt", "#000000")
                .put("surface", "#000000").put("text", "#ffffff");
        ObjectNode bg = (ObjectNode) definition.get("background");
        bg.put("type", "solid").remove("animateGradient");
        bg.set("value", json.createObjectNode().put("light", "#000000").put("dark", "#1a1418"));
        Map<String, Object> chapter = new java.util.HashMap<>();
        chapter.put("slug", FIRST_SLUG);
        chapter.put("themeId", "night-page");
        chapter.put("wallpaper", "rose-garden");
        Map<String, Object> bundle = Map.of("format", "ourstory-config", "version", 1,
                "themes", List.of(Map.of("id", "night-page", "name", "Night page", "definition", definition)),
                "layouts", List.of(), "chapters", List.of(chapter));
        send(post("/api/admin/config/import"), bundle).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("chapters[0].wallpaper"));
        assertThat(stored()).isNull();

        for (Object bad : List.of("tulip-field", 0, "14", "rose-garden ")) {
            chapter.put("wallpaper", bad);
            send(post("/api/admin/config/import"), bundle).andExpect(status().isBadRequest());
        }
        chapter.put("wallpaper", null);
        send(post("/api/admin/config/import"), bundle).andExpect(status().isOk());
    }

    @Test
    void viewersSeeTheWallpaperOpenOrLocked() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "lantern-festival").put("published", true))
                .andExpect(status().isOk());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(false))
                .andExpect(jsonPath("$.wallpaper").value("lantern-festival"));

        Instant later = Instant.now().plus(30, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
        try {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("unlockAt", later.toString()))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                    .andExpect(jsonPath("$.locked").value(true))
                    .andExpect(jsonPath("$.wallpaper").value("lantern-festival"))
                    .andExpect(jsonPath("$.moments").doesNotExist());
        } finally {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("unlockAt")).andExpect(status().isOk());
        }
    }

    @Test
    void aThemeWithALiveBackgroundSavesAndKeepsItsTypeForViewers() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "garden-live")).andExpect(status().isCreated());
        ObjectNode definition = builtInTheme("minimal-blush");
        ObjectNode bg = (ObjectNode) definition.get("background");
        bg.put("type", "live").remove("animateGradient");
        bg.set("value", json.createObjectNode().put("light", "rose-garden").put("dark", "jasmine-night"));
        send(put("/api/admin/themes/garden-live"), Map.of("name", "Garden", "definition", definition))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.definition.background.type").value("live"))
                .andExpect(jsonPath("$.definition.background.value.dark").value("jasmine-night"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "garden-live").put("published", true))
                .andExpect(status().isOk());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.sceneTheme.definition.background.type").value("live"))
                .andExpect(jsonPath("$.sceneTheme.definition.background.value.light").value("rose-garden"));
    }

    /** A theme the chapter's light wash reads on, changed into one it does not: a black light page. */
    private ObjectNode blackLightPage() throws Exception {
        ObjectNode definition = builtInTheme("minimal-blush");
        ((ObjectNode) definition.at("/palette/light")).put("bg", "#000000").put("bgAlt", "#000000")
                .put("surface", "#000000").put("text", "#ffffff");
        ObjectNode bg = (ObjectNode) definition.get("background");
        bg.put("type", "solid").remove("animateGradient");
        bg.set("value", json.createObjectNode().put("light", "#000000").put("dark", "#1a1418"));
        return definition;
    }

    private String storedTheme(String id) {
        return jdbc.sql("SELECT definition FROM scene_theme WHERE id = :id").param("id", id).query(String.class).single();
    }

    @Test
    void editingAThemeIntoOneItsWallpaperedChaptersCannotBeReadOnIsRefused() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "our-blush")).andExpect(status().isCreated());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "our-blush").put("wallpaper", "rose-garden"))
                .andExpect(status().isOk());
        String before = storedTheme("our-blush");

        send(put("/api/admin/themes/our-blush"), Map.of("name", "Night", "definition", blackLightPage()))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unreadable-palette"))
                .andExpect(jsonPath("$.modes[0]").value("light"))
                .andExpect(jsonPath("$.usedBy[0]").value(FIRST_SLUG));
        assertThat(storedTheme("our-blush")).isEqualTo(before);

        // without the wallpaper the same theme reads (white on black), so it saves
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("wallpaper")).andExpect(status().isOk());
        send(put("/api/admin/themes/our-blush"), Map.of("name", "Night", "definition", blackLightPage()))
                .andExpect(status().isOk());
    }

    @Test
    void anImportedThemeThatWouldLeaveAStoredWallpaperedChapterUnreadableIsRefusedWholly() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "our-blush")).andExpect(status().isCreated());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "our-blush").put("wallpaper", "rose-garden"))
                .andExpect(status().isOk());
        String before = storedTheme("our-blush");
        Map<String, Object> bundle = Map.of("format", "ourstory-config", "version", 1,
                "themes", List.of(Map.of("id", "our-blush", "name", "Night", "basedOn", "minimal-blush",
                        "definition", blackLightPage())),
                "layouts", List.of(), "chapters", List.of());
        send(post("/api/admin/config/import"), bundle).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("themes[0].definition"))
                .andExpect(jsonPath("$.errors[0].message").value(org.hamcrest.Matchers.containsString(FIRST_SLUG)));
        assertThat(storedTheme("our-blush")).isEqualTo(before);
    }

    /** A stored theme that no longer parses cannot be checked: the save goes ahead rather than failing with a 500. */
    @Test
    void aStoredThemeThatNoLongerParsesDoesNotBreakTheSave() throws Exception {
        jdbc.sql("INSERT INTO scene_theme (id, name, built_in, definition, created_at, updated_at) VALUES "
                + "('broken-theme', 'Broken', FALSE, '{\"not\":\"a theme\"}', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)")
                .update();
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "broken-theme").put("wallpaper", "rose-garden"))
                .andExpect(status().isOk());
        assertThat(stored()).isEqualTo("rose-garden");
    }
}
