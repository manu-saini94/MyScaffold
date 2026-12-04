package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.ourstory.common.UlidGenerator;
import com.ourstory.media.MediaRecord;
import com.ourstory.media.MediaRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** The chapter scene fields on /api/admin/worlds and the moment coordinates (D6): omitted keeps, null clears. */
class ChapterScenesApiTest extends ScenesTestBase {

    @Autowired UlidGenerator ulids;
    @Autowired MediaRepository media;

    private final List<String> createdMedia = new ArrayList<>();

    @AfterEach
    void cleanMedia() {
        jdbc.sql("DELETE FROM moment").update();
        createdMedia.forEach(id -> jdbc.sql("DELETE FROM media WHERE id = :id").param("id", id).update());
    }

    private String newMedia() {
        String id = ulids.next();
        media.insert(new MediaRecord(id, "g-" + id, "image/jpeg", 400, 300, null, "a.jpg",
                "data:image/jpeg;base64,AA==", "#112233", OffsetDateTime.now(ZoneOffset.UTC)
                        .truncatedTo(ChronoUnit.MILLIS)));
        createdMedia.add(id);
        return id;
    }

    /** The first seeded world as a PUT body (only what the old editor sends). */
    private ObjectNode worldBody() throws Exception {
        JsonNode current = body(mvc.perform(get("/api/admin/worlds/" + FIRST_WORLD).with(admin())).andReturn());
        ObjectNode b = json.createObjectNode();
        for (String f : List.of("slug", "title", "subtitle", "tagline", "layout", "coverMediaId", "themeAccent",
                "introText", "outroText", "musicUrl", "published")) {
            b.set(f, current.get(f));
        }
        return b;
    }

    @Test
    void sceneFieldsAreSetKeptWhenOmittedAndClearedWithNull() throws Exception {
        ObjectNode set = worldBody().put("themeId", "golden-hour").put("layoutId", "masonry")
                .put("transitionIn", "portal").put("transitionMs", 1500).put("transitionEasing", "ease-out-expo");
        send(put("/api/admin/worlds/" + FIRST_WORLD), set).andExpect(status().isOk())
                .andExpect(jsonPath("$.themeId").value("golden-hour"))
                .andExpect(jsonPath("$.layoutId").value("masonry"))
                .andExpect(jsonPath("$.transitionIn").value("portal"))
                .andExpect(jsonPath("$.transitionMs").value(1500))
                .andExpect(jsonPath("$.transitionEasing").value("ease-out-expo"));
        assertThat(jdbc.sql("SELECT transition_in FROM world WHERE id = :id").param("id", FIRST_WORLD)
                .query(String.class).single()).isEqualTo("portal");

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.themeId").value("golden-hour"))
                .andExpect(jsonPath("$.transitionMs").value(1500));

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("themeId").putNull("transitionIn"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.themeId").isEmpty())
                .andExpect(jsonPath("$.transitionIn").isEmpty())
                .andExpect(jsonPath("$.layoutId").value("masonry"));
    }

    private String storedLayout() {
        return jdbc.sql("SELECT layout FROM world WHERE id = :id").param("id", FIRST_WORLD).query(String.class).single();
    }

    /**
     * The viewer draws the scene layout first, so the server keeps the legacy column in step: a layout whose preset
     * has a legacy twin (by its definition, built-in or custom) sets it; any other layout leaves it as sent.
     */
    @Test
    void aSceneLayoutWithALegacyTwinSetsTheLegacyLayout() throws Exception {
        String original = storedLayout();
        try {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("layout", "POLAROID_TABLE").put("layoutId", "film-strip"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.layout").value("FILM_STRIP"));
            assertThat(storedLayout()).isEqualTo("FILM_STRIP");

            send(post("/api/admin/layouts/gallery-wall/duplicate"), Map.of("id", "our-wall")).andExpect(status().isCreated());
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("layout", "POLAROID_TABLE").put("layoutId", "our-wall"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.layout").value("MEMORY_WALL"));

            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("layout", "CONSTELLATION").put("layoutId", "masonry"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.layout").value("CONSTELLATION"));
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("layout", "ENVELOPE").putNull("layoutId"))
                    .andExpect(status().isOk()).andExpect(jsonPath("$.layout").value("ENVELOPE"));
        } finally {
            jdbc.sql("UPDATE world SET layout = :layout WHERE id = :id").param("layout", original).param("id", FIRST_WORLD)
                    .update();
        }
    }

    @Test
    void sceneFieldsAreValidated() throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "no-such-theme"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unknown-theme"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("layoutId", "no-such-layout"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unknown-layout"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "Not An Id"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("themeId"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("transitionMs", 99))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("transitionMs"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("transitionIn", "explode"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("transitionIn"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("transitionEasing", "cubic-bezier(1,1,1,1)"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("transitionEasing"));
    }

    @Test
    void momentCoordinatesAreKeptWhenOmittedAndClearedWithNull() throws Exception {
        String a = newMedia();
        String b = newMedia();
        String path = "/api/admin/worlds/" + FIRST_WORLD + "/moments";
        send(put(path), """
                {"moments":[{"mediaId":"%s","favourite":false,"lat":12.9716,"lng":77.5946},
                            {"mediaId":"%s","favourite":false}]}""".formatted(a, b))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].lat").value(12.9716)).andExpect(jsonPath("$[0].lng").value(77.5946))
                .andExpect(jsonPath("$[1].lat").isEmpty());

        send(put(path), """
                {"moments":[{"mediaId":"%s","favourite":true},{"mediaId":"%s","favourite":false}]}"""
                .formatted(b, a))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[1].mediaId").value(a)).andExpect(jsonPath("$[1].lat").value(12.9716));

        send(put(path), """
                {"moments":[{"mediaId":"%s","favourite":false,"lat":null,"lng":null}]}""".formatted(a))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].lat").isEmpty());
    }

    /**
     * The map layout reads them: an open chapter's moments carry lat and lng (null when unset), rounded to 2 decimals
     * (about 1.1 km) for a viewer, so a precise spot such as a home never reaches one. The admin keeps the precise values.
     */
    @Test
    void theViewerReadCarriesTheMomentCoordinatesRoundedAndTheAdminKeepsThemPrecise() throws Exception {
        String a = newMedia();
        String b = newMedia();
        String c = newMedia();
        String path = "/api/admin/worlds/" + FIRST_WORLD + "/moments";
        send(put(path), """
                {"moments":[{"mediaId":"%s","favourite":false,"lat":12.971599,"lng":77.594566},
                            {"mediaId":"%s","favourite":false},
                            {"mediaId":"%s","favourite":false,"lat":-33.868823,"lng":-151.209290}]}""".formatted(a, b, c))
                .andExpect(status().isOk());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.moments[0].lat").value(12.97))
                .andExpect(jsonPath("$.moments[0].lng").value(77.59))
                .andExpect(jsonPath("$.moments[1].lat").isEmpty())
                .andExpect(jsonPath("$.moments[1].lng").isEmpty())
                .andExpect(jsonPath("$.moments[2].lat").value(-33.87))
                .andExpect(jsonPath("$.moments[2].lng").value(-151.21));
        // the admin's preview of the chapter, and the editor, keep the precise values
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(admin())).andExpect(status().isOk())
                .andExpect(jsonPath("$.moments[0].lat").value(12.971599))
                .andExpect(jsonPath("$.moments[2].lng").value(-151.20929));
        mvc.perform(get(path).with(admin())).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].lat").value(12.971599))
                .andExpect(jsonPath("$[0].lng").value(77.594566))
                .andExpect(jsonPath("$[2].lng").value(-151.20929));
    }

    /** Editing a custom layout's preset re-syncs the legacy column of the chapters on it; no twin leaves it alone. */
    @Test
    void changingACustomLayoutsPresetReSyncsItsChapters() throws Exception {
        String original = storedLayout();
        try {
            send(post("/api/admin/layouts/film-strip/duplicate"), Map.of("id", "our-reel")).andExpect(status().isCreated());
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("layoutId", "our-reel")).andExpect(status().isOk());
            assertThat(storedLayout()).isEqualTo("FILM_STRIP");

            send(put("/api/admin/layouts/our-reel"), Map.of("name", "Our reel", "definition", Map.of("layout", "envelopes")))
                    .andExpect(status().isOk());
            assertThat(storedLayout()).isEqualTo("ENVELOPE");

            send(put("/api/admin/layouts/our-reel"), Map.of("name", "Our reel", "definition", Map.of("layout", "masonry")))
                    .andExpect(status().isOk());
            assertThat(storedLayout()).isEqualTo("ENVELOPE");
        } finally {
            jdbc.sql("UPDATE world SET layout = :layout WHERE id = :id").param("layout", original).param("id", FIRST_WORLD)
                    .update();
        }
    }

    @Test
    void momentCoordinatesAreRangeCheckedAndGoTogether() throws Exception {
        String a = newMedia();
        String path = "/api/admin/worlds/" + FIRST_WORLD + "/moments";
        send(put(path), """
                {"moments":[{"mediaId":"%s","favourite":false,"lat":91,"lng":0}]}""".formatted(a))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("moments[0].lat"));
        send(put(path), """
                {"moments":[{"mediaId":"%s","favourite":false,"lat":0,"lng":-180.5}]}""".formatted(a))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("moments[0].lng"));
        send(put(path), """
                {"moments":[{"mediaId":"%s","favourite":false,"lat":10}]}""".formatted(a))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].message").value("lat and lng go together: send both or neither"));
        assertThat(jdbc.sql("SELECT COUNT(*) FROM moment").query(Long.class).single()).isZero();
    }
}
