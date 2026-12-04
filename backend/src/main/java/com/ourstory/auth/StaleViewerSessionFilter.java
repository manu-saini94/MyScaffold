package com.ourstory.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Ends a viewer session from an older viewer epoch ("sign out everyone", a new question or new answers): the session
 * is invalidated and the request continues anonymous, so the API answers 401 and /api/auth/status says signed out.
 * Must run before the anonymous filter.
 */
public final class StaleViewerSessionFilter extends OncePerRequestFilter {

    private final QuestionGate gate;

    public StaleViewerSessionFilter(QuestionGate gate) {
        this.gate = gate;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain chain) throws ServletException, IOException {
        if (gate.endIfStale(SecurityContextHolder.getContext().getAuthentication(), request)) {
            SecurityContextHolder.clearContext();
        }
        chain.doFilter(request, response);
    }
}
