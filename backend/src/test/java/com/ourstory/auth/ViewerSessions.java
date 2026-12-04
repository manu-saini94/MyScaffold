package com.ourstory.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.context.support.WebApplicationContextUtils;

/**
 * TEST ONLY: what a real Google viewer sign-in leaves on the server session (the login stamp from
 * {@link QuestionGate#startSession}), for tests that fake the sign-in. A session that already has a stamp keeps it,
 * so a later epoch bump makes it stale exactly as in production.
 */
public final class ViewerSessions {

    private ViewerSessions() {
    }

    public static void stampLogin(HttpServletRequest request) {
        HttpSession session = request.getSession();
        if (session.getAttribute(QuestionGate.LOGIN_EPOCH) == null) {
            long epoch = WebApplicationContextUtils.getRequiredWebApplicationContext(request.getServletContext())
                    .getBean(ViewerEpoch.class).current();
            session.setAttribute(QuestionGate.LOGIN_EPOCH, epoch);
        }
    }
}
