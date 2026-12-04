package com.ourstory.config;

import java.util.Set;

/**
 * Which GET paths are client-side (React Router) routes and therefore answered with index.html.
 * A client route is any path that does not start with a server-owned prefix and whose last segment has no dot
 * (no file extension). Used by both the resource resolver and the security rules so they cannot disagree.
 */
public final class SpaRoutes {

    /** First path segments owned by the server; never rewritten to index.html. */
    private static final Set<String> SERVER_PREFIXES =
            Set.of("api", "oauth2", "login", "logout", "actuator", "assets", "error");
    /** Exact paths that are client routes although their segment is a server prefix (/login/oauth2/** stays server). */
    private static final Set<String> CLIENT_EXACT = Set.of("login");

    private SpaRoutes() {
    }

    /** First path segments of client routes only the admin may load (ignoring case, as the client router does not). */
    private static final Set<String> ADMIN_ONLY = Set.of("playground");

    /**
     * True for a client route the admin alone may load: /playground and below, in ANY letter case, so /Playground
     * cannot slip past a case-sensitive rule into the public SPA fallback.
     *
     * @param path the path inside the application, no query string
     */
    public static boolean isAdminOnlyRoute(String path) {
        if (path == null) {
            return false;
        }
        String p = path.startsWith("/") ? path.substring(1) : path;
        int slash = p.indexOf('/');
        String first = slash < 0 ? p : p.substring(0, slash);
        return ADMIN_ONLY.contains(first.toLowerCase(java.util.Locale.ROOT));
    }

    /** @param path the path inside the application, with or without the leading slash, no query string. */
    public static boolean isClientRoute(String path) {
        if (path == null) {
            return false;
        }
        String p = path.startsWith("/") ? path.substring(1) : path;
        if (p.isEmpty() || p.length() > 200 || p.contains("//") || p.indexOf((char) 92) >= 0 || p.indexOf('%') >= 0) {
            return false;
        }
        if (CLIENT_EXACT.contains(p)) {
            return true;
        }
        int slash = p.indexOf('/');
        String first = slash < 0 ? p : p.substring(0, slash);
        if (SERVER_PREFIXES.contains(first.toLowerCase(java.util.Locale.ROOT))) {
            return false;
        }
        String last = p.substring(p.lastIndexOf('/') + 1);
        return !last.contains(".") && !p.contains("..");
    }
}
