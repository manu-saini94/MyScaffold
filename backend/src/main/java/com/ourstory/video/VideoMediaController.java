package com.ourstory.video;

import com.ourstory.common.ApiException;
import com.ourstory.common.UlidGenerator;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.channels.Channels;
import java.nio.channels.FileChannel;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Optional;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/media/{id}/video (single byte ranges: 206, or 416 past the end) and /api/media/{id}/poster. The type is the
 * server's ({@code video/mp4}, the poster's checked type), never sniffed; private caching only. Anything the caller may
 * not read answers exactly like a missing id (404), so nothing says whether it exists.
 */
@RestController
class VideoMediaController {

    private static final String VIDEO_CACHE = CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable()
            .getHeaderValue();
    private static final String POSTER_CACHE = CacheControl.maxAge(Duration.ofMinutes(5)).cachePrivate()
            .getHeaderValue();
    private static final int BUFFER = 64 * 1024;

    private final VideoAccessPolicy policy;
    private final WallpaperVideoRepository videos;
    private final VideoStorage storage;

    VideoMediaController(VideoAccessPolicy policy, WallpaperVideoRepository videos, VideoStorage storage) {
        this.policy = policy;
        this.videos = videos;
        this.storage = storage;
    }

    @GetMapping("/api/media/{id}/video")
    void video(@PathVariable String id, @RequestHeader(value = HttpHeaders.RANGE, required = false) String range,
            Authentication authentication, HttpServletResponse response) throws IOException {
        Path file = readable(id, authentication).flatMap(v -> storage.findVideo(v.id()))
                .orElseThrow(() -> ApiException.notFound("Video"));
        sendVideo(file, range, response);
    }

    /** The file as video/mp4, whole or the one range asked for. */
    static void sendVideo(Path file, String range, HttpServletResponse response) throws IOException {
        long size = Files.size(file);
        ByteRange r = ByteRange.parse(range, size);
        response.setHeader(HttpHeaders.ACCEPT_RANGES, "bytes");
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader(HttpHeaders.CACHE_CONTROL, VIDEO_CACHE);
        if (r == ByteRange.UNSATISFIABLE) {
            response.setStatus(HttpStatus.REQUESTED_RANGE_NOT_SATISFIABLE.value());
            response.setHeader(HttpHeaders.CONTENT_RANGE, "bytes */" + size);
            return;
        }
        ByteRange part = r == ByteRange.WHOLE ? new ByteRange(0, size - 1) : r;
        if (r != ByteRange.WHOLE) {
            response.setStatus(HttpStatus.PARTIAL_CONTENT.value());
            response.setHeader(HttpHeaders.CONTENT_RANGE, "bytes " + part.start() + "-" + part.end() + "/" + size);
        }
        response.setContentType("video/mp4");
        response.setContentLengthLong(part.length());
        copy(file, part, response.getOutputStream());
    }

    @GetMapping("/api/media/{id}/poster")
    void poster(@PathVariable String id, Authentication authentication, HttpServletResponse response)
            throws IOException {
        WallpaperVideo video = readable(id, authentication).orElseThrow(() -> ApiException.notFound("Video"));
        Path file = storage.findPoster(video.id(), video.posterType())
                .orElseThrow(() -> ApiException.notFound("Video"));
        sendPoster(file, video.posterType(), response);
    }

    static void sendPoster(Path file, String type, HttpServletResponse response) throws IOException {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader(HttpHeaders.CACHE_CONTROL, POSTER_CACHE);
        response.setContentType(type);
        response.setContentLengthLong(Files.size(file));
        try (OutputStream out = response.getOutputStream()) {
            Files.copy(file, out);
        }
    }

    /** The video's row when the caller may read it; empty for a bad id, a missing video or one they may not see. */
    private Optional<WallpaperVideo> readable(String id, Authentication authentication) {
        if (!policy.isAllowed(authentication)) {
            throw new AccessDeniedException("Media access denied");
        }
        if (!UlidGenerator.isValid(id) || !policy.canRead(authentication, id)) {
            return Optional.empty();
        }
        return videos.findById(id);
    }

    private static void copy(Path file, ByteRange part, OutputStream out) throws IOException {
        try (FileChannel channel = FileChannel.open(file); InputStream in = Channels.newInputStream(channel.position(
                part.start()))) {
            byte[] buffer = new byte[BUFFER];
            long left = part.length();
            while (left > 0) {
                int n = in.read(buffer, 0, (int) Math.min(buffer.length, left));
                if (n < 0) {
                    break;
                }
                out.write(buffer, 0, n);
                left -= n;
            }
        }
        out.flush();
    }
}
