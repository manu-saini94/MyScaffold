package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** One Range header against a file: a single range clamped to the file, anything odd serves the whole file. */
class ByteRangeTest {

    private static final long SIZE = 100;

    private static ByteRange parse(String header) {
        return ByteRange.parse(header, SIZE);
    }

    @Test
    void firstByteOnly() {
        assertThat(parse("bytes=0-0")).isEqualTo(new ByteRange(0, 0));
        assertThat(parse("bytes=0-0").length()).isEqualTo(1);
    }

    @Test
    void suffixIsTheLastBytesAndClampsToTheWholeFile() {
        assertThat(parse("bytes=-10")).isEqualTo(new ByteRange(90, 99));
        assertThat(parse("bytes=-100")).isEqualTo(new ByteRange(0, 99));
        assertThat(parse("bytes=-500")).isEqualTo(new ByteRange(0, 99));
    }

    @Test
    void zeroSuffixIsUnsatisfiable() {
        assertThat(parse("bytes=-0")).isEqualTo(ByteRange.UNSATISFIABLE);
    }

    @Test
    void openEndedRunsToTheLastByte() {
        assertThat(parse("bytes=40-")).isEqualTo(new ByteRange(40, 99));
        assertThat(parse("bytes=99-")).isEqualTo(new ByteRange(99, 99));
    }

    @Test
    void startAtOrPastTheSizeIsUnsatisfiable() {
        assertThat(parse("bytes=100-")).isEqualTo(ByteRange.UNSATISFIABLE);
        assertThat(parse("bytes=100-120")).isEqualTo(ByteRange.UNSATISFIABLE);
        assertThat(parse("bytes=250-")).isEqualTo(ByteRange.UNSATISFIABLE);
    }

    @Test
    void endIsClampedToTheLastByte() {
        assertThat(parse("bytes=10-5000")).isEqualTo(new ByteRange(10, 99));
        assertThat(parse("bytes=10-99")).isEqualTo(new ByteRange(10, 99));
    }

    @Test
    void aReversedRangeServesTheWholeFile() {
        assertThat(parse("bytes=50-10")).isEqualTo(ByteRange.WHOLE);
    }

    @Test
    void overlongDigitsDoNotOverflow() {
        String huge = "9".repeat(30);
        assertThat(parse("bytes=0-" + huge)).isEqualTo(new ByteRange(0, 99));
        assertThat(parse("bytes=" + huge + "-")).isEqualTo(ByteRange.UNSATISFIABLE);
        assertThat(parse("bytes=-" + huge)).isEqualTo(new ByteRange(0, 99));
    }

    @Test
    void surroundingWhitespaceIsIgnored() {
        assertThat(parse("  bytes=10-20  ")).isEqualTo(new ByteRange(10, 20));
        assertThat(parse("bytes= 10 - 20 ")).isEqualTo(new ByteRange(10, 20));
        assertThat(parse("BYTES=10-20")).isEqualTo(new ByteRange(10, 20));
    }

    @Test
    void anEmptyFileHasNoSatisfiableRange() {
        assertThat(ByteRange.parse("bytes=0-0", 0)).isEqualTo(ByteRange.UNSATISFIABLE);
        assertThat(ByteRange.parse("bytes=0-", 0)).isEqualTo(ByteRange.UNSATISFIABLE);
        assertThat(ByteRange.parse("bytes=-5", 0)).isEqualTo(ByteRange.UNSATISFIABLE);
    }

    @Test
    void severalRangesOrOddHeadersServeTheWholeFile() {
        assertThat(parse("bytes=0-10,20-30")).isEqualTo(ByteRange.WHOLE);
        assertThat(parse(null)).isEqualTo(ByteRange.WHOLE);
        assertThat(parse("items=0-10")).isEqualTo(ByteRange.WHOLE);
        assertThat(parse("bytes=abc-")).isEqualTo(ByteRange.WHOLE);
        assertThat(parse("bytes=1-2-3")).isEqualTo(ByteRange.WHOLE);
        assertThat(parse("bytes=-")).isEqualTo(ByteRange.WHOLE);
    }
}
