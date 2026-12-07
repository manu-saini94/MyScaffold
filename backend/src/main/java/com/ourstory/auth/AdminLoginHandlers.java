package com.ourstory.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.web.DefaultRedirectStrategy;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;

/**
 * OAuth2 login outcomes for the admin and the viewers. An account {@link AllowlistGuard} gave no role, or a non-admin
 * completing the Photos (google-picker) consent, is signed out again on the spot (session invalidated, stored Google
 * tokens removed) and sent to /private, so a stranger never lingers with a live session or refresh token. A viewer
 * keeps the session but no Google tokens (the app never calls Google for them). Idle limits depend on the role.
 * The admin lands on the post-login page, or on the page the sign-in started from ({@link LoginReturn}); the Photos
 * consent always returns to the admin UI.
 */
public final class AdminLoginHandlers {

    public static final String PRIVATE_URL = "/private";
    public static final String VIEWER_LANDING_URL = "/";
    /** The Photos consent is started from the import page, so it ends in the admin UI. */
    static final String PICKER_LANDING_URL = "/admin";
    public static final String FAILURE_URL = "/login?error";
    /** The admin can change everything, so their idle session is short; a viewer stays signed in for two weeks. */
    static final Duration ADMIN_IDLE = Duration.ofHours(12);
    static final Duration VIEWER_IDLE = Duration.ofDays(14);

    private static final Logger log = LoggerFactory.getLogger(AdminLoginHandlers.class);

    private AdminLoginHandlers() {
    }

    /** Admin: see {@link #adminLanding}. Viewer: the app. Anyone else: purge and go to /private. */
    public static AuthenticationSuccessHandler success(String postLoginUrl, AuthorizedClientCleaner cleaner,
            QuestionGate gate) {
        DefaultRedirectStrategy redirect = new DefaultRedirectStrategy();
        return (request, response, authentication) -> {
            String startedFrom = LoginReturn.take(request);
            if (AllowlistGuard.hasRole(authentication, AllowlistGuard.ROLE_ADMIN)) {
                gate.startSession(request, false);
                setIdle(request.getSession(false), ADMIN_IDLE);
                redirect.sendRedirect(request, response, adminLanding(authentication, startedFrom, postLoginUrl));
                return;
            }
            if (AllowlistGuard.hasRole(authentication, AllowlistGuard.ROLE_VIEWER) && !isPickerLogin(authentication)) {
                cleaner.removeFor(authentication);
                gate.startSession(request, true);
                setIdle(request.getSession(false), VIEWER_IDLE);
                redirect.sendRedirect(request, response, VIEWER_LANDING_URL);
                return;
            }
            reject(request, response, authentication, cleaner, redirect);
        };
    }

    /** Denied consent, a cancel or a failed code exchange: no session was created; back to the login screen. */
    public static AuthenticationFailureHandler failure() {
        DefaultRedirectStrategy redirect = new DefaultRedirectStrategy();
        return (request, response, exception) -> {
            LoginReturn.take(request);
            log.info("Google login failed: {}", exception.getClass().getSimpleName());
            redirect.sendRedirect(request, response, FAILURE_URL);
        };
    }

    private static String adminLanding(Authentication authentication, String startedFrom, String postLoginUrl) {
        if (isPickerLogin(authentication)) {
            return PICKER_LANDING_URL;
        }
        return startedFrom != null ? startedFrom : postLoginUrl;
    }

    private static void reject(HttpServletRequest request, HttpServletResponse response, Authentication authentication,
            AuthorizedClientCleaner cleaner, DefaultRedirectStrategy redirect) throws IOException {
        log.info("Google login rejected: the account is not on the allowlist (or not the admin for Photos)");
        cleaner.removeFor(authentication);
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        redirect.sendRedirect(request, response, PRIVATE_URL);
    }

    private static boolean isPickerLogin(Authentication authentication) {
        return authentication instanceof OAuth2AuthenticationToken token
                && GoogleAuthorizationRequestCustomizer.PICKER_REGISTRATION_ID.equals(
                        token.getAuthorizedClientRegistrationId());
    }

    private static void setIdle(HttpSession session, Duration idle) {
        if (session != null) {
            session.setMaxInactiveInterval((int) idle.toSeconds());
        }
    }
}
