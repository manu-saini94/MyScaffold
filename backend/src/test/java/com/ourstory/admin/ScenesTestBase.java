package com.ourstory.admin;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.oidcLogin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.ourstory.auth.ViewerSessions;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.OidcLoginRequestPostProcessor;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * Real H2 + Flyway + the real security chain (same context as the content tests). Every test leaves the built-ins as
 * seeded, no custom scenes, no chapter scene settings and no moments.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
abstract class ScenesTestBase {

    static final String FIRST_WORLD = "01K6G2V8Q3N7X4B2C9D5E1WA01";
    static final String FIRST_SLUG = "where-it-all-began";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcClient jdbc;
    @Autowired BuiltInSeeder seeder;

    @AfterEach
    void cleanScenes() {
        jdbc.sql("UPDATE world SET theme_id = NULL, layout_id = NULL, transition_in = NULL, transition_ms = NULL, "
                + "transition_easing = NULL, wallpaper = NULL, frame = NULL, video_particles = NULL").update();
        jdbc.sql("DELETE FROM moment").update();
        jdbc.sql("DELETE FROM scene_theme WHERE built_in = FALSE").update();
        jdbc.sql("DELETE FROM scene_layout WHERE built_in = FALSE").update();
        seeder.seed();
    }

    static OidcLoginRequestPostProcessor admin() {
        return oidcLogin().idToken(t -> t.claim("email", "you@example.com"))
                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
    }

    /** A signed-in Google viewer (ROLE_VIEWER, login stamp on the session). */
    static RequestPostProcessor viewer() {
        OidcLoginRequestPostProcessor login = oidcLogin().idToken(t -> t.claim("email", "viewer@example.com"))
                .authorities(new SimpleGrantedAuthority("ROLE_VIEWER"));
        return request -> {
            ViewerSessions.stampLogin(request);
            return login.postProcessRequest(request);
        };
    }

    /** As the admin, with CSRF; {@code body} null sends none. */
    ResultActions send(MockHttpServletRequestBuilder b, Object body) throws Exception {
        MockHttpServletRequestBuilder withAuth = b.with(admin()).with(csrf());
        if (body == null) {
            return mvc.perform(withAuth);
        }
        String text = body instanceof String s ? s : json.writeValueAsString(body);
        return mvc.perform(withAuth.contentType(MediaType.APPLICATION_JSON).content(text));
    }

    JsonNode body(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    /** The definition of a built-in theme file as a mutable tree. */
    ObjectNode builtInTheme(String id) throws Exception {
        try (var in = getClass().getResourceAsStream("/scenes/themes/" + id + ".json")) {
            return (ObjectNode) json.readTree(in).get("definition");
        }
    }
}
