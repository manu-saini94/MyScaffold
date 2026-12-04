package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doReturn;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

/**
 * Resetting a theme copy to its built-in puts the built-in's palette back: a chapter on the copy with its own wallpaper
 * must still read over it (ChapterWallpapers, from SceneService.reset). No shipped built-in is unreadable over any of
 * the 15 washes, so the built-in the reset reads is stood in for by one with a black light page.
 */
class ThemeResetWallpaperTest extends ScenesTestBase {

    @MockitoSpyBean BuiltInScenes builtIns;
    @Autowired SceneJson sceneJson;

    private ObjectNode worldBody() throws Exception {
        JsonNode current = body(mvc.perform(get("/api/admin/worlds/" + FIRST_WORLD).with(admin())).andReturn());
        ObjectNode b = json.createObjectNode();
        for (String f : List.of("slug", "title", "subtitle", "tagline", "layout", "coverMediaId", "themeAccent",
                "introText", "outroText", "musicUrl", "published")) {
            b.set(f, current.get(f));
        }
        return b;
    }

    private String storedTheme(String id) {
        return jdbc.sql("SELECT definition FROM scene_theme WHERE id = :id").param("id", id).query(String.class).single();
    }

    @Test
    void resettingACopyToABuiltInItsWallpaperedChaptersCannotBeReadOnIsRefused() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "our-blush")).andExpect(status().isCreated());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "our-blush").put("wallpaper", "rose-garden"))
                .andExpect(status().isOk());
        String before = storedTheme("our-blush");

        ObjectNode night = builtInTheme("minimal-blush");
        ((ObjectNode) night.at("/palette/light")).put("bg", "#000000").put("bgAlt", "#000000")
                .put("surface", "#000000").put("text", "#ffffff");
        ObjectNode bg = (ObjectNode) night.get("background");
        bg.put("type", "solid").remove("animateGradient");
        bg.set("value", json.createObjectNode().put("light", "#000000").put("dark", "#1a1418"));
        Object definition = sceneJson.parse(SceneKind.THEME, night, "definition").value();
        assertThat(definition).isNotNull();
        doReturn(Optional.of(new BuiltInScenes.Preset("minimal-blush", "Minimal Blush", definition)))
                .when(builtIns).find(SceneKind.THEME, "minimal-blush");

        send(post("/api/admin/themes/our-blush/reset"), null)
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unreadable-palette"))
                .andExpect(jsonPath("$.modes[0]").value("light"))
                .andExpect(jsonPath("$.usedBy[0]").value(FIRST_SLUG));
        assertThat(storedTheme("our-blush")).isEqualTo(before);

        // without the wallpaper the reset goes through (white text reads on the black page)
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("wallpaper")).andExpect(status().isOk());
        send(post("/api/admin/themes/our-blush/reset"), null).andExpect(status().isOk());
    }
}
