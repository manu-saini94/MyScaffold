package com.ourstory.admin;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Every scene and config endpoint: anonymous 401, a signed-in viewer 403, the admin OK, mutations need CSRF. */
class AdminScenesAuthorizationTest extends ScenesTestBase {

    private static List<MockHttpServletRequestBuilder> reads() {
        return List.of(get("/api/admin/themes"), get("/api/admin/themes/twilight-blend"), get("/api/admin/layouts"),
                get("/api/admin/layouts/masonry"), get("/api/admin/config/export"));
    }

    private static List<MockHttpServletRequestBuilder> writes() {
        return List.of(post("/api/admin/themes/twilight-blend/duplicate"), put("/api/admin/themes/x-copy"),
                delete("/api/admin/themes/x-copy"), post("/api/admin/themes/x-copy/reset"),
                post("/api/admin/layouts/masonry/duplicate"), put("/api/admin/layouts/x-copy"),
                delete("/api/admin/layouts/x-copy"), post("/api/admin/layouts/x-copy/reset"),
                post("/api/admin/config/import"));
    }

    @Test
    void anonymousCallersGet401() throws Exception {
        for (MockHttpServletRequestBuilder read : reads()) {
            mvc.perform(read).andExpect(status().isUnauthorized());
        }
        for (MockHttpServletRequestBuilder write : writes()) {
            mvc.perform(write.with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isUnauthorized());
        }
    }

    @Test
    void aSignedInViewerIsForbidden() throws Exception {
        for (MockHttpServletRequestBuilder read : reads()) {
            mvc.perform(read.with(viewer())).andExpect(status().isForbidden());
        }
        for (MockHttpServletRequestBuilder write : writes()) {
            mvc.perform(write.with(viewer()).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void theAdminReadsAndMutationsWithoutCsrfAreRefused() throws Exception {
        for (MockHttpServletRequestBuilder read : reads()) {
            mvc.perform(read.with(admin())).andExpect(status().isOk());
        }
        for (MockHttpServletRequestBuilder write : writes()) {
            mvc.perform(write.with(admin()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isForbidden());
        }
        send(post("/api/admin/themes/twilight-blend/duplicate"), null).andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("twilight-blend-copy"));
    }
}
