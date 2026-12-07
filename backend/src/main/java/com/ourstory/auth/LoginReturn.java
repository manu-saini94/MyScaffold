package com.ourstory.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.Map;

/**
 * Where a sign-in goes back to. A sign-in link may name its page with {@code ?from=}; only the names below are
 * known, and the session keeps the matching constant path, never anything the caller sent. Every sign-in start
 * replaces the marker and every outcome uses it up, so it cannot reach a later login.
 */
public final class LoginReturn {

    public static final String PARAMETER = "from";
    private static final Map<String, String> PAGES = Map.of("admin", "/admin", "playground", "/playground");
    private static final String SESSION_ATTRIBUTE = LoginReturn.class.getName() + ".path";

    private LoginReturn() {
    }

    /** At the start of a sign-in: remembers the page named by {@code marker}; null or unknown forgets any earlier one. */
    static void remember(HttpServletRequest request, String marker) {
        String path = marker == null ? null : PAGES.get(marker);
        if (path != null) {
            request.getSession().setAttribute(SESSION_ATTRIBUTE, path);
            return;
        }
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.removeAttribute(SESSION_ATTRIBUTE);
        }
    }

    /** At the end of a sign-in: the remembered path, or null; either way it is gone afterwards. */
    static String take(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) {
            return null;
        }
        String path = (String) session.getAttribute(SESSION_ATTRIBUTE);
        session.removeAttribute(SESSION_ATTRIBUTE);
        return path;
    }
}
