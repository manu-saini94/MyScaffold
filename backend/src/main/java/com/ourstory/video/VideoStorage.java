package com.ourstory.video;

import com.ourstory.common.RequestBodyTooLargeException;
import com.ourstory.common.UlidGenerator;
import com.ourstory.config.OurStoryProperties;
import com.ourstory.media.DiskFullException;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

/**
 * Layout: {dataDir}/videos/{ulid}.mp4 and {ulid}.poster.jpg|png. Names are always the server's id, never the
 * uploaded file's name; ids are validated so paths cannot escape. An upload is written to a temporary file in the same
 * folder first (counted against a hard cap while it is read), checked there, then moved into place atomically.
 */
@Component
public class VideoStorage {

    private static final Logger log = LoggerFactory.getLogger(VideoStorage.class);
    private static final int BUFFER = 64 * 1024;

    private final Path root;
    private final long minFreeBytes;

    @Autowired
    public VideoStorage(OurStoryProperties props) {
        this(Path.of(props.dataDir(), "videos").toAbsolutePath().normalize(), props.importJob().minFreeBytes());
    }

    /** The same rules for another folder (video memories). */
    VideoStorage(Path root, long minFreeBytes) {
        this.root = root;
        this.minFreeBytes = minFreeBytes;
    }

    /**
     * Copies {@code in} to a new temporary file, failing as soon as more than {@code cap} bytes arrive
     * ({@link RequestBodyTooLargeException}, answered 413; nothing of it is kept).
     *
     * @return the temporary file; the caller moves it with {@link #keep} or deletes it
     */
    public Path receive(InputStream in, long cap) throws IOException {
        createPrivateDirectories(root);
        if (root.toFile().getUsableSpace() - cap < minFreeBytes) {
            throw new DiskFullException();
        }
        Path temp = Files.createTempFile(root, "upload-", ".tmp");
        try (OutputStream out = Files.newOutputStream(temp)) {
            byte[] buffer = new byte[BUFFER];
            long total = 0;
            for (int n = in.read(buffer); n >= 0; n = in.read(buffer)) {
                total += n;
                if (total > cap) {
                    throw new RequestBodyTooLargeException(cap);
                }
                out.write(buffer, 0, n);
            }
        } catch (IOException | RuntimeException e) {
            Files.deleteIfExists(temp);
            throw e;
        }
        return temp;
    }

    /**
     * Deletes the temporary files an upload or a poster left when the server stopped half way (they are never
     * anything but our own upload-*.tmp and poster-*.tmp in the videos folder). Run once at start.
     */
    @PostConstruct
    public void sweepTemporaryFiles() {
        if (!Files.isDirectory(root)) {
            return;
        }
        for (String pattern : List.of("upload-*.tmp", "poster-*.tmp")) {
            try (DirectoryStream<Path> files = Files.newDirectoryStream(root, pattern)) {
                for (Path file : files) {
                    if (Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) {
                        Files.deleteIfExists(file);
                    }
                }
            } catch (IOException e) {
                log.warn("Could not sweep temporary video files");
            }
        }
    }

    /** Moves a checked upload into place as video {@code id}. */
    public void keep(Path temp, String id) throws IOException {
        Files.move(temp, video(id), StandardCopyOption.ATOMIC_MOVE);
    }

    /** Writes the poster of video {@code id} (any earlier one, of either type, is replaced). */
    public void writePoster(String id, String contentType, byte[] data) throws IOException {
        createPrivateDirectories(root);
        Path temp = Files.createTempFile(root, "poster-", ".tmp");
        try {
            Files.write(temp, data);
            deletePosters(id);
            Files.move(temp, poster(id, contentType), StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException | RuntimeException e) {
            Files.deleteIfExists(temp);
            throw e;
        }
    }

    public Optional<Path> findVideo(String id) {
        return UlidGenerator.isValid(id) ? existing(video(id)) : Optional.empty();
    }

    public Optional<Path> findPoster(String id, String contentType) {
        return UlidGenerator.isValid(id) && contentType != null ? existing(poster(id, contentType)) : Optional.empty();
    }

    /** Removes the video and its poster. */
    public void delete(String id) throws IOException {
        Files.deleteIfExists(video(id));
        deletePosters(id);
    }

    private void deletePosters(String id) throws IOException {
        Files.deleteIfExists(poster(id, "image/jpeg"));
        Files.deleteIfExists(poster(id, "image/png"));
    }

    private static Optional<Path> existing(Path file) {
        return Files.isRegularFile(file) ? Optional.of(file) : Optional.empty();
    }

    private Path video(String id) {
        return inside(id + ".mp4", id);
    }

    private Path poster(String id, String contentType) {
        return inside(id + ".poster." + ("image/png".equals(contentType) ? "png" : "jpg"), id);
    }

    private Path inside(String name, String id) {
        if (!UlidGenerator.isValid(id)) {
            throw new IllegalArgumentException("Invalid video id");
        }
        Path file = root.resolve(name).normalize();
        if (!file.getParent().equals(root)) {
            throw new IllegalArgumentException("Invalid video id");
        }
        return file;
    }

    /** Owner-only (rwx------) where POSIX permissions exist; a plain directory elsewhere (Windows). */
    private static void createPrivateDirectories(Path dir) throws IOException {
        try {
            Files.createDirectories(dir,
                    PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rwx------")));
        } catch (UnsupportedOperationException e) {
            Files.createDirectories(dir);
        }
    }
}
