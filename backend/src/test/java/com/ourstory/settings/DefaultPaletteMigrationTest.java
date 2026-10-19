package com.ourstory.settings;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

/**
 * V7 (history): default_theme ('rose' | 'cinema', either one) became default_palette 'royal'.
 * V8 (owner correction 2026-10-15): there is no palette setting at all, so default_palette is gone too.
 */
class DefaultPaletteMigrationTest {

    @ParameterizedTest
    @ValueSource(strings = {"rose", "cinema"})
    void convertsEitherOldThemeToTheRoyalPalette(String oldTheme) {
        DriverManagerDataSource db = new DriverManagerDataSource(
                "jdbc:h2:mem:palette-migration-" + oldTheme + ";DB_CLOSE_DELAY=-1", "sa", "");
        JdbcClient jdbc = JdbcClient.create(db);

        flyway(db).target("6").load().migrate();
        jdbc.sql("UPDATE settings SET \"value\" = ? WHERE \"key\" = 'default_theme'").param(oldTheme).update();

        flyway(db).target("7").load().migrate();

        assertThat(jdbc.sql("SELECT \"value\" FROM settings WHERE \"key\" = 'default_palette'").query(String.class).list())
                .containsExactly("royal");
        List<String> keys = jdbc.sql("SELECT \"key\" FROM settings").query(String.class).list();
        assertThat(keys).doesNotContain("default_theme");
    }

    @Test
    void theLatestSchemaHasNoThemeOrPaletteSetting() {
        DriverManagerDataSource db = new DriverManagerDataSource(
                "jdbc:h2:mem:palette-migration-latest;DB_CLOSE_DELAY=-1", "sa", "");
        JdbcClient jdbc = JdbcClient.create(db);

        flyway(db).load().migrate();

        List<String> keys = jdbc.sql("SELECT \"key\" FROM settings").query(String.class).list();
        assertThat(keys).isNotEmpty().doesNotContain("default_theme", "default_palette");
    }

    private static FluentConfiguration flyway(DriverManagerDataSource db) {
        return Flyway.configure().dataSource(db).locations("classpath:db/migration");
    }
}
