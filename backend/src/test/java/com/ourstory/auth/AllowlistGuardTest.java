package com.ourstory.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.ourstory.TestSupport;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class AllowlistGuardTest {

    private static AllowlistGuard guard(List<String> allowed, List<String> admins) {
        return new AllowlistGuard(TestSupport.authProps(allowed, admins, null));
    }

    private static Map<String, Object> claims(Object email, Object verified) {
        Map<String, Object> claims = new HashMap<>();
        claims.put("email", email);
        claims.put("email_verified", verified);
        return claims;
    }

    @Test
    void aVerifiedAllowedEmailIsAViewerOnly() {
        assertThat(guard(List.of("viewer@example.com"), List.of("owner@example.com"))
                .rolesFor(claims("viewer@example.com", true)))
                .containsExactly(AllowlistGuard.ROLE_VIEWER);
    }

    @Test
    void aVerifiedAdminEmailIsAdminAndViewer() {
        assertThat(guard(List.of(), List.of("owner@example.com")).rolesFor(claims("owner@example.com", "true")))
                .containsExactlyInAnyOrder(AllowlistGuard.ROLE_ADMIN, AllowlistGuard.ROLE_VIEWER);
    }

    @Test
    void unverifiedOrMissingVerificationGetsNothing() {
        AllowlistGuard guard = guard(List.of("viewer@example.com"), List.of("owner@example.com"));
        for (Object flag : new Object[] {false, null, "false", "yes", 1}) {
            assertThat(guard.rolesFor(claims("viewer@example.com", flag))).as("viewer %s", flag).isEmpty();
            assertThat(guard.rolesFor(claims("owner@example.com", flag))).as("admin %s", flag).isEmpty();
        }
    }

    @Test
    void emailsAreComparedTrimmedAndCaseInsensitively() {
        AllowlistGuard guard = guard(List.of("  Viewer@Example.com "), List.of(" OWNER@example.COM"));
        assertThat(guard.rolesFor(claims(" viewer@EXAMPLE.com  ", true))).containsExactly(AllowlistGuard.ROLE_VIEWER);
        assertThat(guard.rolesFor(claims("owner@example.com", true))).contains(AllowlistGuard.ROLE_ADMIN);
    }

    @Test
    void lookalikesAndStrangersGetNothing() {
        AllowlistGuard guard = guard(List.of("viewer@example.com"), List.of("owner@example.com"));
        for (Object email : new Object[] {"stranger@example.com", "viewer+x@example.com", "v.iewer@example.com",
                "viewer@example.com.evil.io", "", " ", null, 42}) {
            assertThat(guard.rolesFor(claims(email, true))).as(String.valueOf(email)).isEmpty();
        }
        assertThat(guard.rolesFor(null)).isEmpty();
    }

    @Test
    void anEmailWithAnyNonAsciiCharacterNeverMatches() {
        // U+212A KELVIN SIGN lowercases to "k", so without the ASCII rule it would match kelvin@example.com.
        AllowlistGuard guard = guard(List.of("kelvin@example.com"), List.of("owner@example.com"));
        assertThat("\u212Aelvin@example.com".toLowerCase(java.util.Locale.ROOT)).isEqualTo("kelvin@example.com");
        assertThat(guard.rolesFor(claims("\u212Aelvin@example.com", true))).isEmpty();
        assertThat(guard.rolesFor(claims("owner@\u0435xample.com", true))).isEmpty();
        assertThat(guard.rolesFor(claims("kelvin@example.com", true))).containsExactly(AllowlistGuard.ROLE_VIEWER);
    }

    @Test
    void emptyListsFailClosed() {
        AllowlistGuard guard = guard(List.of(), List.of());
        for (String email : new String[] {"viewer@example.com", "owner@example.com", ""}) {
            assertThat(guard.rolesFor(claims(email, true))).as(email).isEmpty();
        }
        AllowlistGuard blanks = guard(List.of("", "  "), List.of(" "));
        assertThat(blanks.rolesFor(claims("", true))).isEmpty();
        assertThat(blanks.rolesFor(claims(" ", true))).isEmpty();
    }

    @Test
    void theLegacyAdminEmailCountsOnlyWhenAdminEmailsIsEmpty() {
        AllowlistGuard legacy = new AllowlistGuard(TestSupport.authProps(List.of(), List.of(), "owner@example.com"));
        assertThat(legacy.rolesFor(claims("owner@example.com", true))).contains(AllowlistGuard.ROLE_ADMIN);
        AllowlistGuard both = new AllowlistGuard(
                TestSupport.authProps(List.of(), List.of("you@example.com"), "owner@example.com"));
        assertThat(both.rolesFor(claims("you@example.com", true))).contains(AllowlistGuard.ROLE_ADMIN);
        assertThat(both.rolesFor(claims("owner@example.com", true))).isEmpty();
    }
}
