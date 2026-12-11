package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

/** A video chapter's look travels in the config file like any chapter's; its kind and videos stay where they are. */
class VideoChapterConfigTest extends ScenesTestBase {

    private String column(String name) {
        return jdbc.sql("SELECT " + name + " FROM world WHERE id = :id").param("id", FIRST_WORLD).query(String.class)
                .optional().orElse(null);
    }

    @Test
    void anExportAndImportRestoreAVideoChaptersLookAndKeepItsKind() throws Exception {
        String before = column("kind");
        try {
            jdbc.sql("UPDATE world SET kind = 'VIDEO', frame = 'lotus-pond' WHERE id = :id")
                    .param("id", FIRST_WORLD).update();
            String exported = mvc.perform(get("/api/admin/config/export").with(admin())).andExpect(status().isOk())
                    .andReturn().getResponse().getContentAsString();
            jdbc.sql("UPDATE world SET frame = NULL WHERE id = :id").param("id", FIRST_WORLD).update();

            send(post("/api/admin/config/import"), exported).andExpect(status().isOk());

            assertThat(column("frame")).isEqualTo("lotus-pond");
            assertThat(column("kind")).isEqualTo("VIDEO");
        } finally {
            jdbc.sql("UPDATE world SET kind = :kind WHERE id = :id").param("kind", before)
                    .param("id", FIRST_WORLD).update();
        }
    }
}
