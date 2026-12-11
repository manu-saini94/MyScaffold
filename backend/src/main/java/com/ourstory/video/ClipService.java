package com.ourstory.video;

import com.ourstory.common.ApiException;
import com.ourstory.common.BodyLimitFilter;
import com.ourstory.common.UlidGenerator;
import com.ourstory.content.WorldKind;
import com.ourstory.content.WorldRepository;
import com.ourstory.media.DiskFullException;
import com.ourstory.media.MetadataStripper;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Semaphore;
import java.util.regex.Pattern;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/** The admin's video memories: upload (then conversion in the background), caption, reel effects, order, delete. */
@Service
public class ClipService {

    public static final long MAX_UPLOAD_BYTES = BodyLimitFilter.CLIP_LIMIT_BYTES;
    /** Ten minutes, with a second's grace for the way containers round a duration. */
    public static final long MAX_MILLIS = 601_000;
    public static final int MAX_PER_CHAPTER = 100;
    static final int CAPTION_MAX = 200;
    private static final int MAX_POSTER_SIDE = 1920;
    private static final Pattern CONTROL = Pattern.compile("\\p{Cntrl}");
    private static final String NO_CONVERTER = " This server has no video converter (ffmpeg), so only H.264 MP4 "
            + "files can be added.";

    /** One upload at a time, so the free-space check cannot be overshot by a second one. */
    private final Semaphore uploading = new Semaphore(1);
    private final ClipRepository clips;
    private final ClipStorage storage;
    private final ClipTranscoder transcoder;
    private final ClipProcessor processor;
    private final WorldRepository worlds;
    private final UlidGenerator ulids;
    private final Clock clock;

    ClipService(ClipRepository clips, ClipStorage storage, ClipTranscoder transcoder, ClipProcessor processor,
            WorldRepository worlds, UlidGenerator ulids, Clock clock) {
        this.clips = clips;
        this.storage = storage;
        this.transcoder = transcoder;
        this.processor = processor;
        this.worlds = worlds;
        this.ulids = ulids;
        this.clock = clock;
    }

    /** One clip as the editor sees it; {@code failure} says why a FAILED one was not kept. */
    public record ClipView(String id, String caption, Clip.Status status, String failure, int width, int height,
            int durationMs, boolean hasAudio, long sizeBytes, boolean hasPoster, int sortOrder, Instant createdAt,
            ClipEffects effects) {

        static ClipView of(Clip c) {
            return new ClipView(c.id(), c.caption(), c.status(), c.failure(), c.width(), c.height(), c.durationMs(),
                    c.hasAudio(), c.sizeBytes(), c.posterType() != null, c.sortOrder(), c.createdAt(), c.effects());
        }
    }

    /** What this server can take. {@code conversion} false: only H.264 MP4, kept as it is. */
    public record Capabilities(boolean conversion, long maxBytes, int maxSeconds, int maxPerChapter) {
    }

    public Capabilities capabilities() {
        return new Capabilities(transcoder.available(), MAX_UPLOAD_BYTES, 600, MAX_PER_CHAPTER);
    }

    public List<ClipView> list(String worldId) {
        requireVideoChapter(worldId);
        return clips.findByWorld(worldId).stream().map(ClipView::of).toList();
    }

    /**
     * @throws VideoRejectedException 422 when the file is not a video that is kept (nothing is kept then)
     * @throws ApiException 404 unknown chapter, 422 wrong-chapter-kind or too-many-videos, 409 while another upload
     *         runs, 413 past {@link #MAX_UPLOAD_BYTES}, 507 when the disk is nearly full
     */
    public ClipView upload(String worldId, String caption, InputStream body) throws IOException {
        requireVideoChapter(worldId);
        String clean = cleanCaption(caption);
        if (clips.findByWorld(worldId).size() >= MAX_PER_CHAPTER) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "too-many-videos",
                    "A chapter holds at most " + MAX_PER_CHAPTER + " videos.");
        }
        if (!uploading.tryAcquire()) {
            throw new ApiException(HttpStatus.CONFLICT, "upload-in-progress",
                    "Another video is being uploaded. Try again when it has finished.");
        }
        try {
            return receive(worldId, clean, body);
        } finally {
            uploading.release();
        }
    }

    private ClipView receive(String worldId, String caption, InputStream body) throws IOException {
        Path temp;
        try {
            temp = storage.receive(body, MAX_UPLOAD_BYTES);
        } catch (DiskFullException full) {
            throw new ApiException(HttpStatus.INSUFFICIENT_STORAGE, "disk-full",
                    "The server's disk is nearly full, so the video was not kept.");
        }
        try {
            String id = ulids.next();
            return transcoder.available() ? queue(id, worldId, caption, temp) : keepAsIs(id, worldId, caption, temp);
        } finally {
            Files.deleteIfExists(temp);
        }
    }

    private ClipView queue(String id, String worldId, String caption, Path temp) throws IOException {
        ClipTranscoder.Probe probe = transcoder.probe(temp);
        long size = Files.size(temp);
        storage.keepSource(temp, id);
        ClipView view = store(new Clip(id, worldId, caption, Clip.Status.PROCESSING, null, probe.width(),
                probe.height(), (int) probe.durationMillis(), probe.hasAudio(), size, null,
                clips.nextSortOrder(worldId), now(), ClipEffects.NONE));
        processor.submit(id);
        return view;
    }

    private ClipView keepAsIs(String id, String worldId, String caption, Path temp) throws IOException {
        Mp4Inspector.Facts facts;
        try {
            facts = Mp4Inspector.clean(temp, MAX_MILLIS);
        } catch (VideoRejectedException refused) {
            throw new VideoRejectedException(refused.reason(), refused.getMessage() + NO_CONVERTER);
        }
        long size = Files.size(temp);
        storage.keep(temp, id);
        return store(new Clip(id, worldId, caption, Clip.Status.READY, null, facts.width(), facts.height(),
                (int) facts.durationMillis(), facts.hasAudio(), size, null, clips.nextSortOrder(worldId), now(),
                ClipEffects.NONE));
    }

    private ClipView store(Clip clip) throws IOException {
        try {
            clips.insert(clip);
        } catch (DataAccessException e) {
            storage.delete(clip.id());
            throw e;
        }
        return ClipView.of(clip);
    }

    public ClipView setCaption(String id, String caption) {
        require(id);
        clips.setCaption(id, cleanCaption(caption));
        return ClipView.of(require(id));
    }

    /** Only for a READY video: a trim is checked against its final length. */
    public ClipView setEffects(String id, ClipEffects effects) {
        Clip clip = require(id);
        if (clip.status() != Clip.Status.READY) {
            throw new ApiException(HttpStatus.CONFLICT, "video-not-ready", "This video is not ready yet.");
        }
        if (effects.filter() == null || effects.transition() == null) {
            throw invalid("effects", "need a filter and a transition");
        }
        if (!effects.fits(clip.durationMs())) {
            throw invalid("trim", "must leave at least one second of the video");
        }
        clips.setEffects(id, effects);
        return ClipView.of(require(id));
    }

    /** A poster drawn by the admin's browser, for a clip kept without a converter (or to replace the one made). */
    public ClipView setPoster(String id, byte[] body) throws IOException {
        if (require(id).status() != Clip.Status.READY) {
            throw new ApiException(HttpStatus.CONFLICT, "video-not-ready", "This video is not ready yet.");
        }
        String type = VideoService.imageType(body);
        byte[] clean = MetadataStripper.strip(body);
        VideoService.requireImageWithin(clean, MAX_POSTER_SIDE);
        storage.writePoster(id, type, clean);
        if (!clips.setPosterType(id, type)) {
            storage.delete(id);
            throw ApiException.notFound("Video");
        }
        return ClipView.of(require(id));
    }

    public void delete(String id) throws IOException {
        require(id);
        clips.delete(id);
        try {
            storage.delete(id);
        } catch (IOException busy) {
            // Windows cannot remove a file being converted; the converter removes it when it finds the row gone.
        }
    }

    /** The ids must be exactly the chapter's videos, each once, in the wanted order. */
    public List<ClipView> reorder(String worldId, List<String> orderedIds) {
        requireVideoChapter(worldId);
        var existing = new HashSet<>(clips.findByWorld(worldId).stream().map(Clip::id).toList());
        if (orderedIds == null || orderedIds.size() != existing.size()
                || !existing.equals(new HashSet<>(orderedIds))) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "invalid-order",
                    "orderedIds must list every video of the chapter exactly once");
        }
        clips.reorder(orderedIds);
        return list(worldId);
    }

    private void requireVideoChapter(String worldId) {
        if (!UlidGenerator.isValid(worldId)) {
            throw ApiException.notFound("World");
        }
        if (worlds.findById(worldId).orElseThrow(() -> ApiException.notFound("World")).kind() != WorldKind.VIDEO) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "wrong-chapter-kind",
                    "This chapter holds photos. Videos go in a video chapter.");
        }
    }

    private Clip require(String id) {
        if (!UlidGenerator.isValid(id)) {
            throw ApiException.notFound("Video");
        }
        return clips.findById(id).orElseThrow(() -> ApiException.notFound("Video"));
    }

    private Instant now() {
        return Instant.now(clock).truncatedTo(ChronoUnit.MILLIS);
    }

    private static String cleanCaption(String caption) {
        String trimmed = caption == null ? "" : caption.strip();
        if (trimmed.length() > CAPTION_MAX || CONTROL.matcher(trimmed).find()) {
            throw invalid("caption", "must be at most " + CAPTION_MAX + " characters, without control characters");
        }
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static ApiException invalid(String field, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "validation-failed", "Validation failed",
                Map.of("errors", List.of(Map.of("field", field, "message", message))));
    }
}
