package com.ourstory.video;

import com.ourstory.auth.AdminGuard;
import com.ourstory.common.ApiException;
import com.ourstory.common.UlidGenerator;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Clock;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/media/clips/{id}/video (byte ranges) and /poster. ADMIN reads any ready clip; a VIEWER only one whose
 * chapter is published and open at this moment. Everything else is the same 404 as a missing id.
 */
@RestController
class ClipMediaController {

    private final VideoAccessPolicy policy;
    private final ClipRepository clips;
    private final ClipStorage storage;
    private final Clock clock;

    ClipMediaController(VideoAccessPolicy policy, ClipRepository clips, ClipStorage storage, Clock clock) {
        this.policy = policy;
        this.clips = clips;
        this.storage = storage;
        this.clock = clock;
    }

    @GetMapping("/api/media/clips/{id}/video")
    void video(@PathVariable String id, @RequestHeader(value = HttpHeaders.RANGE, required = false) String range,
            Authentication authentication, HttpServletResponse response) throws IOException {
        Path file = readable(id, authentication).flatMap(c -> storage.findVideo(c.id()))
                .orElseThrow(() -> ApiException.notFound("Video"));
        VideoMediaController.sendVideo(file, range, response);
    }

    @GetMapping("/api/media/clips/{id}/poster")
    void poster(@PathVariable String id, Authentication authentication, HttpServletResponse response)
            throws IOException {
        Clip clip = readable(id, authentication).orElseThrow(() -> ApiException.notFound("Video"));
        Path file = storage.findPoster(clip.id(), clip.posterType())
                .orElseThrow(() -> ApiException.notFound("Video"));
        VideoMediaController.sendPoster(file, clip.posterType(), response);
    }

    private Optional<Clip> readable(String id, Authentication authentication) {
        if (!policy.isAllowed(authentication)) {
            throw new AccessDeniedException("Media access denied");
        }
        if (!UlidGenerator.isValid(id)) {
            return Optional.empty();
        }
        boolean admin = authentication.getAuthorities().stream()
                .anyMatch(a -> AdminGuard.ROLE_ADMIN.equals(a.getAuthority()));
        return admin ? clips.findById(id).filter(c -> c.status() == Clip.Status.READY)
                : clips.findViewable(id, clock.instant());
    }
}
