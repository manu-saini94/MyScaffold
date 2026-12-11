package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;

import com.ourstory.TestSupport;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The size cap handed to ffmpeg, whose own {@code -fs} limit overshoots. */
class ClipStorageTest {

    @TempDir Path data;

    private ClipStorage storage(long minFreeBytes) {
        return new ClipStorage(TestSupport.props(data.toString(), null, List.of("x"), 1024, 1,
                "https://photospicker.googleapis.com", false, Duration.ofHours(2), Duration.ofMinutes(2),
                minFreeBytes));
    }

    @Test
    void leavesAQuarterOfTheSpaceAboveTheReserveForFfmpegToOvershoot() throws Exception {
        long reserve = 1024;
        ClipStorage storage = storage(reserve);
        storage.workFile(".mp4"); // the folder exists by the time the converter asks, as it does in ClipProcessor
        long cap = storage.maxOutputBytes();
        long headroom = data.toFile().getUsableSpace() - reserve;
        assertThat(cap).isPositive().isLessThanOrEqualTo(Math.min(1L << 30, headroom / 4 * 3));
    }

    @Test
    void neverAsksForANegativeSizeWhenTheDiskIsAlreadyBelowTheReserve() {
        assertThat(storage(Long.MAX_VALUE).maxOutputBytes()).isZero();
    }
}
