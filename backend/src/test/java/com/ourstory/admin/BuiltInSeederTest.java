package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/** The startup upsert of the built-ins: present after boot, repaired on the next start, customs never touched. */
class BuiltInSeederTest extends ScenesTestBase {

    @Autowired SceneRepository scenes;
    @Autowired BuiltInScenes builtIns;
    @Autowired SceneJson sceneJson;

    @Test
    void everyBuiltInIsInTheDatabaseAfterStartupAsBuiltIn() {
        for (SceneKind kind : SceneKind.values()) {
            List<SceneRow> rows = scenes.findAll(kind);
            assertThat(rows).extracting(SceneRow::id)
                    .containsExactlyInAnyOrderElementsOf(builtIns.all(kind).keySet());
            assertThat(rows).allSatisfy(r -> {
                assertThat(r.builtIn()).isTrue();
                assertThat(r.basedOn()).isNull();
                assertThat(r.definition()).isEqualTo(sceneJson.write(builtIns.find(kind, r.id()).orElseThrow()
                        .definition()));
            });
        }
        assertThat(scenes.findAll(SceneKind.THEME)).hasSize(28);
        assertThat(scenes.findAll(SceneKind.LAYOUT)).hasSize(31);
    }

    @Test
    void aSecondRunChangesNothingAndAnEditedOrMissingBuiltInIsRestored() {
        assertThat(seeder.seed()).isZero();

        jdbc.sql("UPDATE scene_theme SET name = 'Tampered', definition = '{}' WHERE id = 'golden-hour'").update();
        jdbc.sql("DELETE FROM scene_layout WHERE id = 'orbit'").update();
        assertThat(seeder.seed()).isEqualTo(2);

        SceneRow restored = scenes.findById(SceneKind.THEME, "golden-hour").orElseThrow();
        assertThat(restored.name()).isEqualTo("Golden Hour");
        assertThat(restored.definition()).contains("\"palette\"");
        assertThat(scenes.findById(SceneKind.LAYOUT, "orbit")).get().extracting(SceneRow::builtIn).isEqualTo(true);
        assertThat(seeder.seed()).isZero();
    }

    @Test
    void aCustomRowHoldingABuiltInIdIsNeverOverwritten() {
        jdbc.sql("DELETE FROM scene_layout WHERE id = 'letterbox'").update();
        jdbc.sql("INSERT INTO scene_layout (id, name, built_in, based_on, definition, created_at, updated_at) "
                + "VALUES ('letterbox', 'My letterbox', FALSE, NULL, '{\"layout\":\"letterbox\"}', CURRENT_TIMESTAMP, "
                + "CURRENT_TIMESTAMP)").update();

        assertThat(seeder.seed()).isZero();
        SceneRow row = scenes.findById(SceneKind.LAYOUT, "letterbox").orElseThrow();
        assertThat(row.builtIn()).isFalse();
        assertThat(row.name()).isEqualTo("My letterbox");
        // cleanScenes() removes the custom row and seeds the built-in back
    }
}
