package com.ourstory.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;

/**
 * V13 adds world.wallpaper. Flyway ran it on a fresh database; this takes the column off again and runs V13 over a
 * database that already has chapters (the seeded ones plus one more), as production will: every row survives with no
 * wallpaper, and the CHECK holds afterwards.
 */
class WorldWallpaperMigrationTest extends ContentTestBase {

    private void runV13() throws Exception {
        String sql = new ClassPathResource("db/migration/V13__world_wallpaper.sql").getContentAsString(StandardCharsets.UTF_8);
        for (String statement : sql.replaceAll("(?m)^--.*$", "").split(";")) {
            if (!statement.isBlank()) {
                jdbc.sql(statement).update();
            }
        }
    }

    @Test
    void existingChaptersGetNoWallpaperAndTheCheckHolds() throws Exception {
        String extra = newWorld("before-wallpapers", 95).id();
        jdbc.sql("ALTER TABLE world DROP CONSTRAINT ck_world_wallpaper").update();
        jdbc.sql("ALTER TABLE world DROP COLUMN wallpaper").update();
        List<String> ids = jdbc.sql("SELECT id FROM world ORDER BY id").query(String.class).list();
        assertThat(ids).contains(extra).hasSizeGreaterThan(1);

        runV13();

        assertThat(jdbc.sql("SELECT id FROM world ORDER BY id").query(String.class).list()).isEqualTo(ids);
        assertThat(jdbc.sql("SELECT COUNT(*) FROM world WHERE wallpaper IS NOT NULL").query(Long.class).single()).isZero();
        jdbc.sql("UPDATE world SET wallpaper = 'lotus-pond' WHERE id = :id").param("id", extra).update();
        assertThatThrownBy(() -> jdbc.sql("UPDATE world SET wallpaper = 'tulip-field' WHERE id = :id").param("id", extra)
                .update()).isInstanceOf(DataIntegrityViolationException.class);
        jdbc.sql("UPDATE world SET wallpaper = NULL WHERE id = :id").param("id", extra).update();
    }
}
