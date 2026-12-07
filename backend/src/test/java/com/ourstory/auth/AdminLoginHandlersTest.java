package com.ourstory.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.InMemoryOAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;

class AdminLoginHandlersTest {

    private OAuth2AuthorizedClientService service;
    private AuthorizedClientCleaner cleaner;
    private ClientRegistration google;
    private ClientRegistration picker;
    private QuestionGate gate;

    private static ClientRegistration registration(String id) {
        return ClientRegistration.withRegistrationId(id).clientId("c")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("http://x").authorizationUri("http://a").tokenUri("http://t").build();
    }

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        google = registration("google");
        picker = registration("google-picker");
        service = new InMemoryOAuth2AuthorizedClientService(new InMemoryClientRegistrationRepository(google, picker));
        ObjectProvider<OAuth2AuthorizedClientService> provider = org.mockito.Mockito.mock(ObjectProvider.class);
        org.mockito.Mockito.when(provider.getIfAvailable()).thenReturn(service);
        cleaner = new AuthorizedClientCleaner(provider);
        gate = org.mockito.Mockito.mock(QuestionGate.class);
        SecurityContextHolder.clearContext();
    }

    private void storeTokensFor(String name) {
        OAuth2AccessToken token = new OAuth2AccessToken(OAuth2AccessToken.TokenType.BEARER, "t", Instant.now(),
                Instant.now().plusSeconds(60));
        Authentication principal = new TestingAuthenticationToken(name, "n/a");
        service.saveAuthorizedClient(new OAuth2AuthorizedClient(google, name, token), principal);
        service.saveAuthorizedClient(new OAuth2AuthorizedClient(picker, name, token), principal);
    }

    private boolean hasTokens(String name) {
        return service.loadAuthorizedClient("google", name) != null
                || service.loadAuthorizedClient("google-picker", name) != null;
    }

    @Test
    void adminLandsOnTheHomePageAndKeepsTheirSessionAndTokens() throws Exception {
        storeTokensFor("admin-sub");
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);
        MockHttpServletResponse response = new MockHttpServletResponse();
        Authentication admin = new TestingAuthenticationToken("admin-sub", "n/a", "ROLE_ADMIN");
        AdminLoginHandlers.success("/", cleaner, gate).onAuthenticationSuccess(request, response, admin);
        assertThat(response.getRedirectedUrl()).isEqualTo("/");
        assertThat(session.isInvalid()).isFalse();
        assertThat(session.getMaxInactiveInterval()).isEqualTo(12 * 3600);
        assertThat(hasTokens("admin-sub")).isTrue();
        org.mockito.Mockito.verify(gate).startSession(request, false); // no pass carries over; no login stamp
    }

    @Test
    void anAdminWhoIsAlsoAViewerStillGetsTheShorterAdminSession() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);
        Authentication admin = new TestingAuthenticationToken("admin-sub", "n/a", "ROLE_ADMIN", "ROLE_VIEWER");
        AdminLoginHandlers.success("/", cleaner, gate).onAuthenticationSuccess(request, new MockHttpServletResponse(),
                admin);
        assertThat(session.getMaxInactiveInterval()).isEqualTo(12 * 3600);
    }

    @Test
    void viewerIsSentIntoTheAppWithAFourteenDaySession() throws Exception {
        storeTokensFor("viewer-sub");
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);
        MockHttpServletResponse response = new MockHttpServletResponse();
        Authentication viewer = new TestingAuthenticationToken("viewer-sub", "n/a", "OIDC_USER", "ROLE_VIEWER");
        AdminLoginHandlers.success("/", cleaner, gate).onAuthenticationSuccess(request, response, viewer);
        assertThat(response.getRedirectedUrl()).isEqualTo("/");
        assertThat(session.isInvalid()).isFalse();
        assertThat(session.getMaxInactiveInterval()).isEqualTo(14 * 24 * 3600);
        assertThat(hasTokens("viewer-sub")).isFalse(); // viewers never need Google tokens
        org.mockito.Mockito.verify(gate).startSession(request, true);
    }

    @Test
    void aViewerCompletingThePhotosConsentIsTreatedLikeARejectedAccount() throws Exception {
        storeTokensFor("viewer-sub");
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);
        MockHttpServletResponse response = new MockHttpServletResponse();
        var authorities = List.of(new SimpleGrantedAuthority("ROLE_VIEWER"));
        var token = new OAuth2AuthenticationToken(
                new DefaultOAuth2User(authorities, Map.of("sub", "viewer-sub"), "sub"),
                authorities, "google-picker");
        AdminLoginHandlers.success("/", cleaner, gate).onAuthenticationSuccess(request, response, token);
        assertThat(response.getRedirectedUrl()).isEqualTo("/private");
        assertThat(session.isInvalid()).isTrue();
        assertThat(hasTokens("viewer-sub")).isFalse();
        org.mockito.Mockito.verifyNoInteractions(gate);
    }

    private static OAuth2AuthenticationToken login(String registrationId, String role) {
        var authorities = List.of(new SimpleGrantedAuthority(role));
        return new OAuth2AuthenticationToken(
                new DefaultOAuth2User(authorities, Map.of("sub", "someone-sub"), "sub"), authorities, registrationId);
    }

    /** The callback request of a sign-in that was started on this session with {@code ?from=marker}. */
    private static MockHttpServletRequest startedFrom(MockHttpSession session, String marker) {
        MockHttpServletRequest start = new MockHttpServletRequest();
        start.setSession(session);
        LoginReturn.remember(start, marker);
        MockHttpServletRequest callback = new MockHttpServletRequest();
        callback.setSession(session);
        return callback;
    }

    private String landing(MockHttpServletRequest request, Authentication authentication) throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        AdminLoginHandlers.success("/", cleaner, gate).onAuthenticationSuccess(request, response, authentication);
        return response.getRedirectedUrl();
    }

    @Test
    void thePhotosConsentReturnsTheAdminToTheAdmin() throws Exception {
        assertThat(landing(new MockHttpServletRequest(), login("google-picker", "ROLE_ADMIN"))).isEqualTo("/admin");
    }

    @Test
    void aSignInStartedOnAnAllowlistedPageReturnsThereOnce() throws Exception {
        for (String page : new String[] {"admin", "playground"}) {
            MockHttpServletRequest request = startedFrom(new MockHttpSession(), page);
            assertThat(landing(request, login("google", "ROLE_ADMIN"))).isEqualTo("/" + page);
            assertThat(landing(request, login("google", "ROLE_ADMIN"))).isEqualTo("/"); // used up
        }
    }

    @Test
    void aMarkerOutsideTheAllowlistIsNeverFollowed() throws Exception {
        for (String bad : new String[] {"", "Admin", "/admin", "//evil.example", "https://evil.example",
                "admin/../x", "settings"}) {
            MockHttpServletRequest request = startedFrom(new MockHttpSession(), bad);
            assertThat(landing(request, login("google", "ROLE_ADMIN"))).as(bad).isEqualTo("/");
        }
    }

    @Test
    void aLaterSignInWithoutAMarkerForgetsTheEarlierOne() throws Exception {
        MockHttpSession session = new MockHttpSession();
        startedFrom(session, "admin"); // abandoned at Google
        assertThat(landing(startedFrom(session, null), login("google", "ROLE_ADMIN"))).isEqualTo("/");
    }

    @Test
    void aViewerGoesHomeWhateverTheMarkerSaysAndTheMarkerIsDropped() throws Exception {
        MockHttpServletRequest request = startedFrom(new MockHttpSession(), "admin");
        assertThat(landing(request, login("google", "ROLE_VIEWER"))).isEqualTo("/");
        assertThat(landing(request, login("google", "ROLE_ADMIN"))).isEqualTo("/");
    }

    @Test
    void aFailedLoginDropsTheMarker() throws Exception {
        MockHttpServletRequest request = startedFrom(new MockHttpSession(), "playground");
        AdminLoginHandlers.failure().onAuthenticationFailure(request, new MockHttpServletResponse(),
                new OAuth2AuthenticationException(new OAuth2Error("access_denied")));
        assertThat(landing(request, login("google", "ROLE_ADMIN"))).isEqualTo("/");
    }

    @Test
    void anAccountWithNoRoleIsSignedOutPurgedAndSentToThePrivatePage() throws Exception {
        storeTokensFor("stranger-sub");
        MockHttpServletRequest request = new MockHttpServletRequest();
        MockHttpSession session = new MockHttpSession();
        request.setSession(session);
        MockHttpServletResponse response = new MockHttpServletResponse();
        Authentication stranger = new TestingAuthenticationToken("stranger-sub", "n/a", "OIDC_USER");
        SecurityContextHolder.getContext().setAuthentication(stranger);

        AdminLoginHandlers.success("/", cleaner, gate).onAuthenticationSuccess(request, response, stranger);

        assertThat(response.getRedirectedUrl()).isEqualTo("/private");
        assertThat(session.isInvalid()).isTrue();
        assertThat(hasTokens("stranger-sub")).isFalse();
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void anAccountWithNoRoleAndNoSessionIsStillPurged() throws Exception {
        storeTokensFor("stranger-sub");
        MockHttpServletResponse response = new MockHttpServletResponse();
        Authentication stranger = new TestingAuthenticationToken("stranger-sub", "n/a");
        AdminLoginHandlers.success("/x", cleaner, gate).onAuthenticationSuccess(new MockHttpServletRequest(), response,
                stranger);
        assertThat(response.getRedirectedUrl()).isEqualTo("/private");
        assertThat(hasTokens("stranger-sub")).isFalse();
    }

    @Test
    void failedOrCancelledLoginsGoBackToTheLoginPageWithoutDetails() throws Exception {
        MockHttpServletResponse response = new MockHttpServletResponse();
        AdminLoginHandlers.failure().onAuthenticationFailure(new MockHttpServletRequest(), response,
                new OAuth2AuthenticationException(new OAuth2Error("access_denied", "secret detail", null)));
        assertThat(response.getRedirectedUrl()).isEqualTo("/login?error");
        assertThat(response.getContentAsString()).doesNotContain("secret detail");
    }

    @Test
    void cleanerAndLogoutHandlerRemoveBothRegistrationsAndTolerateNothingToDo() {
        storeTokensFor("u1");
        storeTokensFor("u2");
        new ClientCleanupLogoutHandler(cleaner).logout(new MockHttpServletRequest(), new MockHttpServletResponse(),
                new TestingAuthenticationToken("u1", "n/a"));
        assertThat(hasTokens("u1")).isFalse();
        assertThat(hasTokens("u2")).isTrue();
        cleaner.removeFor(null);
        new ClientCleanupLogoutHandler(cleaner).logout(new MockHttpServletRequest(), new MockHttpServletResponse(),
                null);

        @SuppressWarnings("unchecked")
        ObjectProvider<OAuth2AuthorizedClientService> none = org.mockito.Mockito.mock(ObjectProvider.class);
        new AuthorizedClientCleaner(none).removeFor(new TestingAuthenticationToken("u2", "n/a"));
        assertThat(hasTokens("u2")).isTrue(); // no service configured: nothing happens, no exception
        assertThat(List.of(new SimpleGrantedAuthority("x"))).hasSize(1);
    }
}
