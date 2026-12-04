package com.ourstory.auth;

import com.ourstory.common.ApiException;
import com.ourstory.settings.SettingsService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.net.URI;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The viewer session surface. GET /status is public and issues the CSRF token; the question and the unlock need a
 * signed-in Google viewer (security chain), and a correct answer is recorded on that server session.
 */
@RestController
@RequestMapping("/api/auth")
class ViewerAuthController {

    record QuestionResponse(String question) { }

    /** Only what the SPA needs; never the email. {@code name} is the Google given name, null when signed out. */
    record StatusResponse(boolean signedIn, String name, boolean admin, boolean questionRequired,
            boolean questionPassed) { }

    record UnlockRequest(@NotBlank @Size(max = AnswerNormalizer.MAX_LENGTH) String answer) { }

    private final SettingsService settings;
    private final UnlockService unlock;
    private final ViewerCookies cookies;
    private final QuestionGate gate;

    ViewerAuthController(SettingsService settings, UnlockService unlock, ViewerCookies cookies, QuestionGate gate) {
        this.settings = settings;
        this.unlock = unlock;
        this.cookies = cookies;
        this.gate = gate;
    }

    @GetMapping("/question")
    QuestionResponse question() {
        return settings.unlockQuestion()
                .filter(q -> settings.unlockConfigured())
                .map(QuestionResponse::new)
                .orElseThrow(ViewerAuthController::notConfigured);
    }

    @GetMapping("/status")
    StatusResponse status(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean admin = AllowlistGuard.hasRole(auth, AllowlistGuard.ROLE_ADMIN);
        boolean signedIn = admin || AllowlistGuard.hasRole(auth, AllowlistGuard.ROLE_VIEWER);
        String name = signedIn && auth.getPrincipal() instanceof OidcUser user ? user.getGivenName() : null;
        return new StatusResponse(signedIn, name, admin, !admin && gate.required(), gate.passed(request));
    }

    /** Signed-in Google viewers only (security chain); the old viewer cookie is never issued any more. */
    @PostMapping("/unlock")
    ResponseEntity<?> unlock(@Valid @RequestBody UnlockRequest body, HttpServletRequest request,
            Authentication authentication) {
        if (!(authentication instanceof OAuth2AuthenticationToken)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "not-signed-in", "Sign in with Google first.");
        }
        UnlockService.Outcome outcome = unlock.attempt(request.getRemoteAddr(), body.answer());
        return switch (outcome) {
            case UnlockService.Outcome.Success s -> {
                gate.recordPass(request);
                yield ResponseEntity.noContent().build();
            }
            case UnlockService.Outcome.Failure f -> failure(f.attemptsRemaining());
            case UnlockService.Outcome.RateLimited r -> rateLimited(r.retryAfter().toSeconds());
            case UnlockService.Outcome.NotConfigured n -> throw notConfigured();
        };
    }

    /** Clears a leftover os_viewer cookie from before Google sign-in. */
    @PostMapping("/lock")
    ResponseEntity<Void> lock() {
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookies.clearHeader()).build();
    }

    private static ResponseEntity<ProblemDetail> failure(int attemptsRemaining) {
        ProblemDetail pd = problem(HttpStatus.UNAUTHORIZED, "unlock-failed", "That is not the right answer.");
        pd.setProperty("attemptsRemaining", attemptsRemaining);
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(pd);
    }

    private static ResponseEntity<ProblemDetail> rateLimited(long retryAfterSeconds) {
        ProblemDetail pd = problem(HttpStatus.TOO_MANY_REQUESTS, "too-many-attempts",
                "Too many attempts. Please try again later.");
        pd.setProperty("retryAfterSeconds", retryAfterSeconds);
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, Long.toString(retryAfterSeconds)).body(pd);
    }

    private static ProblemDetail problem(HttpStatus status, String code, String detail) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(status, detail);
        pd.setTitle(status.getReasonPhrase());
        pd.setType(URI.create("urn:ourstory:problem:" + code));
        return pd;
    }

    private static ApiException notConfigured() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "unlock-not-configured",
                "Unlocking is not available right now.");
    }
}
