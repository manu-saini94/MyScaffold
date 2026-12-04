package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

/**
 * V10 backfills world.layout from the legacy twin of each chapter's scene layout, for rows written before the server
 * kept the two in step. Flyway ran it on an empty test database already; this runs its statements again over rows set
 * up the old way (scene layout set, legacy column stale) and checks the result.
 */
class LegacyLayoutBackfillMigrationTest extends ScenesTestBase {

    private String layoutOf(String id) {
        return jdbc.sql("SELECT layout FROM world WHERE id = :id").param("id", id).query(String.class).single();
    }

    private void runV10() throws Exception {
        String sql = new ClassPathResource("db/migration/V10__backfill_legacy_layout.sql")
                .getContentAsString(StandardCharsets.UTF_8);
        for (String statement : sql.replaceAll("(?m)^--.*$", "").split(";")) {
            if (!statement.isBlank()) {
                jdbc.sql(statement).update();
            }
        }
    }

    @Test
    void storedDefinitionsStartWithTheirPresetSoTheMigrationCanMatchThem() {
        String stored = jdbc.sql("SELECT definition FROM scene_layout WHERE id = 'film-strip'").query(String.class)
                .single();
        assertThat(stored).startsWith("{\"layout\":\"film-strip\"");
    }

    @Test
    void backfillsBuiltInAndCustomLayoutsWithATwinAndLeavesTheRest() throws Exception {
        String original = layoutOf(FIRST_WORLD);
        try {
            send(post("/api/admin/layouts/gallery-wall/duplicate"), Map.of("id", "our-wall"))
                    .andExpect(status().isCreated());
            jdbc.sql("UPDATE world SET layout = 'POLAROID_TABLE', layout_id = 'our-wall' WHERE id = :id")
                    .param("id", FIRST_WORLD).update();
            runV10();
            assertThat(layoutOf(FIRST_WORLD)).isEqualTo("MEMORY_WALL");

            jdbc.sql("UPDATE world SET layout = 'POLAROID_TABLE', layout_id = 'envelopes' WHERE id = :id")
                    .param("id", FIRST_WORLD).update();
            runV10();
            assertThat(layoutOf(FIRST_WORLD)).isEqualTo("ENVELOPE");

            jdbc.sql("UPDATE world SET layout = 'POLAROID_TABLE', layout_id = 'masonry' WHERE id = :id")
                    .param("id", FIRST_WORLD).update();
            runV10();
            assertThat(layoutOf(FIRST_WORLD)).isEqualTo("POLAROID_TABLE");
        } finally {
            jdbc.sql("UPDATE world SET layout = :layout WHERE id = :id").param("layout", original)
                    .param("id", FIRST_WORLD).update();
        }
    }
}
