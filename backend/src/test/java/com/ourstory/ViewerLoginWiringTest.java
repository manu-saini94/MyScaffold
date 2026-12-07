package com.ourstory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Collection;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUserAuthority;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Google configured with ALLOWED_EMAILS=viewer@example.com and ADMIN_EMAILS=owner@example.com. Drives the mapper and
 * the success handler that the REAL oauth2Login filter uses: who gets which role, where each one lands, how long the
 * session lasts, and that /login is the SPA page rather than Spring's generated one.
 */
@SpringBootTest(properties = {
        "ourstory.google.client-id=fake-client-id",
        "ourstory.google.client-secret=fake-secret",
        "ourstory.auth.allowed-emails=viewer@example.com, Second@Example.com",
        "ourstory.auth.admin-emails=owner@example.com",
        "spring.datasource.url=jdbc:h2:mem:ourstory-viewer-login-test;DB_CLOSE_DELAY=-1"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ViewerLoginWiringTest {

    @Autowired ApplicationContext context;
    @Autowired MockMvc mvc;
    @Autowired com.ourstory.auth.QuestionGate gate;

    private Collection<? extends GrantedAuthority> authoritiesFor(Object email, Object verified) {
        return WiredMapper.from(context).mapAuthorities(List.of(WiredMapper.oidc(email, verified)));
    }

    private List<String> rolesFor(Object email, Object verified) {
        return authoritiesFor(email, verified).stream().map(GrantedAuthority::getAuthority).toList();
    }

    /** Runs the wired success handler for a login with these claims; returns the request it ran on. */
    private MockHttpServletRequest login(String email, boolean verified, MockHttpServletResponse response)
            throws Exception {
        return login(email, verified, response, new MockHttpSession());
    }

    private MockHttpServletRequest login(String email, boolean verified, MockHttpServletResponse response,
            MockHttpSession session) throws Exception {
        Collection<? extends GrantedAuthority> authorities = authoritiesFor(email, verified);
        OidcUserAuthority oidc = WiredMapper.oidc(email, verified);
        OAuth2AuthenticationToken token = new OAuth2AuthenticationToken(
                new DefaultOidcUser(authorities, oidc.getIdToken()), authorities, "google");
        AuthenticationSuccessHandler handler = (AuthenticationSuccessHandler) ReflectionTestUtils.getField(
                WiredMapper.loginFilter(context), "successHandler");
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setSession(session);
        handler.onAuthenticationSuccess(request, response, token);
        return request;
    }

    @Test
    void anAllowedEmailGetsTheViewerRoleOnly() {
        assertThat(rolesFor("viewer@example.com", true)).contains("ROLE_VIEWER").doesNotContain("ROLE_ADMIN");
        assertThat(rolesFor("second@example.com", true)).contains("ROLE_VIEWER");
    }

    @Test
    void anAdminEmailGetsAdminAndViewer() {
        assertThat(rolesFor("Owner@Example.com", true)).contains("ROLE_ADMIN", "ROLE_VIEWER");
    }

    @Test
    void unlistedOrUnverifiedEmailsGetNoRole() {
        for (List<Object> claims : List.<List<Object>>of(List.of("stranger@example.com", true),
                List.of("viewer@example.com", false), List.of("owner@example.com", "false"))) {
            assertThat(rolesFor(claims.get(0), claims.get(1))).as(claims.toString())
                    .doesNotContain("ROLE_VIEWER", "ROLE_ADMIN");
        }
    }

    @Test
    void aViewerLandsInTheAppWithAFourteenDaySession() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockHttpServletRequest request = login("viewer@example.com", true, response);
        assertThat(response.getRedirectedUrl()).isEqualTo("/");
        assertThat(request.getSession(false).getMaxInactiveInterval()).isEqualTo(14 * 24 * 3600);
    }

    @Test
    void aNewLoginNeverInheritsAQuestionPassFromTheSameBrowser() throws Exception {
        MockHttpSession session = new MockHttpSession();
        MockHttpServletRequest earlier = new MockHttpServletRequest();
        earlier.setSession(session);
        gate.recordPass(earlier);
        assertThat(gate.passed(earlier)).isTrue();
        MockHttpServletRequest request = login("second@example.com", true, new MockHttpServletResponse(), session);
        assertThat(gate.passed(request)).isFalse();
    }

    @Test
    void theAdminLandsOnTheHomePageWithATwelveHourSession() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockHttpServletRequest request = login("owner@example.com", true, response);
        assertThat(response.getRedirectedUrl()).isEqualTo("/");
        assertThat(request.getSession(false).getMaxInactiveInterval()).isEqualTo(12 * 3600);
    }

    /** A sign-in start through the real redirect filter. */
    private void startSignIn(MockHttpSession session, String registrationId, String from) throws Exception {
        var start = get("/oauth2/authorization/" + registrationId).session(session);
        mvc.perform(from == null ? start : start.param("from", from)).andExpect(status().isFound());
    }

    private String adminLanding(MockHttpSession session) throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        login("owner@example.com", true, response, session);
        return response.getRedirectedUrl();
    }

    @Test
    void theFromMarkerOfTheRealSignInRequestBringsTheAdminBackToAnAllowlistedPageOnly() throws Exception {
        String[][] cases = {{"admin", "/admin"}, {"playground", "/playground"}, {"https://evil.example", "/"},
                {"//evil.example", "/"}, {"/admin", "/"}};
        for (String[] c : cases) {
            MockHttpSession session = new MockHttpSession();
            startSignIn(session, "google", c[0]);
            assertThat(adminLanding(session)).as(c[0]).isEqualTo(c[1]);
        }
    }

    @Test
    void aNewSignInRequestReplacesTheEarlierMarker() throws Exception {
        MockHttpSession session = new MockHttpSession();
        startSignIn(session, "google", "admin");
        startSignIn(session, "google", null);
        assertThat(adminLanding(session)).isEqualTo("/");

        startSignIn(session, "google", "admin");
        startSignIn(session, "google-picker", "playground"); // only the plain login may name a page
        assertThat(adminLanding(session)).isEqualTo("/");
    }

    @Test
    void anUnlistedOrUnverifiedAccountIsSignedOutAndSentToPrivate() throws Exception {
        for (String email : new String[] {"stranger@example.com", "viewer@example.com"}) {
            boolean verified = !"viewer@example.com".equals(email);
            MockHttpServletResponse response = new MockHttpServletResponse();
            MockHttpSession session = (MockHttpSession) login(email, verified, response).getSession(false);
            assertThat(response.getRedirectedUrl()).as(email).isEqualTo("/private");
            assertThat(session == null || session.isInvalid()).as(email).isTrue();
        }
    }

    @Test
    void aFailedOrCancelledGoogleCallbackGoesBackToLogin() throws Exception {
        mvc.perform(get("/login/oauth2/code/google").param("error", "access_denied").param("state", "x"))
                .andExpect(status().isFound()).andExpect(redirectedUrl("/login?error"));
        mvc.perform(get("/login/oauth2/code/google").param("code", "c").param("state", "unknown"))
                .andExpect(status().isFound()).andExpect(redirectedUrl("/login?error"));
    }

    @Test
    void loginAndPrivateAreTheSpaPagesNotSpringsGeneratedOnes() throws Exception {
        for (String path : new String[] {"/login", "/private"}) {
            mvc.perform(get(path)).andExpect(status().isOk())
                    .andExpect(content().string(org.hamcrest.Matchers.containsString("spa-test-index")));
        }
    }

    @Test
    void anonymousApiCallsStill401InsteadOfRedirectingToTheLoginPage() throws Exception {
        mvc.perform(get("/api/experience")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/me")).andExpect(status().isUnauthorized());
    }
}
