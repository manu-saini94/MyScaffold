package com.ourstory.auth;

import jakarta.servlet.Filter;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.core.Ordered;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;

/**
 * TEST ONLY, for real-Tomcat tests (no MockMvc oidcLogin there): a request carrying {@value #HEADER}: 1 arrives on a
 * server session that already holds a signed-in Google viewer, exactly what a real sign-in leaves behind.
 */
@TestConfiguration
class TestViewerSessionConfig {

    static final String HEADER = "X-Test-Viewer";

    @Bean
    FilterRegistrationBean<Filter> testViewerSession(ViewerEpoch epoch) {
        Filter filter = (request, response, chain) -> {
            HttpServletRequest http = (HttpServletRequest) request;
            if ("1".equals(http.getHeader(HEADER))) {
                OidcIdToken token = OidcIdToken.withTokenValue("t").subject("test-viewer").issuedAt(Instant.now())
                        .expiresAt(Instant.now().plusSeconds(600)).claim("email", "viewer@example.com").build();
                List<GrantedAuthority> roles = List.of(new SimpleGrantedAuthority(AllowlistGuard.ROLE_VIEWER));
                SecurityContext context = SecurityContextHolder.createEmptyContext();
                context.setAuthentication(new OAuth2AuthenticationToken(new DefaultOidcUser(roles, token), roles,
                        "google"));
                http.getSession().setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY,
                        context);
                http.getSession().setAttribute(QuestionGate.LOGIN_EPOCH, epoch.current());
            }
            chain.doFilter(request, response);
        };
        FilterRegistrationBean<Filter> registration = new FilterRegistrationBean<>(filter);
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE); // before Spring Security loads the session context
        return registration;
    }
}
