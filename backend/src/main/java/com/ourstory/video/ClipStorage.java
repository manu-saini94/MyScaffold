package com.ourstory.video;

import com.ourstory.common.UlidGenerator;
import com.ourstory.config.OurStoryProperties;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Layout: {dataDir}/clips/{ulid}.mp4 and {ulid}.poster.jpg|png, plus {ulid}.source (an upload waiting to be
 * converted) and convert-* work files. Same rules as {@link VideoStorage}: server ids only, never the uploaded name.
 */
@Component
public class ClipStorage {

    private static final Logger log = LoggerFactory.getLogger(ClipStorage.class);

    private static final long MAX_OUTPUT_BYTES = 1L << 30;

    private final Path root;
    private final long minFreeBytes;
    private final VideoStorage files;

    public ClipStorage(OurStoryProperties props) {
        this.root = Path.of(props.dataDir(), "clips").toAbsolutePath().normalize();
        this.minFreeBytes = props.importJob().minFreeBytes();
        this.files = new VideoStorage(root, minFreeBytes);
        files.sweepTemporaryFiles();
        sweepWorkFiles();
    }

    Path receive(InputStream in, long cap) throws IOException {
        return files.receive(in, cap);
    }

    void keepSource(Path temp, String id) throws IOException {
        Files.move(temp, source(id), StandardCopyOption.ATOMIC_MOVE);
    }

    Path source(String id) {
        if (!UlidGenerator.isValid(id)) {
            throw new IllegalArgumentException("Invalid clip id");
        }
        return root.resolve(id + ".source");
    }

    /** A fresh work file for the converter. */
    Path workFile(String suffix) throws IOException {
        Files.createDirectories(root);
        return Files.createTempFile(root, "convert-", suffix);
    }

    boolean hasSpaceFor(long bytes) {
        return root.toFile().getUsableSpace() - bytes >= minFreeBytes;
    }

    /**
     * What a conversion may write: a hard ceiling, and never so much that the disk falls below the reserve. ffmpeg's
     * {@code -fs} overshoots by what its encoder has queued (about a third in practice), so it gets three quarters of
     * the space above the reserve.
     */
    long maxOutputBytes() {
        long headroom = Math.max(0, root.toFile().getUsableSpace() - minFreeBytes);
        return Math.min(MAX_OUTPUT_BYTES, headroom / 4 * 3);
    }

    void keep(Path temp, String id) throws IOException {
        files.keep(temp, id);
    }

    void writePoster(String id, String contentType, byte[] data) throws IOException {
        files.writePoster(id, contentType, data);
    }

    Optional<Path> findVideo(String id) {
        return files.findVideo(id);
    }

    Optional<Path> findPoster(String id, String contentType) {
        return files.findPoster(id, contentType);
    }

    /** Removes everything kept for {@code id}. */
    void delete(String id) throws IOException {
        Files.deleteIfExists(source(id));
        files.delete(id);
    }

    private void sweepWorkFiles() {
        if (!Files.isDirectory(root)) {
            return;
        }
        try (DirectoryStream<Path> stale = Files.newDirectoryStream(root, "convert-*")) {
            for (Path file : stale) {
                Files.deleteIfExists(file);
            }
        } catch (IOException e) {
            log.warn("Could not sweep temporary clip files");
        }
    }
}
