package com.ourstory.video;

import com.ourstory.common.ApiException;
import com.ourstory.common.BodyLimitFilter;
import com.ourstory.common.UlidGenerator;
import com.ourstory.media.DiskFullException;
import com.ourstory.media.MetadataStripper;
import com.ourstory.video.WallpaperVideoRepository.Usage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * The admin's video wallpapers: an upload is streamed to a temporary file under a hard cap, checked and cleaned
 * there (Mp4Inspector), then kept under a new id. Its poster (the first frame, which the admin's browser draws and
 * samples) follows separately and is stripped like a photo. A video in use by a theme or a chapter is not deleted.
 */
@Service
public class VideoService {

    /** The largest upload kept: the same number BodyLimitFilter applies to the upload route. */
    public static final long MAX_UPLOAD_BYTES = BodyLimitFilter.VIDEO_LIMIT_BYTES;
    static final int NAME_MAX = 80;
    private static final Pattern TONE = Pattern.compile("^#[0-9a-f]{6}$");
    private static final Pattern CONTROL = Pattern.compile("\\p{Cntrl}");

    /** One upload at a time: the free-space check before receiving cannot then be overshot by a second upload. */
    private final Semaphore uploading = new Semaphore(1);
    private final WallpaperVideoRepository videos;
    private final VideoStorage storage;
    private final UlidGenerator ulids;
    private final Clock clock;

    public VideoService(WallpaperVideoRepository videos, VideoStorage storage, UlidGenerator ulids, Clock clock) {
        this.videos = videos;
        this.storage = storage;
        this.ulids = ulids;
        this.clock = clock;
    }

    /** One video as the editor sees it; {@code ready}: it has its poster and tones and can be chosen. */
    public record VideoView(String id, String name, int width, int height, int durationMs, boolean hasAudio,
            long sizeBytes, boolean ready, List<String> tones, Instant createdAt, Usage usedBy) {
    }

    public List<VideoView> list() {
        return videos.findAll().stream().map(this::view).toList();
    }

    /**
     * @throws VideoRejectedException 422 when the file is not a video that is kept (nothing is kept then)
     * @throws ApiException 400 for a bad name, 409 upload-in-progress while another upload runs, 413 past
     *         {@link #MAX_UPLOAD_BYTES}, 507 when the disk is nearly full
     */
    public VideoView upload(String name, InputStream body) throws IOException {
        String cleanName = requireName(name);
        if (!uploading.tryAcquire()) {
            throw new ApiException(HttpStatus.CONFLICT, "upload-in-progress",
                    "Another video is being uploaded. Try again when it has finished.");
        }
        try {
            return receive(cleanName, body);
        } finally {
            uploading.release();
        }
    }

    private VideoView receive(String cleanName, InputStream body) throws IOException {
        Path temp;
        try {
            temp = storage.receive(body, MAX_UPLOAD_BYTES);
        } catch (DiskFullException full) {
            throw new ApiException(HttpStatus.INSUFFICIENT_STORAGE, "disk-full",
                    "The server's disk is nearly full, so the video was not kept.");
        }
        try {
            String id = ulids.next();
            Mp4Inspector.Facts facts = Mp4Inspector.clean(temp);
            long size = Files.size(temp);
            storage.keep(temp, id);
            WallpaperVideo video = new WallpaperVideo(id, cleanName, facts.width(), facts.height(),
                    (int) facts.durationMillis(), facts.hasAudio(), size, null, List.of(),
                    Instant.now(clock).truncatedTo(ChronoUnit.MILLIS));
            try {
                videos.insert(video);
            } catch (DataAccessException e) {
                storage.delete(id);
                throw e;
            }
            return view(video);
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    /**
     * Stores the poster (a JPEG or PNG of the first frame, no larger than the video) with its metadata removed, and
     * the three tones sampled from it; the video can be chosen from then on.
     *
     * @throws ApiException 404 for an unknown video, 400 for tones that are not #rrggbb or a poster that is not a
     *         JPEG or PNG of at most the video's size
     */
    public VideoView setPoster(String id, byte[] body, String top, String centre, String bottom) throws IOException {
        WallpaperVideo video = require(id);
        List<String> tones = List.of(String.valueOf(top), String.valueOf(centre), String.valueOf(bottom));
        if (!tones.stream().allMatch(t -> TONE.matcher(t).matches())) {
            throw ApiException.badRequest("top, centre and bottom must each be a colour like #a1b2c3");
        }
        String type = imageType(body);
        byte[] clean = MetadataStripper.strip(body);
        requireImageWithin(clean, Math.max(video.width(), video.height()));
        storage.writePoster(id, type, clean);
        if (!videos.setPoster(id, type, tones)) {
            // deleted while the poster was being written: take the poster (and anything left of it) away again
            storage.delete(id);
            throw ApiException.notFound("Video");
        }
        return view(require(id));
    }

    /** @throws ApiException 404 for an unknown video, 400 for a bad name */
    public VideoView rename(String id, String name) {
        require(id);
        if (!videos.rename(id, requireName(name))) {
            throw ApiException.notFound("Video");
        }
        return view(require(id));
    }

    /**
     * @throws ApiException 409 video-in-use with {@code usedBy} (themes and chapters) while anything shows it; 404 for
     *         an unknown video
     */
    public void delete(String id) throws IOException {
        require(id);
        Usage usage = videos.usage(id);
        if (!usage.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "video-in-use", "This video is the wallpaper of "
                    + usage.themes().size() + " theme(s) and " + usage.chapters().size() + " chapter(s). Choose "
                    + "another wallpaper for them first.", Map.of("usedBy", usage));
        }
        videos.delete(id);
        storage.delete(id);
    }

    private WallpaperVideo require(String id) {
        if (!UlidGenerator.isValid(id)) {
            throw ApiException.notFound("Video");
        }
        return videos.findById(id).orElseThrow(() -> ApiException.notFound("Video"));
    }

    private VideoView view(WallpaperVideo v) {
        return new VideoView(v.id(), v.name(), v.width(), v.height(), v.durationMs(), v.hasAudio(), v.sizeBytes(),
                v.ready(), v.tones(), v.createdAt(), videos.usage(v.id()));
    }

    static String requireName(String name) {
        String trimmed = name == null ? "" : name.strip();
        if (trimmed.isEmpty() || trimmed.length() > NAME_MAX || CONTROL.matcher(trimmed).find()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "validation-failed", "Validation failed",
                    Map.of("errors", List.of(Map.of("field", "name", "message",
                            "must be 1 to " + NAME_MAX + " characters, without control characters"))));
        }
        return trimmed;
    }

    /** The type the bytes say (never the request's Content-Type): JPEG or PNG, or 400. */
    private static String imageType(byte[] d) {
        if (d.length > 3 && (d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        if (d.length > 8 && (d[0] & 0xFF) == 0x89 && d[1] == 'P' && d[2] == 'N' && d[3] == 'G') {
            return "image/png";
        }
        throw ApiException.badRequest("The poster must be a JPEG or PNG image");
    }

    /** Reads the size from the header before decoding anything, then decodes once to prove it is a picture. */
    private static void requireImageWithin(byte[] data, int maxSide) throws IOException {
        ApiException notAnImage = ApiException.badRequest("The poster must be a JPEG or PNG image");
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) {
                throw notAnImage;
            }
            ImageReader reader = readers.next();
            try {
                reader.setInput(in, true, true);
                int w;
                int h;
                try {
                    w = reader.getWidth(0);
                    h = reader.getHeight(0);
                } catch (IOException | RuntimeException unreadable) {
                    throw notAnImage;
                }
                if (w > maxSide || h > maxSide) {
                    throw ApiException.badRequest("The poster must be no larger than the video");
                }
                try {
                    reader.read(0);
                } catch (IOException | RuntimeException unreadable) {
                    throw notAnImage;
                }
            } finally {
                reader.dispose();
            }
        }
    }
}
