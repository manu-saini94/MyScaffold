package com.ourstory.auth;

import com.ourstory.settings.SettingsService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * Viewer session state on the server session, all stamped with the viewer epoch:
 * <ul>
 *   <li>the login stamp: a viewer session from an older epoch is over ("sign out everyone", a new question or new
 *       answers), whether or not the question is required;</li>
 *   <li>the question pass: the optional second step after Google sign-in.</li>
 * </ul>
 * The admin is never signed out by the epoch and never needs the question.
 */
@Component
public class QuestionGate {

    /** Viewer epoch at Google sign-in. Public so tests can seed a signed-in session. */
    public static final String LOGIN_EPOCH = QuestionGate.class.getName() + ".loginEpoch";
    static final String PASSED_EPOCH = QuestionGate.class.getName() + ".passedEpoch";
    private static final Logger log = LoggerFactory.getLogger(QuestionGate.class);

    private final SettingsService settings;
    private final ViewerEpoch epoch;

    public QuestionGate(SettingsService settings, ViewerEpoch epoch) {
        this.settings = settings;
        this.epoch = epoch;
    }

    /** ADMIN always; VIEWER once the question is passed on this session, or when it is not required. */
    public boolean allows(Authentication authentication, HttpServletRequest request) {
        if (AllowlistGuard.hasRole(authentication, AllowlistGuard.ROLE_ADMIN)) {
            return true;
        }
        // The pass is checked first: it needs no database read (the epoch is cached).
        return AllowlistGuard.hasRole(authentication, AllowlistGuard.ROLE_VIEWER) && (passed(request) || !required());
    }

    /** On only when the admin left it on AND a question with answers exists (else nobody could ever pass). */
    public boolean required() {
        return settings.requireQuestionAfterLogin() && settings.unlockConfigured();
    }

    public boolean passed(HttpServletRequest request) {
        return matchesEpoch(request.getSession(false), PASSED_EPOCH);
    }

    /** Called on every successful Google login: no pass carries over; a viewer session gets the login stamp. */
    public void startSession(HttpServletRequest request, boolean viewerOnly) {
        HttpSession session = request.getSession();
        session.removeAttribute(PASSED_EPOCH);
        if (viewerOnly) {
            session.setAttribute(LOGIN_EPOCH, epoch.current());
        }
    }

    /**
     * True when this is a viewer (not admin) session from an older epoch, or without a login stamp. The caller ends
     * it: the session is invalidated here.
     */
    public boolean endIfStale(Authentication authentication, HttpServletRequest request) {
        if (!AllowlistGuard.hasRole(authentication, AllowlistGuard.ROLE_VIEWER)
                || AllowlistGuard.hasRole(authentication, AllowlistGuard.ROLE_ADMIN)) {
            return false;
        }
        HttpSession session = request.getSession(false);
        if (matchesEpoch(session, LOGIN_EPOCH)) {
            return false;
        }
        if (session != null) {
            session.invalidate();
        }
        return true;
    }

    /** Records the pass and rotates the session id, as for any privilege change. */
    public void recordPass(HttpServletRequest request) {
        request.getSession().setAttribute(PASSED_EPOCH, epoch.current());
        request.changeSessionId();
    }

    private boolean matchesEpoch(HttpSession session, String attribute) {
        if (session == null || !(session.getAttribute(attribute) instanceof Long stamp)) {
            return false;
        }
        try {
            return stamp == epoch.current();
        } catch (RuntimeException e) {
            log.warn("Could not read the viewer epoch; treating the viewer session as stale ({})",
                    e.getClass().getSimpleName());
            return false;
        }
    }
}
