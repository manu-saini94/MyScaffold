package com.ourstory.auth;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.authority.mapping.GrantedAuthoritiesMapper;
import org.springframework.security.oauth2.core.oidc.user.OidcUserAuthority;
import org.springframework.stereotype.Component;

/** Adds ROLE_VIEWER and/or ROLE_ADMIN after OIDC login, as {@link AllowlistGuard} decides from the ID-token claims. */
@Component
public class AdminAuthoritiesMapper implements GrantedAuthoritiesMapper {

    private final AllowlistGuard guard;

    public AdminAuthoritiesMapper(AllowlistGuard guard) {
        this.guard = guard;
    }

    @Override
    public Collection<? extends GrantedAuthority> mapAuthorities(Collection<? extends GrantedAuthority> authorities) {
        Set<GrantedAuthority> mapped = new LinkedHashSet<>(authorities);
        for (GrantedAuthority authority : authorities) {
            if (authority instanceof OidcUserAuthority oidc) {
                guard.rolesFor(oidc.getAttributes()).stream().sorted()
                        .forEach(role -> mapped.add(new SimpleGrantedAuthority(role)));
                break;
            }
        }
        return mapped;
    }
}
