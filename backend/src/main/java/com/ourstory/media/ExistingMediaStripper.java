package com.ourstory.media;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import javax.imageio.ImageIO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * One-off clean-up for photos imported before {@link MetadataStripper} ran on import: strips the metadata of every
 * stored variant and placeholder. Off unless {@code ourstory.media.strip-existing-on-startup=true}
 * ({@code OURSTORY_MEDIA_STRIP_EXISTING_ON_STARTUP}). Idempotent (a clean file is left alone, so a second run
 * changes nothing), each rewrite is the storage's atomic write, and one bad file never stops the rest. Before a
 * file is overwritten its stripped bytes are decoded and must give a picture of the same size as the original's;
 * otherwise (or when either does not decode) the file is left as it is and counted as skipped. Logs counts only,
 * never ids or contents.
 */
@Component
class ExistingMediaStripper {

    private static final Logger log = LoggerFactory.getLogger(ExistingMediaStripper.class);
    private static final int PAGE = 100;

    private final MediaStorage storage;
    private final MediaRepository repository;
    private final boolean enabled;

    ExistingMediaStripper(MediaStorage storage, MediaRepository repository,
            @Value("${ourstory.media.strip-existing-on-startup:false}") boolean enabled) {
        this.storage = storage;
        this.repository = repository;
        this.enabled = enabled;
    }

    /** Cleaned files and placeholders, failures (an error reading or writing), and files skipped by the check. */
    record Result(int files, int placeholders, int failures, int skipped) {
    }

    private enum Outcome { CLEAN, STRIPPED, SKIPPED }

    @EventListener(ApplicationReadyEvent.class)
    void onStartup() {
        if (!enabled) {
            return;
        }
        Result r = stripAll();
        log.info("Metadata strip of existing media: {} file(s) and {} placeholder(s) cleaned, {} failure(s), {} "
                + "skipped (the stripped picture did not decode to the same size)", r.files(), r.placeholders(),
                r.failures(), r.skipped());
    }

    Result stripAll() {
        int files = 0;
        int placeholders = 0;
        int failures = 0;
        int skipped = 0;
        for (int page = 0;; page++) {
            List<MediaRecord> records = repository.findPage(page, PAGE);
            for (MediaRecord m : records) {
                for (MediaSize size : MediaSize.values()) {
                    try {
                        Outcome outcome = stripFile(m.id(), size);
                        if (outcome == Outcome.STRIPPED) {
                            files++;
                        } else if (outcome == Outcome.SKIPPED) {
                            skipped++;
                        }
                    } catch (IOException | RuntimeException e) {
                        failures++;
                    }
                }
                try {
                    Optional<String> clean = cleanPlaceholder(m.lqip());
                    if (clean.isPresent() && repository.updateLqip(m.id(), clean.get())) {
                        placeholders++;
                    }
                } catch (RuntimeException e) {
                    failures++;
                }
            }
            if (records.size() < PAGE) {
                return new Result(files, placeholders, failures, skipped);
            }
        }
    }

    private Outcome stripFile(String mediaId, MediaSize size) throws IOException {
        Optional<MediaStorage.StoredFile> file = storage.find(mediaId, size);
        if (file.isEmpty()) {
            return Outcome.CLEAN;
        }
        byte[] bytes = Files.readAllBytes(file.get().path());
        byte[] clean = MetadataStripper.strip(bytes);
        if (clean == bytes) {
            return Outcome.CLEAN;
        }
        if (!samePicture(bytes, clean)) {
            return Outcome.SKIPPED;
        }
        storage.write(mediaId, size, clean);
        return Outcome.STRIPPED;
    }

    /** Both decode, to a picture of the same width and height. */
    static boolean samePicture(byte[] original, byte[] stripped) {
        try {
            BufferedImage a = ImageIO.read(new ByteArrayInputStream(original));
            BufferedImage b = ImageIO.read(new ByteArrayInputStream(stripped));
            return a != null && b != null && a.getWidth() == b.getWidth() && a.getHeight() == b.getHeight();
        } catch (IOException | RuntimeException undecodable) {
            return false;
        }
    }

    /** The placeholder data URI without metadata, or empty when it had none (or is not one). */
    static Optional<String> cleanPlaceholder(String lqip) {
        if (lqip == null || !lqip.startsWith("data:")) {
            return Optional.empty();
        }
        int comma = lqip.indexOf(";base64,");
        if (comma < 0) {
            return Optional.empty();
        }
        byte[] bytes = Base64.getDecoder().decode(lqip.substring(comma + ";base64,".length()));
        byte[] clean = MetadataStripper.strip(bytes);
        if (clean == bytes) {
            return Optional.empty();
        }
        return Optional.of(lqip.substring(0, comma) + ";base64," + Base64.getEncoder().encodeToString(clean));
    }
}
