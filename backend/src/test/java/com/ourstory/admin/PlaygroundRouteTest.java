package com.ourstory.admin;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.hamcrest.Matchers;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * /playground is admin-only on the server too (docs/our-world-plan.md, Part A): the shell is served to the admin only,
 * and the data it shows comes from /api/admin/** (themes, layouts, the library), which a viewer can never read.
 */
class PlaygroundRouteTest extends ScenesTestBase {

    @ParameterizedTest
    @ValueSource(strings = {"/playground", "/playground/", "/playground/anything", "/Playground", "/PLAYGROUND/x",
            "/PlayGround/x", "/playground?x=1"})
    void anAnonymousCallerGets401(String path) throws Exception {
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(head(path)).andExpect(status().isUnauthorized());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/playground", "/playground/anything", "/Playground", "/PLAYGROUND/x"})
    void aViewerGets403(String path) throws Exception {
        mvc.perform(get(path).with(viewer())).andExpect(status().isForbidden());
    }

    @ParameterizedTest
    @ValueSource(strings = {"/playground", "/playground/anything", "/Playground"})
    void theAdminGetsTheApp(String path) throws Exception {
        mvc.perform(get(path).with(admin())).andExpect(status().isOk())
                .andExpect(content().string(Matchers.containsString("spa-test-index")));
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/admin/themes", "/api/admin/layouts", "/api/admin/media"})
    void aViewerCannotReachThePlaygroundsData(String path) throws Exception {
        mvc.perform(get(path).with(viewer())).andExpect(status().isForbidden());
    }
}
