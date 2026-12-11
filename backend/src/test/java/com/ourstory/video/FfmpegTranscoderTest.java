package com.ourstory.video;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.TimeUnit;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The real converter; skipped where ffmpeg is not installed. */
class FfmpegTranscoderTest {

    private final FfmpegTranscoder transcoder = new FfmpegTranscoder(new ObjectMapper(), "ffmpeg", "ffprobe");

    private static final long CAP = 1L << 30;

    @TempDir Path dir;

    /** A one second 1920x1080 test clip with sound and a recorded location. */
    private Path source(String name, String... extra) throws Exception {
        return source(1, name, extra);
    }

    private Path source(int seconds, String name, String... extra) throws Exception {
        assumeTrue(transcoder.available(), "ffmpeg is not installed");
        Path file = dir.resolve(name);
        var command = new java.util.ArrayList<>(List.of("ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                "testsrc=size=1920x1080:rate=60:duration=" + seconds, "-f", "lavfi", "-i", "sine=duration=" + seconds,
                "-metadata", "location=+12.9716+077.5946/", "-pix_fmt", "yuv420p"));
        command.addAll(List.of(extra));
        command.add(file.toString());
        Process process = new ProcessBuilder(command).inheritIO().start();
        assertThat(process.waitFor(60, TimeUnit.SECONDS)).isTrue();
        assertThat(process.exitValue()).isZero();
        return file;
    }

    @Test
    void convertsToA720pFastStartMp4WithoutTheLocationAndDrawsAPoster() throws Exception {
        Path source = source("phone.mov");
        ClipTranscoder.Probe probe = transcoder.probe(source);
        assertThat(probe.format()).isEqualTo("mov");
        assertThat(probe.width()).isEqualTo(1920);
        assertThat(probe.hasAudio()).isTrue();
        Path out = dir.resolve("out.mp4");

        transcoder.convert(source, probe, out, CAP);
        Mp4Inspector.Facts facts = Mp4Inspector.clean(out, ClipService.MAX_MILLIS);

        assertThat(facts.width()).isEqualTo(1280);
        assertThat(facts.height()).isEqualTo(720);
        assertThat(facts.hasAudio()).isTrue();
        String bytes = new String(Files.readAllBytes(out), StandardCharsets.ISO_8859_1);
        assertThat(bytes).doesNotContain("12.9716");
        assertThat(bytes.indexOf("moov")).isLessThan(bytes.indexOf("mdat"));

        Path poster = dir.resolve("poster.jpg");
        transcoder.poster(out, facts.durationMillis(), poster);
        assertThat(ImageIO.read(poster.toFile()).getWidth()).isEqualTo(1280);
    }

    @Test
    void takesOtherContainersAndKeepsAPortraitUpright() throws Exception {
        Path source = source("tall.mkv", "-vf", "crop=608:1080", "-c:v", "libx264");
        ClipTranscoder.Probe probe = transcoder.probe(source);
        assertThat(probe.format()).isEqualTo("matroska");
        Path out = dir.resolve("out.mp4");

        transcoder.convert(source, probe, out, CAP);

        Mp4Inspector.Facts facts = Mp4Inspector.clean(out, ClipService.MAX_MILLIS);
        assertThat(facts.height()).isEqualTo(1080);
        assertThat(facts.width()).isEqualTo(608);
    }

    @Test
    void convertsAnHdrVideo() throws Exception {
        Path source = source("hdr.mp4", "-vf",
                "setparams=color_trc=arib-std-b67:color_primaries=bt2020:colorspace=bt2020nc", "-c:v", "libx264");
        ClipTranscoder.Probe probe = transcoder.probe(source);
        assertThat(probe.hdr()).isTrue();
        Path out = dir.resolve("out.mp4");

        transcoder.convert(source, probe, out, CAP);

        assertThat(Mp4Inspector.clean(out, ClipService.MAX_MILLIS).width()).isEqualTo(1280);
    }

    @Test
    void refusesAPlaylistAndADamagedFileBeforeFfmpegCanFollowThem() throws Exception {
        Path playlist = Files.writeString(dir.resolve("evil.mp4"), "#EXTM3U\n#EXTINF:1,\nfile:///etc/passwd\n");
        assertThatThrownBy(() -> transcoder.probe(playlist)).isInstanceOf(VideoRejectedException.class);

        assumeTrue(transcoder.available(), "ffmpeg is not installed");
        Path broken = Files.write(dir.resolve("broken.mp4"), "\0\0\0\u0018ftypisom\0\0\0\0".getBytes());
        assertThatThrownBy(() -> transcoder.probe(broken)).isInstanceOf(VideoRejectedException.class);
    }

    @Test
    void whenFfmpegRefusesAnInputItsLastWordsAreInTheExceptionForTheLog() throws Exception {
        assumeTrue(transcoder.available(), "ffmpeg is not installed");
        Path broken = Files.write(dir.resolve("cut.mp4"), "\0\0\0\u0018ftypisom\0\0\0\0".getBytes());
        ClipTranscoder.Probe probe = new ClipTranscoder.Probe("mov", 640, 360, 1000, false, false);

        assertThatThrownBy(() -> transcoder.convert(broken, probe, dir.resolve("out.mp4"), CAP))
                .isInstanceOf(java.io.IOException.class)
                .hasMessageContaining("ffmpeg ended with")
                .hasMessageMatching("(?s).*ended with -?\\d+: \\S.*");
        assertThatThrownBy(() -> transcoder.poster(broken, 1000, dir.resolve("p.jpg")))
                .isInstanceOf(java.io.IOException.class).hasMessageMatching("(?s).*ended with -?\\d+: \\S.*");
    }

    @Test
    void anHdrVideoStillConvertsWhenTheBuildHasNoZscaleFilter() throws Exception {
        Path source = source("hdr.mp4", "-vf",
                "setparams=color_trc=arib-std-b67:color_primaries=bt2020:colorspace=bt2020nc", "-c:v", "libx264");
        FfmpegTranscoder without = new FfmpegTranscoder(new ObjectMapper(), "ffmpeg", "ffprobe", false);
        assertThat(without.tonemaps()).isFalse();
        ClipTranscoder.Probe probe = without.probe(source);
        assertThat(probe.hdr()).isTrue();
        Path out = dir.resolve("out.mp4");

        without.convert(source, probe, out, CAP);

        assertThat(Mp4Inspector.clean(out, ClipService.MAX_MILLIS).width()).isEqualTo(1280);
    }

    @Test
    void theSizeCapStopsTheOutputShort() throws Exception {
        // ffmpeg only checks the cap as packets leave the encoder, which a one second clip does all at once at the end
        Path source = source(20, "long.mov");
        ClipTranscoder.Probe probe = transcoder.probe(source);
        Path whole = dir.resolve("whole.mp4");
        transcoder.convert(source, probe, whole, CAP);
        long full = Files.size(whole);
        Path cut = dir.resolve("cut.mp4");

        transcoder.convert(source, probe, cut, full / 4);

        // ffmpeg stops quietly at the cap (and the trailer follows), so the caller tells a cut file by size >= cap
        assertThat(Files.size(cut)).isLessThan(full).isGreaterThanOrEqualTo(full / 4);
    }
}
