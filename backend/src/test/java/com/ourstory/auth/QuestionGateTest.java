package com.ourstory.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.ourstory.settings.SettingsService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;

class QuestionGateTest {

    private final SettingsService settings = mock(SettingsService.class);
    private final ViewerEpoch epoch = mock(ViewerEpoch.class);
    private final QuestionGate gate = new QuestionGate(settings, epoch);
    private final Authentication viewer = new TestingAuthenticationToken("v", "n/a", "ROLE_VIEWER");
    private final Authentication admin = new TestingAuthenticationToken("a", "n/a", "ROLE_ADMIN", "ROLE_VIEWER");

    @BeforeEach
    void epochSeven() {
        when(epoch.current()).thenReturn(7L);
    }

    private static MockHttpServletRequest onSession(MockHttpSession session) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setSession(session);
        return request;
    }

    @Test
    void theQuestionIsRequiredOnlyWhenSwitchedOnAndConfigured() {
        when(settings.requireQuestionAfterLogin()).thenReturn(true);
        when(settings.unlockConfigured()).thenReturn(true);
        assertThat(gate.required()).isTrue();
        when(settings.unlockConfigured()).thenReturn(false);
        assertThat(gate.required()).isFalse();
        when(settings.unlockConfigured()).thenReturn(true);
        when(settings.requireQuestionAfterLogin()).thenReturn(false);
        assertThat(gate.required()).isFalse();
    }

    @Test
    void everyLoginDropsAnEarlierPassAndOnlyViewersGetTheLoginStamp() {
        MockHttpSession session = new MockHttpSession();
        MockHttpServletRequest request = onSession(session);
        gate.recordPass(request);
        assertThat(gate.passed(onSession(session))).isTrue();

        gate.startSession(onSession(session), false);
        assertThat(gate.passed(onSession(session))).isFalse();
        assertThat(session.getAttribute(QuestionGate.LOGIN_EPOCH)).isNull();

        gate.startSession(onSession(session), true);
        assertThat(session.getAttribute(QuestionGate.LOGIN_EPOCH)).isEqualTo(7L);
    }

    @Test
    void aViewerSessionFromAnOlderEpochOrWithoutAStampIsEnded() {
        MockHttpSession current = new MockHttpSession();
        current.setAttribute(QuestionGate.LOGIN_EPOCH, 7L);
        assertThat(gate.endIfStale(viewer, onSession(current))).isFalse();
        assertThat(current.isInvalid()).isFalse();

        MockHttpSession old = new MockHttpSession();
        old.setAttribute(QuestionGate.LOGIN_EPOCH, 6L);
        assertThat(gate.endIfStale(viewer, onSession(old))).isTrue();
        assertThat(old.isInvalid()).isTrue();

        MockHttpSession unstamped = new MockHttpSession();
        assertThat(gate.endIfStale(viewer, onSession(unstamped))).isTrue();
        assertThat(gate.endIfStale(viewer, new MockHttpServletRequest())).isTrue();
    }

    @Test
    void theAdminAndAnonymousCallersAreNeverEndedByTheEpoch() {
        MockHttpSession old = new MockHttpSession();
        old.setAttribute(QuestionGate.LOGIN_EPOCH, 1L);
        assertThat(gate.endIfStale(admin, onSession(old))).isFalse();
        assertThat(gate.endIfStale(null, onSession(old))).isFalse();
        assertThat(old.isInvalid()).isFalse();
    }

    @Test
    void anUnreadableEpochCountsAsStale() {
        when(epoch.current()).thenThrow(new IllegalStateException("db down"));
        MockHttpSession session = new MockHttpSession();
        session.setAttribute(QuestionGate.LOGIN_EPOCH, 7L);
        assertThat(gate.endIfStale(viewer, onSession(session))).isTrue();
    }
}
