package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ourstory.common.UlidGenerator;
import com.ourstory.media.MediaRecord;
import com.ourstory.media.MediaRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;

/** V9: the scene tables, the nullable chapter and moment columns, and the CHECK / foreign-key backstops. */
class ScenesMigrationTest extends ScenesTestBase {

    @Autowired UlidGenerator ulids;
    @Autowired MediaRepository media;

    private final List<String> createdMedia = new ArrayList<>();

    @AfterEach
    void dropMedia() {
        jdbc.sql("DELETE FROM moment").update();
        createdMedia.forEach(id -> jdbc.sql("DELETE FROM media WHERE id = :id").param("id", id).update());
    }

    private void updateWorld(String set) {
        jdbc.sql("UPDATE world SET " + set + " WHERE id = :id").param("id", FIRST_WORLD).update();
    }

    private void insertMoment(String coordinates) {
        String mediaId = ulids.next();
        createdMedia.add(mediaId);
        media.insert(new MediaRecord(mediaId, "g-" + mediaId, "image/jpeg", 4, 3, null, "a.jpg", null, null,
                OffsetDateTime.now(ZoneOffset.UTC).truncatedTo(ChronoUnit.MILLIS)));
        jdbc.sql("INSERT INTO moment (id, world_id, media_id, sort_order, lat, lng) VALUES (:id, :w, :m, 1, "
                + coordinates + ")").param("id", ulids.next()).param("w", FIRST_WORLD).param("m", mediaId).update();
    }

    @Test
    void theSeededChaptersHaveNoSceneSettingsAndKeepTheirOldLayout() {
        assertThat(jdbc.sql("SELECT COUNT(*) FROM world WHERE theme_id IS NOT NULL OR layout_id IS NOT NULL "
                + "OR transition_in IS NOT NULL OR transition_ms IS NOT NULL OR transition_easing IS NOT NULL")
                .query(Long.class).single()).isZero();
        assertThat(jdbc.sql("SELECT layout FROM world ORDER BY sort_order").query(String.class).list())
                .containsExactly("POLAROID_TABLE", "FILM_STRIP", "POSTCARDS", "MEMORY_WALL", "ENVELOPE",
                        "CONSTELLATION");
    }

    @Test
    void theNewColumnsAreNullable() {
        List<String> nullable = jdbc.sql("SELECT LOWER(COLUMN_NAME) FROM INFORMATION_SCHEMA.COLUMNS "
                + "WHERE TABLE_NAME IN ('WORLD', 'MOMENT') AND IS_NULLABLE = 'YES'").query(String.class).list();
        assertThat(nullable).contains("theme_id", "layout_id", "transition_in", "transition_ms", "transition_easing",
                "lat", "lng");
    }

    @Test
    void chaptersCanOnlyPointAtExistingScenesAndValidTransitions() {
        updateWorld("theme_id = 'golden-hour', layout_id = 'masonry', transition_ms = 6000");
        assertThatThrownBy(() -> updateWorld("theme_id = 'not-there'"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> updateWorld("layout_id = 'not-there'"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> updateWorld("transition_ms = 99")).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> updateWorld("transition_in = 'Not Kebab'"))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.sql("DELETE FROM scene_theme WHERE id = 'golden-hour'").update())
                .as("a scene in use cannot vanish under a chapter").isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void sceneIdsAreKebabCase() {
        assertThatThrownBy(() -> jdbc.sql("INSERT INTO scene_theme (id, name, definition, created_at, updated_at) "
                + "VALUES ('Bad Id', 'x', '{}', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)").update())
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void momentCoordinatesAreInRangeAndComeTogether() {
        insertMoment("12.5, 77.25");
        assertThat(jdbc.sql("SELECT lat FROM moment").query(Double.class).single()).isEqualTo(12.5);
        jdbc.sql("DELETE FROM moment").update();
        assertThatThrownBy(() -> insertMoment("91, 0")).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> insertMoment("0, 181")).isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> insertMoment("10, NULL")).isInstanceOf(DataIntegrityViolationException.class);
    }
}
