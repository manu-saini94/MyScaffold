package com.ourstory.auth;

import static com.ourstory.auth.ViewerTestSupport.ANSWER;
import static com.ourstory.auth.ViewerTestSupport.admin;
import static com.ourstory.auth.ViewerTestSupport.csrfPost;
import static com.ourstory.auth.ViewerTestSupport.signedIn;
import static com.ourstory.auth.ViewerTestSupport.unlockBody;
import static com.ourstory.auth.ViewerTestSupport.unlockedViewer;
import static com.ourstory.auth.ViewerTestSupport.viewer;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.ourstory.settings.SettingKeys;
import com.ourstory.settings.SettingsService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * Who reaches the viewer API now that Google sign-in is the door: anonymous 401, a signed-in viewer needs the
 * question pass (when the setting is on), the admin never does, and the old os_viewer cookie grants nothing.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:ourstory-viewer-access;DB_CLOSE_DELAY=-1",
        "ourstory.viewer.unlock-question=Test question?",
        "ourstory.viewer.unlock-answers=Sample",
        "ourstory.viewer.pbkdf2-iterations=1000",
        "ourstory.viewer-cookie-secret=" + ViewerTestSupport.SECRET})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(ViewerTestSupport.ClockConfig.class)
class ViewerAccessTest {

    private static final String[] VIEWER_PATHS = {"/api/experience", "/api/worlds/where-it-all-began",
            "/api/media/01HZX0000000000000000000AB/thumb"};

    @Autowired MockMvc mvc;
    @Autowired MutableClock clock;
    @Autowired SettingsService settings;
    @Autowired ViewerCookies cookies;

    @BeforeEach
    void freshWindow() {
        clock.advance(Duration.ofMinutes(61));
    }

    @AfterEach
    void questionBackOn() {
        settings.applyUpdate(Map.of(SettingKeys.REQUIRE_QUESTION_AFTER_LOGIN, "true"), null);
    }

    private void questionRequired(boolean on) {
        settings.applyUpdate(Map.of(SettingKeys.REQUIRE_QUESTION_AFTER_LOGIN, Boolean.toString(on)), null);
    }

    @Test
    void anonymousCallersGet401OnTheViewerApi() throws Exception {
        for (String path : VIEWER_PATHS) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized());
        }
    }

    @Test
    void aViewerWithoutThePassIsForbiddenWhileTheQuestionIsOn() throws Exception {
        RequestPostProcessor viewer = signedIn(new MockHttpSession());
        for (String path : VIEWER_PATHS) {
            mvc.perform(get(path).with(viewer)).andExpect(status().isForbidden());
        }
    }

    @Test
    void aViewerGetsInWhenTheQuestionIsOff() throws Exception {
        questionRequired(false);
        mvc.perform(get("/api/experience").with(signedIn(new MockHttpSession()))).andExpect(status().isOk());
        mvc.perform(get("/api/worlds/where-it-all-began").with(viewer())).andExpect(status().isOk());
    }

    @Test
    void aViewerGetsInAfterAnsweringOnTheSameSessionOnly() throws Exception {
        RequestPostProcessor unlocked = unlockedViewer(mvc, "10.3.0.1");
        mvc.perform(get("/api/experience").with(unlocked)).andExpect(status().isOk());
        mvc.perform(get("/api/media/01HZX0000000000000000000AB/thumb").with(unlocked))
                .andExpect(status().isNotFound()); // authorised; there is no such photo
        mvc.perform(get("/api/experience").with(signedIn(new MockHttpSession()))).andExpect(status().isForbidden());
    }

    @Test
    void theAdminNeverNeedsTheQuestion() throws Exception {
        mvc.perform(get("/api/experience").with(admin())).andExpect(status().isOk());
        mvc.perform(get("/api/worlds/where-it-all-began").with(admin())).andExpect(status().isOk());
    }

    @Test
    void aViewerNeverReachesTheAdminApiEvenAfterThePass() throws Exception {
        RequestPostProcessor unlocked = unlockedViewer(mvc, "10.3.0.2");
        for (String path : new String[] {"/api/admin/settings", "/api/admin/media", "/api/admin/me"}) {
            mvc.perform(get(path).with(unlocked)).andExpect(status().isForbidden());
        }
    }

    @Test
    void theOldViewerCookieAloneGrantsNothing() throws Exception {
        String header = cookies.issueHeader();
        Cookie old = new Cookie(ViewerCookies.NAME, header.substring(header.indexOf('=') + 1, header.indexOf(';')));
        assertThat(cookies.isValid(old.getValue())).isTrue(); // a genuinely valid, current cookie
        for (String path : VIEWER_PATHS) {
            mvc.perform(get(path).cookie(old)).andExpect(status().isUnauthorized());
        }
        mvc.perform(get("/api/auth/status").cookie(old)).andExpect(jsonPath("$.signedIn").value(false));
    }

    @Test
    void unlockNeedsASignedInViewer() throws Exception {
        mvc.perform(csrfPost(mvc, "/api/auth/unlock", "10.3.1.1", unlockBody(ANSWER)))
                .andExpect(status().isUnauthorized());
        mvc.perform(csrfPost(mvc, "/api/auth/unlock", "10.3.1.1", unlockBody(ANSWER)).with(viewer()))
                .andExpect(status().isNoContent());
    }

    @Test
    void aWrongAnswerRecordsNoPass() throws Exception {
        MockHttpSession session = new MockHttpSession();
        mvc.perform(csrfPost(mvc, "/api/auth/unlock", "10.3.1.3", unlockBody("WrongAnswerXyz"))
                .with(signedIn(session))).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/experience").with(signedIn(session))).andExpect(status().isForbidden());
    }

    @Test
    void signingEveryoneOutEndsViewerSessionsEvenWithTheQuestionOff() throws Exception {
        questionRequired(false);
        MockHttpSession session = new MockHttpSession();
        mvc.perform(get("/api/experience").with(signedIn(session))).andExpect(status().isOk());
        settings.bumpViewerEpoch();
        clock.advance(Duration.ofSeconds(6)); // past the epoch cache
        mvc.perform(get("/api/experience").with(signedIn(session))).andExpect(status().isUnauthorized());
        assertThat(session.isInvalid()).isTrue();
        // The admin is not signed out by the epoch.
        mvc.perform(get("/api/experience").with(admin())).andExpect(status().isOk());
    }

    @Test
    void aStaleViewerSessionReportsSignedOut() throws Exception {
        MockHttpSession session = new MockHttpSession();
        mvc.perform(get("/api/auth/status").with(signedIn(session))).andExpect(jsonPath("$.signedIn").value(true));
        settings.bumpViewerEpoch();
        clock.advance(Duration.ofSeconds(6));
        mvc.perform(get("/api/auth/status").with(request -> {
            request.setSession(session); // the same (now ended) session, without re-stamping a login
            return org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors
                    .oidcLogin().authorities(new org.springframework.security.core.authority
                            .SimpleGrantedAuthority("ROLE_VIEWER")).postProcessRequest(request);
        })).andExpect(jsonPath("$.signedIn").value(false));
    }

    @Test
    void aSessionWithoutTheLoginStampIsNotAViewer() throws Exception {
        questionRequired(false);
        mvc.perform(get("/api/experience").with(org.springframework.security.test.web.servlet.request
                .SecurityMockMvcRequestPostProcessors.oidcLogin()
                .authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_VIEWER"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void theQuestionIsForSignedInViewersOnly() throws Exception {
        mvc.perform(get("/api/auth/question")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/question").with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.question").value("Test question?"));
    }

    @Test
    void statusSaysOnlyWhatTheAppNeedsAndNeverTheEmail() throws Exception {
        mvc.perform(get("/api/auth/status")).andExpect(status().isOk())
                .andExpect(jsonPath("$.signedIn").value(false))
                .andExpect(jsonPath("$.name").doesNotExist())
                .andExpect(jsonPath("$.admin").value(false))
                .andExpect(jsonPath("$.questionPassed").value(false));

        MockHttpSession session = new MockHttpSession();
        String body = mvc.perform(get("/api/auth/status").with(signedIn(session)))
                .andExpect(jsonPath("$.signedIn").value(true))
                .andExpect(jsonPath("$.name").value("Sample"))
                .andExpect(jsonPath("$.admin").value(false))
                .andExpect(jsonPath("$.questionRequired").value(true))
                .andExpect(jsonPath("$.questionPassed").value(false))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(body).doesNotContain("@").doesNotContain("email");

        mvc.perform(get("/api/auth/status").with(admin()))
                .andExpect(jsonPath("$.signedIn").value(true))
                .andExpect(jsonPath("$.admin").value(true))
                .andExpect(jsonPath("$.questionRequired").value(false));

        questionRequired(false);
        mvc.perform(get("/api/auth/status").with(signedIn(session)))
                .andExpect(jsonPath("$.questionRequired").value(false));
    }
}
