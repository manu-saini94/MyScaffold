package com.ourstory.video;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.channels.SeekableByteChannel;
import java.nio.ByteBuffer;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * ffmpeg and ffprobe, run as processes with argument lists (never a shell). The upload is untrusted, so the container
 * is decided from its first bytes and forced with {@code -f} (ffmpeg would otherwise guess, and a playlist can name
 * other files or addresses), only the {@code file} protocol is allowed, and every run has a time limit.
 */
@Component
class FfmpegTranscoder implements ClipTranscoder {

    private static final Logger log = LoggerFactory.getLogger(FfmpegTranscoder.class);
    static final int MAX_SOURCE_SIDE = 8192;
    private static final int STDERR_TAIL_BYTES = 2048;
    private static final Duration PROBE_LIMIT = Duration.ofSeconds(30);
    private static final Duration CONVERT_LIMIT = Duration.ofMinutes(45);
    /** At most 1280x720 either way round, never enlarged, even sides. */
    private static final String SCALE = "scale='iw*sar':ih,setsar=1,"
            + "scale=w='min(iw,if(gt(iw,ih),1280,720))':h='min(ih,if(gt(iw,ih),720,1280))'"
            + ":force_original_aspect_ratio=decrease:force_divisible_by=2";
    /** HDR (an iPhone's default) looks washed out unless it is mapped to ordinary colour first. */
    private static final String TONEMAP = "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,"
            + "tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,";

    private final ObjectMapper mapper;
    private final String ffmpeg;
    private final String ffprobe;
    private final boolean available;
    private final boolean zscale;

    @Autowired
    FfmpegTranscoder(ObjectMapper mapper, @Value("${ourstory.video.ffmpeg:ffmpeg}") String ffmpeg,
            @Value("${ourstory.video.ffprobe:ffprobe}") String ffprobe) {
        this(mapper, ffmpeg, ffprobe, true);
    }

    /** {@code allowZscale} false pretends the filter is missing, so the fallback can be tested. */
    FfmpegTranscoder(ObjectMapper mapper, String ffmpeg, String ffprobe, boolean allowZscale) {
        this.mapper = mapper;
        this.ffmpeg = ffmpeg;
        this.ffprobe = ffprobe;
        this.available = runs(ffmpeg) && runs(ffprobe);
        if (!available) {
            log.warn("ffmpeg/ffprobe not found: video memories are limited to H.264 MP4 files, kept as they are");
        }
        // The -version check says nothing about build options: a build without libzscale cannot tone-map.
        this.zscale = available && allowZscale && hasFilter("zscale");
        if (available && !zscale) {
            log.warn("ffmpeg has no zscale filter: HDR videos are converted without tone mapping (washed-out colours)");
        }
    }

    boolean tonemaps() {
        return zscale;
    }

    @Override
    public boolean available() {
        return available;
    }

    @Override
    public Probe probe(Path source) throws IOException {
        String format = container(source);
        Path out = Files.createTempFile("probe-", ".json");
        try {
            Run result = run(List.of(ffprobe, "-v", "error", "-protocol_whitelist", "file", "-f", format,
                    "-show_entries", "format=duration:stream=codec_type,width,height,color_transfer", "-of", "json",
                    source.toString()), out, PROBE_LIMIT);
            if (result.exit() != 0) {
                throw unreadable();
            }
            return read(format, mapper.readTree(out.toFile()));
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted while reading the video", e);
        } finally {
            Files.deleteIfExists(out);
        }
    }

    private static Probe read(String format, JsonNode root) {
        JsonNode video = null;
        boolean audio = false;
        for (JsonNode stream : root.path("streams")) {
            String type = stream.path("codec_type").asText();
            if (type.equals("video") && video == null) {
                video = stream;
            }
            audio |= type.equals("audio");
        }
        if (video == null) {
            throw new VideoRejectedException("tracks", "This file has no picture track.");
        }
        int width = video.path("width").asInt();
        int height = video.path("height").asInt();
        double seconds = root.path("format").path("duration").asDouble(0);
        if (width <= 0 || height <= 0 || seconds <= 0) {
            throw unreadable();
        }
        if (width > MAX_SOURCE_SIDE || height > MAX_SOURCE_SIDE) {
            throw new VideoRejectedException("too-large", "This video's pictures are too large to convert.");
        }
        long millis = Math.round(seconds * 1000);
        if (millis > ClipService.MAX_MILLIS) {
            throw new VideoRejectedException("too-long", "This video is longer than 10 minutes. Trim it first.");
        }
        String transfer = video.path("color_transfer").asText();
        return new Probe(format, width, height, millis, audio,
                transfer.equals("smpte2084") || transfer.equals("arib-std-b67"));
    }

    @Override
    public void convert(Path source, Probe probe, Path out, long maxBytes) throws IOException, InterruptedException {
        List<String> command = new ArrayList<>(List.of(ffmpeg, "-nostdin", "-v", "error", "-y",
                "-protocol_whitelist", "file", "-f", probe.format(), "-i", source.toString()));
        command.addAll(List.of("-map", "0:v:0", "-map", "0:a:0?", "-sn", "-dn", "-map_metadata", "-1",
                "-map_chapters", "-1", "-t", Long.toString(ClipService.MAX_MILLIS / 1000),
                "-vf", (probe.hdr() && zscale ? TONEMAP : "") + SCALE + ",format=yuv420p", "-fpsmax", "30",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-profile:v", "high", "-level", "4.0",
                "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", "-fs", Long.toString(maxBytes),
                "-f", "mp4", out.toString()));
        require(run(command, null, CONVERT_LIMIT));
    }

    @Override
    public void poster(Path video, long durationMillis, Path out) throws IOException, InterruptedException {
        String at = String.format(Locale.ROOT, "%.3f", Math.min(1000, durationMillis / 10) / 1000.0);
        require(run(List.of(ffmpeg, "-nostdin", "-v", "error", "-y", "-protocol_whitelist", "file", "-ss", at,
                "-f", "mov", "-i", video.toString(), "-frames:v", "1", "-q:v", "3", "-f", "image2", "-update", "1",
                out.toString()), null, PROBE_LIMIT));
    }

    /** The demuxer for the file's first bytes: MP4/QuickTime, Matroska/WebM or AVI; anything else is refused. */
    static String container(Path source) throws IOException {
        byte[] head;
        try (InputStream in = Files.newInputStream(source)) {
            head = in.readNBytes(12);
        }
        if (head.length == 12) {
            String start = new String(head, 0, 4, StandardCharsets.ISO_8859_1);
            String box = new String(head, 4, 4, StandardCharsets.ISO_8859_1);
            String form = new String(head, 8, 4, StandardCharsets.ISO_8859_1);
            if (box.equals("ftyp") || box.equals("moov") || box.equals("mdat") || box.equals("wide")) {
                return "mov";
            }
            if ((head[0] & 0xFF) == 0x1A && head[1] == 0x45 && (head[2] & 0xFF) == 0xDF && (head[3] & 0xFF) == 0xA3) {
                return "matroska";
            }
            if (start.equals("RIFF") && form.equals("AVI ")) {
                return "avi";
            }
        }
        throw new VideoRejectedException("not-video", "This is not a video we can read. Use an MP4, MOV, MKV, WebM "
                + "or AVI file.");
    }

    private static VideoRejectedException unreadable() {
        return new VideoRejectedException("malformed", "This video could not be read. It may be damaged.");
    }

    /** The message is for the server log only; callers show users their own fixed text. */
    private static void require(Run result) throws IOException {
        if (result.exit() != 0) {
            throw new IOException("ffmpeg ended with " + result.exit() + ": " + result.stderrTail());
        }
    }

    private boolean hasFilter(String name) {
        Path out = null;
        try {
            out = Files.createTempFile("filters-", ".txt");
            Run result = run(List.of(ffmpeg, "-hide_banner", "-filters"), out, PROBE_LIMIT);
            return result.exit() == 0 && Files.readString(out, StandardCharsets.ISO_8859_1).contains(" " + name + " ");
        } catch (IOException e) {
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        } finally {
            discard(out);
        }
    }

    private static boolean runs(String command) {
        try {
            return run(List.of(command, "-version"), null, PROBE_LIMIT).exit() == 0;
        } catch (IOException e) {
            return false;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /** How a run ended, with the end of what it said on stderr (server log only). */
    private record Run(int exit, String stderrTail) {
    }

    /**
     * Runs to the end or the limit; output goes to {@code stdout} or nowhere and stderr to a temp file, so no pipe can
     * fill and stall.
     */
    private static Run run(List<String> command, Path stdout, Duration limit) throws IOException, InterruptedException {
        Path stderr = Files.createTempFile("ffmpeg-err-", ".log");
        try {
            Process process = new ProcessBuilder(command)
                    .redirectOutput(stdout == null ? ProcessBuilder.Redirect.DISCARD
                            : ProcessBuilder.Redirect.to(stdout.toFile()))
                    .redirectError(ProcessBuilder.Redirect.to(stderr.toFile()))
                    .start();
            try {
                if (!process.waitFor(limit.toMillis(), TimeUnit.MILLISECONDS)) {
                    throw new IOException("The converter took too long");
                }
                return new Run(process.exitValue(), tail(stderr));
            } finally {
                if (process.isAlive()) {
                    process.destroyForcibly();
                    process.waitFor(10, TimeUnit.SECONDS);
                }
            }
        } finally {
            discard(stderr);
        }
    }

    private static String tail(Path file) {
        try (SeekableByteChannel in = Files.newByteChannel(file, StandardOpenOption.READ)) {
            ByteBuffer buffer = ByteBuffer.allocate((int) Math.min(in.size(), STDERR_TAIL_BYTES));
            in.position(in.size() - buffer.capacity());
            in.read(buffer);
            return new String(buffer.array(), 0, buffer.position(), StandardCharsets.UTF_8).strip();
        } catch (IOException e) {
            return "(no error output)";
        }
    }

    private static void discard(Path file) {
        if (file != null) {
            try {
                Files.deleteIfExists(file);
            } catch (IOException e) {
                log.warn("Could not remove a temporary converter file");
            }
        }
    }
}
