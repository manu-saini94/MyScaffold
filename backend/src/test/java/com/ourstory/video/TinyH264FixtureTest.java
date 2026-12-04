package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;

/**
 * The tiny H.264 clip the browser test plays (frontend e2e, against a mocked API) is the one {@link Mp4Builder}
 * writes: committed so the e2e needs no Maven run, checked here so it cannot drift. Run with
 * {@code -Dfixture.write=true} to write it again after changing the builder.
 */
class TinyH264FixtureTest {

    static final Path FIXTURE = Path.of("src/test/resources/video/tiny-h264.mp4");
    /**
     * The same clip shaped as an iPhone's QuickTime file: brand "qt  ", a `wide` box, the movie last, and a sound track
     * with a version 1 QuickTime sound description holding `wave`.
     */
    static final Path QT_FIXTURE = Path.of("src/test/resources/video/tiny-h264-qt.mov");

    static byte[] tiny() {
        return new Mp4Builder().size(64, 64).frames(4).fps(2).build();
    }

    static byte[] tinyQuickTime() {
        return new Mp4Builder().quickTimeShape().size(64, 64).frames(4).fps(2).build();
    }

    @Test
    void theCommittedClipIsTheBuildersAndPassesTheCheck() throws IOException {
        if (Boolean.getBoolean("fixture.write")) {
            Files.createDirectories(FIXTURE.getParent());
            Files.write(FIXTURE, tiny());
            Files.write(QT_FIXTURE, tinyQuickTime());
        }
        assertThat(Files.readAllBytes(FIXTURE)).isEqualTo(tiny());
        assertThat(Files.readAllBytes(QT_FIXTURE)).isEqualTo(tinyQuickTime());
        Path copy = Files.createTempFile("tiny", ".mp4");
        try {
            Files.write(copy, tiny());
            assertThat(Mp4Inspector.clean(copy).durationMillis()).isEqualTo(2000);
            Files.write(copy, tinyQuickTime());
            assertThat(Mp4Inspector.clean(copy).durationMillis()).isEqualTo(2000);
        } finally {
            Files.delete(copy);
        }
    }
}
