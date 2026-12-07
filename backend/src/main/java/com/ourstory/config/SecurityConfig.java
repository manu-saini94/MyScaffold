package com.ourstory.config;

import com.ourstory.auth.AdminAuthoritiesMapper;
import com.ourstory.auth.AdminLoginHandlers;
import com.ourstory.auth.AuthorizedClientCleaner;
import com.ourstory.auth.ClientCleanupLogoutHandler;
import com.ourstory.auth.QuestionGate;
import com.ourstory.auth.StaleViewerSessionFilter;
import com.ourstory.common.BodyLimitFilter;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.actuate.autoconfigure.security.servlet.EndpointRequest;
import org.springframework.boot.actuate.health.HealthEndpoint;
import org.springframework.boot.autoconfigure.security.servlet.PathRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.CsrfConfigurer;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.web.configurers.HeadersConfigurer;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.AnonymousAuthenticationFilter;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.authentication.www.BasicAuthenticationFilter;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * The single HTTP security policy. Deny by default: only the matchers below are reachable, everything else
 * is denied. CSRF is enforced on every non-safe method for every path (no exemptions).
 */
@Configuration
public class SecurityConfig {

    /** Everything the app serves is same-origin; no inline scripts (the theme pre-paint is /assets/theme-init.v3.js). */
    static final String CONTENT_SECURITY_POLICY = "default-src 'self'; img-src 'self' data:; media-src 'self' https:; style-src 'self'; "
            + "script-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
    static final String PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";

    @Bean
    SecurityFilterChain securityFilterChain(HttpSecurity http,
            ObjectProvider<ClientRegistrationRepository> clients,
            ObjectProvider<OAuth2AuthorizationRequestResolver> resolver,
            AdminAuthoritiesMapper authoritiesMapper,
            AuthorizedClientCleaner cleaner,
            OurStoryProperties props,
            QuestionGate questionGate,
            ObjectMapper mapper) throws Exception {
        http
            .authorizeHttpRequests(auth -> {
                auth.requestMatchers(EndpointRequest.to(HealthEndpoint.class)).permitAll();
                auth.requestMatchers(PathRequest.toStaticResources().atCommonLocations()).permitAll();
                auth.requestMatchers("/", "/index.html", "/assets/**").permitAll();
                // The playground is the admin's, its app shell included (its data is /api/admin/** in any case).
                // Matched ignoring case: /Playground must not fall through to the public SPA rule below.
                auth.requestMatchers(SecurityConfig::isAdminOnlySpaRequest).hasRole("ADMIN");
                // Client-side routes (/login, /private, /admin/**, /world/**, ...): GET/HEAD only; served as index.html.
                auth.requestMatchers(SecurityConfig::isSpaRouteRequest).permitAll();
                // OAuth2 redirect and callback, and the error page (all GET; state-checked by Spring).
                auth.requestMatchers("/oauth2/**", "/login/**", "/error").permitAll();
                // GET /status is public and issues the CSRF token; /lock only clears a leftover viewer cookie.
                auth.requestMatchers(HttpMethod.GET, "/api/auth/status").permitAll();
                auth.requestMatchers(HttpMethod.POST, "/api/auth/lock").permitAll();
                // The shared question is a second step: only a signed-in Google viewer sees and answers it.
                auth.requestMatchers(HttpMethod.GET, "/api/auth/question").hasRole("VIEWER");
                auth.requestMatchers(HttpMethod.POST, "/api/auth/unlock").hasRole("VIEWER");
                // Only the ADMIN role (verified email in ADMIN_EMAILS) may use the admin API.
                auth.requestMatchers("/api/admin/**").hasRole("ADMIN");
                // The admin, or a viewer who passed the question (or when it is switched off), may read the
                // experience, worlds and media.
                auth.requestMatchers("/api/experience", "/api/experience/**", "/api/worlds/**", "/api/media/**")
                        .access((authentication, context) -> new AuthorizationDecision(
                                questionGate.allows(authentication.get(), context.getRequest())));
                auth.anyRequest().denyAll();
            })
            // Anonymous callers get a plain 401 everywhere (no redirect to a login page, no loops).
            .exceptionHandling(ex -> ex.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            .csrf(this::configureCsrf)
            .headers(this::configureHeaders)
            .logout(logout -> logout
                .addLogoutHandler(new ClientCleanupLogoutHandler(cleaner))
                .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler()))
            .addFilterAfter(new CsrfCookieFilter(), BasicAuthenticationFilter.class)
            .addFilterBefore(new BodyLimitFilter(mapper), CsrfFilter.class)
            // A viewer session from an older viewer epoch ("sign out everyone") continues as anonymous: 401.
            .addFilterBefore(new StaleViewerSessionFilter(questionGate), AnonymousAuthenticationFilter.class);
        // The old os_viewer cookie (ViewerAuthenticationFilter) is deliberately NOT in the chain: Google sign-in is
        // the only way in.

        // Google login is enabled only when a client registration exists (GOOGLE_CLIENT_ID set). The login page is
        // the SPA's /login (so Spring renders no page of its own); outcomes go to /, /admin, /playground, /private
        // or /login?error.
        if (clients.getIfAvailable() != null) {
            http.oauth2Login(login -> {
                login.loginPage("/login");
                login.successHandler(AdminLoginHandlers.success(props.postLoginUrl(), cleaner, questionGate));
                login.failureHandler(AdminLoginHandlers.failure());
                login.userInfoEndpoint(info -> info.userAuthoritiesMapper(authoritiesMapper));
                OAuth2AuthorizationRequestResolver custom = resolver.getIfAvailable();
                if (custom != null) {
                    login.authorizationEndpoint(endpoint -> endpoint.authorizationRequestResolver(custom));
                }
            });
        }
        return http.build();
    }

    /** GET/HEAD of an extension-less, non-server path; anything else (POST, /api/**, files) is not matched. */
    static boolean isSpaRouteRequest(HttpServletRequest request) {
        return isGetOrHead(request) && SpaRoutes.isClientRoute(pathOf(request));
    }

    /** GET/HEAD of an admin-only client route (/playground in any letter case). */
    static boolean isAdminOnlySpaRequest(HttpServletRequest request) {
        return isGetOrHead(request) && SpaRoutes.isAdminOnlyRoute(pathOf(request));
    }

    private static boolean isGetOrHead(HttpServletRequest request) {
        String method = request.getMethod();
        return "GET".equals(method) || "HEAD".equals(method);
    }

    private static String pathOf(HttpServletRequest request) {
        String uri = request.getRequestURI();
        String context = request.getContextPath();
        return context != null && !context.isEmpty() && uri.startsWith(context) ? uri.substring(context.length()) : uri;
    }

    /**
     * Cookie token a SPA echoes in X-XSRF-TOKEN. Spring's default matcher is used: every POST/PUT/PATCH/DELETE
     * on every path (including /logout) needs the token. There are deliberately no exemptions; the OAuth2
     * redirect and callback are GETs.
     */
    private void configureCsrf(CsrfConfigurer<HttpSecurity> csrf) {
        CookieCsrfTokenRepository repository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        repository.setCookieCustomizer(cookie -> cookie.sameSite("Lax"));
        csrf.csrfTokenRepository(repository)
            // Plain (non-XOR) handler so the raw cookie value is accepted in the header.
            .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler());
    }

    private void configureHeaders(HeadersConfigurer<HttpSecurity> headers) {
        headers.contentSecurityPolicy(csp -> csp.policyDirectives(CONTENT_SECURITY_POLICY))
            .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
            .permissionsPolicyHeader(permissions -> permissions.policy(PERMISSIONS_POLICY));
    }

    /** Forces the deferred CSRF token to load so the XSRF-TOKEN cookie is issued on ordinary responses. */
    static final class CsrfCookieFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                FilterChain chain) throws ServletException, IOException {
            CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
            if (token != null) {
                token.getToken();
            }
            chain.doFilter(request, response);
        }
    }
}
