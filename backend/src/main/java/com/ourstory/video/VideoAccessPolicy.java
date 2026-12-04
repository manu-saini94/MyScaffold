package com.ourstory.video;

import com.ourstory.auth.AdminGuard;
import com.ourstory.auth.ViewerAuthentication;
import java.time.Clock;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

/**
 * ADMIN may read any video and poster. A VIEWER only one that a PUBLISHED chapter open right now shows, as its own
 * wallpaper or through its theme's live background; never one only a locked chapter uses. The clock is read on every
 * call, so a chapter opening or closing by time is honoured at once.
 */
@Component
class VideoAccessPolicy {

    private final WallpaperVideoRepository videos;
    private final Clock clock;

    VideoAccessPolicy(WallpaperVideoRepository videos, Clock clock) {
        this.videos = videos;
        this.clock = clock;
    }

    boolean isAllowed(Authentication authentication) {
        return has(authentication, ViewerAuthentication.ROLE_VIEWER) || has(authentication, AdminGuard.ROLE_ADMIN);
    }

    boolean canRead(Authentication authentication, String videoId) {
        if (has(authentication, AdminGuard.ROLE_ADMIN)) {
            return true;
        }
        return has(authentication, ViewerAuthentication.ROLE_VIEWER)
                && videos.isShownInOpenChapter(videoId, clock.instant());
    }

    private static boolean has(Authentication authentication, String role) {
        return authentication != null && authentication.isAuthenticated()
                && authentication.getAuthorities().stream().anyMatch(a -> role.equals(a.getAuthority()));
    }
}
