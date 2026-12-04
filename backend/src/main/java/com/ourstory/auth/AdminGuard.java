package com.ourstory.auth;

import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Who is the admin: the verified OIDC email must be in ADMIN_EMAILS (or equal the legacy ADMIN_EMAIL), compared
 * case-insensitively. Delegates to {@link AllowlistGuard}, so both always agree. Fails closed when no admin is set.
 */
@Component
public class AdminGuard {

    public static final String ROLE_ADMIN = "ROLE_ADMIN";

    private final AllowlistGuard allowlist;

    public AdminGuard(AllowlistGuard allowlist) {
        this.allowlist = allowlist;
    }

    public boolean isAdmin(Map<String, Object> claims) {
        return allowlist.isAdmin(claims);
    }
}
