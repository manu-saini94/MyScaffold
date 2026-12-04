package com.ourstory.auth;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2ParameterNames;

/**
 * "Try another account": when the sign-in link carries {@code ?switch}, the plain {@code google} login asks Google
 * to show its account chooser ({@code prompt=select_account}) instead of reusing the account already signed in.
 * Every other request, and the google-picker registration, pass through unchanged.
 */
public final class AccountSwitchAuthorizationRequestResolver implements OAuth2AuthorizationRequestResolver {

    public static final String SWITCH_PARAMETER = "switch";
    static final String LOGIN_REGISTRATION_ID = "google";

    private final OAuth2AuthorizationRequestResolver delegate;

    public AccountSwitchAuthorizationRequestResolver(OAuth2AuthorizationRequestResolver delegate) {
        this.delegate = delegate;
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
        return withSwitch(request, delegate.resolve(request));
    }

    @Override
    public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String clientRegistrationId) {
        return withSwitch(request, delegate.resolve(request, clientRegistrationId));
    }

    private static OAuth2AuthorizationRequest withSwitch(HttpServletRequest request,
            OAuth2AuthorizationRequest resolved) {
        if (resolved == null || request.getParameter(SWITCH_PARAMETER) == null
                || !LOGIN_REGISTRATION_ID.equals(resolved.getAttribute(OAuth2ParameterNames.REGISTRATION_ID))) {
            return resolved;
        }
        return OAuth2AuthorizationRequest.from(resolved)
                .additionalParameters(params -> params.put("prompt", "select_account")).build();
    }
}
