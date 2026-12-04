package com.ourstory.auth;

import com.ourstory.config.OurStoryProperties;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * The single place that decides who may sign in with Google, by the OIDC email claim. email_verified must be
 * true; emails are compared trimmed and case-insensitively, and an email with any non-ASCII character never matches
 * (so Unicode case folding, such as the Kelvin sign lowercasing to "k", cannot make a lookalike match). An admin email (ADMIN_EMAILS, or the legacy
 * ADMIN_EMAIL) gets ROLE_ADMIN and ROLE_VIEWER; an allowed email (ALLOWED_EMAILS) gets ROLE_VIEWER; anyone else
 * gets nothing. Fails closed when both lists are empty.
 */
@Component
public class AllowlistGuard {

    public static final String ROLE_ADMIN = AdminGuard.ROLE_ADMIN;
    public static final String ROLE_VIEWER = ViewerAuthentication.ROLE_VIEWER;

    private final Set<String> admins;
    private final Set<String> viewers;

    public AllowlistGuard(OurStoryProperties props) {
        this.admins = normalized(props.effectiveAdminEmails());
        this.viewers = normalized(props.auth().allowedEmails());
    }

    /** @return the roles for these ID-token claims; empty for unverified, unlisted or missing emails */
    public Set<String> rolesFor(Map<String, Object> claims) {
        if (claims == null || !isTrue(claims.get("email_verified")) || !(claims.get("email") instanceof String raw)) {
            return Set.of();
        }
        // Checked on the raw claim: lowercasing first would already have folded the Kelvin sign into "k".
        String email = normalize(raw);
        if (email.isEmpty() || !raw.chars().allMatch(c -> c < 128)) {
            return Set.of();
        }
        if (admins.contains(email)) {
            return Set.of(ROLE_ADMIN, ROLE_VIEWER);
        }
        return viewers.contains(email) ? Set.of(ROLE_VIEWER) : Set.of();
    }

    public boolean isAdmin(Map<String, Object> claims) {
        return rolesFor(claims).contains(ROLE_ADMIN);
    }

    /** True when the authentication is authenticated and carries the role. The one role check everyone uses. */
    public static boolean hasRole(Authentication authentication, String role) {
        return authentication != null && authentication.isAuthenticated() && authentication.getAuthorities()
                .stream().anyMatch(a -> role.equals(a.getAuthority()));
    }

    private static Set<String> normalized(List<String> emails) {
        return emails == null ? Set.of() : emails.stream().filter(Objects::nonNull).map(AllowlistGuard::normalize)
                .filter(e -> !e.isEmpty()).collect(Collectors.toUnmodifiableSet());
    }

    private static String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static boolean isTrue(Object flag) {
        // Google sends a boolean; tolerate the string form but nothing else.
        return Boolean.TRUE.equals(flag) || (flag instanceof String s && "true".equalsIgnoreCase(s));
    }
}
