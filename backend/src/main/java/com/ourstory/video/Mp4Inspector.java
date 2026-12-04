package com.ourstory.video;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Checks an uploaded MP4 and takes out what a phone records about where and when, in place.
 *
 * <p>Kept: a plain (not fragmented) ISO MP4 or QuickTime file (what an iPhone records) with exactly one moov, at
 * least one mdat, exactly one H.264 video track, any sound tracks, no longer than 60 s and no larger than 1920x1080
 * either way round. Any other track (an iPhone's timed metadata, mebx, which may hold the location) is wiped: its
 * samples are zeroed inside mdat (each range checked to lie inside mdat and clear of the kept tracks' samples) and the
 * whole trak becomes a zeroed {@code free}. The walk reads only box headers and the few small boxes it needs, bounded in count (and
 * in depth by the fixed nesting of the boxes it enters); a box smaller than its header or reaching past its parent or
 * the file is refused.
 *
 * <p>Removed, by allowlist: at the top level only ftyp, moov and mdat are kept; inside the movie only the boxes needed
 * to play it (KEEP), and inside a sample entry only its codec boxes. Everything else (udta and its ©xyz location, meta
 * and the Apple location keys, uuid XMP, loci, free/skip/wide padding that may hold old metadata, any box we do not
 * know) is renamed {@code free} and zero-filled at the same size, so the sample offsets in stco/co64 still point at the
 * pictures. The creation and modification times in mvhd, tkhd and mdhd are zeroed. The file is then walked again and
 * refused unless every such box is a zeroed {@code free}, every time is zero and no location key name is left anywhere
 * outside the picture data (mdat is the pictures and is never changed).
 */
public final class Mp4Inspector {

    static final long MAX_MILLIS = 60_000;
    static final int MAX_LONG_SIDE = 1920;
    static final int MAX_SHORT_SIDE = 1080;
    static final int MAX_BOXES = 10_000;
    private static final int MAX_LEAF_BYTES = 1024 * 1024;
    private static final int MAX_SAMPLE_ENTRIES = 16;
    private static final int SCAN_CHUNK = 64 * 1024;
    private static final int SCAN_OVERLAP = 32;

    /** "qt  ": QuickTime, what an iPhone writes even on "Most Compatible"; the same strict rules apply. */
    private static final Set<String> BRANDS = Set.of("isom", "iso2", "mp41", "mp42", "avc1", "qt  ");
    /**
     * What each box we enter may hold and keep: the headers, the edit list, the track references, the media handler
     * and headers, the data reference and the sample tables (with the composition, sync and grouping tables H.264
     * and AAC playback uses). Anything else is zeroed. The keys nest in a fixed order (moov, trak, edts/mdia, minf,
     * dinf/stbl), which is what bounds the depth.
     */
    private static final Map<String, Set<String>> KEEP = Map.of(
            "moov", Set.of("mvhd", "trak", "iods"),
            "trak", Set.of("tkhd", "edts", "tref", "mdia"),
            "edts", Set.of("elst"),
            "mdia", Set.of("mdhd", "hdlr", "minf"),
            "minf", Set.of("vmhd", "smhd", "hdlr", "dinf", "stbl"),
            "dinf", Set.of("dref"),
            "stbl", Set.of("stsd", "stts", "stss", "ctts", "cslg", "stsc", "stsz", "stz2", "stco", "co64", "sdtp",
                    "sgpd", "sbgp"));
    /** A picture sample entry's boxes: the decoder setup, bit rate, pixel aspect, colour, clean aperture, fields. */
    private static final Set<String> VISUAL_ENTRY_KEEP = Set.of("avcC", "btrt", "pasp", "colr", "clap", "fiel");
    /** A sound sample entry's boxes: the decoder setup, bit rate, channel layout, QuickTime's sound wrapper. */
    private static final Set<String> AUDIO_ENTRY_KEEP = Set.of("esds", "btrt", "chan", "wave");
    /** The sample entries a picture track may use: H.264 (kept), and HEVC (read, then refused with its own hint). */
    private static final Set<String> VISUAL_TYPES = Set.of("avc1", "avc3", "hvc1", "hev1", "hvc2", "hev2");
    /** The sample entries a sound track may use: AAC (mp4a) and the plain PCM forms QuickTime writes (lpcm, sowt, twos). */
    private static final Set<String> SOUND_TYPES = Set.of("mp4a", "lpcm", "sowt", "twos");
    /** The most samples one track may declare, and the most all tracks together (kept and wiped) may. */
    private static final int MAX_SAMPLES = 2_000_000;
    private static final int MAX_SOUND_TRACKS = 2;
    /** A visual sample entry's fixed fields before its boxes (ISO 14496-12, 12.1.3), after the 8-byte header. */
    private static final int VISUAL_ENTRY_FIELDS = 78;
    private static final Set<String> H264 = Set.of("avc1", "avc3");
    private static final Set<String> HEVC = Set.of("hvc1", "hev1", "hvc2", "hev2");
    private static final List<byte[]> LEFTOVERS = List.of(
            new byte[] {(byte) 0xA9, 'x', 'y', 'z'},
            "ISO6709".getBytes(StandardCharsets.ISO_8859_1),
            "quicktime.location".getBytes(StandardCharsets.ISO_8859_1),
            "loci".getBytes(StandardCharsets.ISO_8859_1),
            "XMP_".getBytes(StandardCharsets.ISO_8859_1));

    /** What the editor is told about a kept video. */
    public record Facts(int width, int height, long durationMillis, boolean hasAudio) {}

    private Mp4Inspector() {}

    /**
     * Validates {@code file}, neutralises its metadata in place and checks the result.
     *
     * @throws VideoRejectedException when the file is not kept (the caller deletes it)
     */
    public static Facts clean(Path file) throws IOException {
        return clean(file, true);
    }

    /** {@code scrub} false skips the clean-up, so a test can prove the re-check refuses what it would leave. */
    static Facts clean(Path file, boolean scrub) throws IOException {
        try (FileChannel channel = FileChannel.open(file, StandardOpenOption.READ, StandardOpenOption.WRITE)) {
            Walk first = Walk.of(channel);
            Facts facts = first.facts();
            List<long[]> wiped = first.metadataSamples();
            if (scrub) {
                for (long[] range : wiped) {
                    zero(channel, range[0], range[1]);
                }
                for (Box box : first.scrubbed) {
                    neutralise(channel, box);
                }
                for (long[] field : first.timeFields) {
                    channel.write(ByteBuffer.allocate((int) field[1]), field[0]);
                }
                channel.force(false);
            }

            Walk again = Walk.of(channel);
            if (again.dirty() || again.nonZeroTimes() || again.leftovers()) {
                throw new VideoRejectedException("metadata", "The video's hidden details could not be removed.");
            }
            return facts;
        }
    }

    /** Renames the box {@code free} and zero-fills everything after its header (offsets elsewhere stay valid). */
    private static void neutralise(FileChannel channel, Box box) throws IOException {
        channel.write(ByteBuffer.wrap("free".getBytes(StandardCharsets.ISO_8859_1)), box.start + 4);
        zero(channel, box.payload(), box.end);
    }

    private static void zero(FileChannel channel, long from, long to) throws IOException {
        ByteBuffer zeros = ByteBuffer.allocate(64 * 1024);
        for (long at = from; at < to; ) {
            zeros.clear().limit((int) Math.min(zeros.capacity(), to - at));
            at += channel.write(zeros, at);
        }
    }

    private static VideoRejectedException malformed(String why) {
        return new VideoRejectedException("malformed", "This file is not a complete MP4 video (" + why + ").");
    }

    private record Box(String type, long start, int header, long end) {
        long payload() {
            return start + header;
        }
    }

    private static final class Track {
        Box trak;
        String handler;
        Box stsd;
        Box stsz;
        Box stz2;
        Box stsc;
        Box stco;
        Box co64;
        final List<String> entries = new ArrayList<>();
        int width;
        int height;
        long timescale;
        long duration;

        boolean kept() {
            return "vide".equals(handler) || "soun".equals(handler);
        }
    }

    /** One pass over the file: the structure, the facts and where the private parts are. */
    private static final class Walk {
        private final FileChannel channel;
        private final long size;
        private int boxes;
        private int moovs;
        private int mdats;
        private long timescale;
        private long duration;
        private final List<Track> tracks = new ArrayList<>();
        private final List<Box> scrubbed = new ArrayList<>();
        private final List<long[]> timeFields = new ArrayList<>();
        private final List<Box> mdatBoxes = new ArrayList<>();

        private Walk(FileChannel channel) throws IOException {
            this.channel = channel;
            this.size = channel.size();
        }

        static Walk of(FileChannel channel) throws IOException {
            Walk walk = new Walk(channel);
            walk.top();
            return walk;
        }

        private void top() throws IOException {
            if (size < 16) {
                throw notMp4();
            }
            ByteBuffer head = read(0, 12);
            if (!ascii(head, 4).equals("ftyp") || !BRANDS.contains(ascii(head, 8))) {
                throw notMp4();
            }
            Box ftyp = box(0, size);
            for (long at = ftyp.end; at < size; ) {
                Box box = box(at, size);
                switch (box.type) {
                    case "moov" -> {
                        moovs++;
                        children(box, null);
                    }
                    case "mdat" -> {
                        mdats++;
                        mdatBoxes.add(box);
                    }
                    case "moof", "mfra" -> throw fragmented();
                    default -> scrubbed.add(box);
                }
                at = box.end;
            }
            if (moovs != 1) {
                throw malformed(moovs == 0 ? "no movie header" : "more than one movie header");
            }
            if (mdats == 0) {
                throw malformed("no picture data");
            }
        }

        /** The boxes inside {@code parent} (one of the KEEP keys): kept and entered, or noted to be zeroed. */
        private void children(Box parent, Track track) throws IOException {
            Set<String> keep = KEEP.get(parent.type);
            for (long at = parent.payload(); at < parent.end; ) {
                Box box = box(at, parent.end);
                if (box.type.equals("mvex")) {
                    throw fragmented();
                }
                if (!keep.contains(box.type)) {
                    scrubbed.add(box);
                } else if (box.type.equals("trak")) {
                    Track added = new Track();
                    added.trak = box;
                    tracks.add(added);
                    children(box, added);
                    finish(added);
                } else if (KEEP.containsKey(box.type)) {
                    children(box, track);
                } else {
                    leaf(box, parent.type, track);
                }
                at = box.end;
            }
        }

        private void leaf(Box box, String parent, Track track) throws IOException {
            switch (box.type) {
                case "mvhd" -> {
                    if (parent.equals("moov")) {
                        long[] t = header(box, false);
                        timescale = t[0];
                        duration = t[1];
                    }
                }
                case "tkhd" -> {
                    if (track != null) {
                        ByteBuffer b = payload(box);
                        need(b, 1);
                        boolean v1 = b.get(0) == 1;
                        int dims = v1 ? 88 : 76;
                        need(b, dims + 8);
                        times(box, v1);
                        track.width = Math.max(track.width, b.getInt(dims) >>> 16);
                        track.height = Math.max(track.height, b.getInt(dims + 4) >>> 16);
                    }
                }
                case "mdhd" -> {
                    if (track != null) {
                        long[] t = header(box, true);
                        track.timescale = t[0];
                        track.duration = t[1];
                    }
                }
                case "hdlr" -> {
                    if (track != null && parent.equals("mdia")) {
                        ByteBuffer b = payload(box);
                        need(b, 12);
                        track.handler = ascii(b, 8);
                    }
                }
                case "stsd" -> {
                    if (track != null) {
                        track.stsd = box;
                    }
                }
                case "stsz" -> track.stsz = box;
                case "stz2" -> track.stz2 = box;
                case "stsc" -> track.stsc = box;
                case "stco" -> track.stco = box;
                case "co64" -> track.co64 = box;
                default -> {
                    // the other sample tables are left as they are
                }
            }
        }

        /** mvhd and mdhd: zeroes the times, returns {timescale, duration}. */
        private long[] header(Box box, boolean media) throws IOException {
            ByteBuffer b = payload(box);
            need(b, 1);
            boolean v1 = b.get(0) == 1;
            need(b, v1 ? 32 : 20);
            times(box, v1);
            long scale = Integer.toUnsignedLong(b.getInt(v1 ? 20 : 12));
            long length = v1 ? b.getLong(24) : Integer.toUnsignedLong(b.getInt(16));
            if (!v1 && length == 0xFFFF_FFFFL || v1 && length < 0) {
                length = Long.MAX_VALUE; // "unknown" (or a negative 64-bit value) counts as too long
            }
            if (scale == 0 && !media) {
                throw malformed("no time scale"); // a track's own scale is checked once it is known to be kept
            }
            return new long[] {scale, length};
        }

        /** Notes the creation and modification times (right after version and flags) to be zeroed. */
        private void times(Box box, boolean v1) {
            timeFields.add(new long[] {box.payload() + 4, v1 ? 16 : 8});
        }

        /**
         * A track read whole: a picture or sound track has its sample entries read (by their own type, whatever the
         * order of its boxes); any other track is wiped, the trak box itself zeroed. A track without a handler, or a
         * picture or sound track without a sample description, is refused.
         */
        private void finish(Track track) throws IOException {
            if (track.handler == null) {
                throw malformed("a track without a handler");
            }
            if (!track.kept()) {
                scrubbed.add(track.trak);
                return;
            }
            if (track.timescale == 0) {
                throw malformed("a track without a time scale");
            }
            if (track.stsd == null) {
                throw malformed("a track without a sample description");
            }
            sampleEntries(track.stsd, track);
        }

        private void sampleEntries(Box stsd, Track track) throws IOException {
            ByteBuffer b = payload(stsd);
            need(b, 8);
            long count = Integer.toUnsignedLong(b.getInt(4));
            if (count == 0 || count > MAX_SAMPLE_ENTRIES) {
                throw malformed("an unreadable sample description");
            }
            int at = 8;
            for (int i = 0; i < count; i++) {
                need(b, at + 8);
                long entrySize = Integer.toUnsignedLong(b.getInt(at));
                if (entrySize < 8 || at + entrySize > b.limit()) {
                    throw malformed("an unreadable sample description");
                }
                String type = ascii(b, at + 4);
                track.entries.add(type);
                boolean visual = "vide".equals(track.handler);
                if (visual && !VISUAL_TYPES.contains(type)) {
                    throw notH264();
                }
                if (!visual && !SOUND_TYPES.contains(type)) {
                    throw new VideoRejectedException("codec", "The sound in this video is in a format we do not take. "
                            + "Export it with AAC sound, or without sound.");
                }
                if (visual && entrySize >= 36) {
                    track.width = Math.max(track.width, Short.toUnsignedInt(b.getShort(at + 32)));
                    track.height = Math.max(track.height, Short.toUnsignedInt(b.getShort(at + 34)));
                }
                entryChildren(stsd, b, at, (int) entrySize, visual);
                at += (int) entrySize;
            }
        }

        /**
         * The boxes after a sample entry's fixed fields: a picture entry keeps its codec boxes, a sound entry (its
         * fields are longer in QuickTime's version 1 and 2 descriptions) keeps its own; anything else is zeroed.
         */
        private void entryChildren(Box stsd, ByteBuffer b, int entry, int entrySize, boolean visual) {
            int fields;
            Set<String> keep;
            if (visual) {
                fields = VISUAL_ENTRY_FIELDS;
                keep = VISUAL_ENTRY_KEEP;
            } else {
                need(b, entry + 18);
                int version = Short.toUnsignedInt(b.getShort(entry + 16));
                fields = switch (version) {
                    case 0 -> 28;
                    case 1 -> 44;
                    case 2 -> 64;
                    default -> throw malformed("an unreadable sound description");
                };
                keep = AUDIO_ENTRY_KEEP;
            }
            int end = entry + entrySize;
            int at = entry + 8 + fields;
            if (at > end) {
                throw malformed("an unreadable sample description");
            }
            while (at < end) {
                if (++boxes > MAX_BOXES) {
                    throw malformed("too many parts");
                }
                if (end - at < 8) {
                    throw malformed("a cut-off part");
                }
                long length = Integer.toUnsignedLong(b.getInt(at));
                if (length < 8 || length > end - at) {
                    throw malformed("a part with a broken size");
                }
                String type = ascii(b, at + 4);
                if (!keep.contains(type)) {
                    long start = stsd.payload() + at;
                    scrubbed.add(new Box(type, start, 8, start + length));
                }
                at += (int) length;
            }
        }

        Facts facts() throws IOException {
            if (timescale == 0) {
                throw malformed("no movie header");
            }
            List<Track> video = tracks.stream().filter(t -> "vide".equals(t.handler)).toList();
            if (video.size() != 1) {
                throw new VideoRejectedException("tracks", video.isEmpty() ? "This file has no picture track."
                        : "This video has more than one picture track.");
            }
            if (tracks.stream().filter(t -> "soun".equals(t.handler)).count() > MAX_SOUND_TRACKS) {
                throw new VideoRejectedException("tracks", "This video has more than " + MAX_SOUND_TRACKS
                        + " sound tracks.");
            }
            long samples = 0;
            for (Track t : tracks) {
                samples += sampleCount(t);
            }
            if (samples > MAX_SAMPLES) {
                throw malformed("too many samples");
            }
            Track v = video.get(0);
            if (v.entries.stream().anyMatch(HEVC::contains)) {
                throw new VideoRejectedException("hevc", "This video is HEVC (H.265), which not every browser plays. "
                        + "On an iPhone, set Settings > Camera > Formats to \"Most Compatible\" and film it again, or "
                        + "export it as \"Most Compatible\" (H.264).");
            }
            if (v.entries.isEmpty() || !H264.containsAll(v.entries)) {
                throw notH264();
            }
            long millis = millis(duration, timescale);
            for (Track t : tracks.stream().filter(Track::kept).toList()) {
                millis = Math.max(millis, millis(t.duration, t.timescale));
            }
            if (millis > MAX_MILLIS) {
                throw new VideoRejectedException("too-long", "This video is longer than 60 seconds. Trim it first.");
            }
            int longSide = Math.max(v.width, v.height);
            int shortSide = Math.min(v.width, v.height);
            if (longSide == 0 || longSide > MAX_LONG_SIDE || shortSide > MAX_SHORT_SIDE) {
                throw new VideoRejectedException("too-large", "This video is larger than 1920x1080. Export it at "
                        + "1080p or smaller.");
            }
            boolean audio = tracks.stream().anyMatch(t -> "soun".equals(t.handler));
            return new Facts(v.width, v.height, millis(duration, timescale), audio);
        }

        /**
         * The sample byte ranges ({start, end}) of the tracks that are wiped, each checked to lie inside an mdat's
         * payload and to overlap no sample of a kept track.
         */
        List<long[]> metadataSamples() throws IOException {
            List<Track> wiped = tracks.stream().filter(t -> !t.kept()).toList();
            if (wiped.isEmpty()) {
                return List.of();
            }
            List<long[]> kept = new ArrayList<>();
            for (Track t : tracks.stream().filter(Track::kept).toList()) {
                kept.addAll(sampleRanges(t));
            }
            kept.sort((a, b) -> Long.compare(a[0], b[0]));
            List<long[]> out = new ArrayList<>();
            for (Track t : wiped) {
                for (long[] r : sampleRanges(t)) {
                    if (mdatBoxes.stream().noneMatch(m -> r[0] >= m.payload() && r[1] <= m.end)) {
                        throw malformed("a metadata sample outside the picture data");
                    }
                    if (overlaps(kept, r)) {
                        throw malformed("a metadata sample on top of the pictures");
                    }
                    out.add(r);
                }
            }
            return out;
        }

        private static boolean overlaps(List<long[]> sorted, long[] r) {
            int lo = 0;
            int hi = sorted.size() - 1;
            while (lo <= hi) {
                int mid = (lo + hi) >>> 1;
                long[] k = sorted.get(mid);
                if (k[1] <= r[0]) {
                    lo = mid + 1;
                } else if (k[0] >= r[1]) {
                    hi = mid - 1;
                } else {
                    return true;
                }
            }
            return false;
        }

        /** Where each sample of {@code t} lies in the file, from its sizes, chunk offsets and sample-to-chunk map. */
        private List<long[]> sampleRanges(Track t) throws IOException {
            long[] sizes = sampleSizes(t);
            if (sizes.length == 0) {
                return List.of();
            }
            long[] chunks = chunkOffsets(t);
            ByteBuffer stsc = t.stsc == null ? null : payload(t.stsc);
            if (stsc == null || chunks.length == 0) {
                throw malformed("a track with samples but no chunks");
            }
            need(stsc, 8);
            long runs = Integer.toUnsignedLong(stsc.getInt(4));
            need(stsc, (int) Math.min(Integer.MAX_VALUE, 8 + runs * 12));
            List<long[]> out = new ArrayList<>();
            int sample = 0;
            for (int run = 0; run < runs && sample < sizes.length; run++) {
                long first = Integer.toUnsignedLong(stsc.getInt(8 + run * 12));
                long perChunk = Integer.toUnsignedLong(stsc.getInt(12 + run * 12));
                long last = run + 1 < runs ? Integer.toUnsignedLong(stsc.getInt(8 + (run + 1) * 12)) - 1 : chunks.length;
                if (first < 1 || last > chunks.length || last < first - 1) {
                    throw malformed("an unreadable sample-to-chunk table");
                }
                for (long c = first; c <= last && sample < sizes.length; c++) {
                    long at = chunks[(int) (c - 1)];
                    for (long i = 0; i < perChunk && sample < sizes.length; i++) {
                        long end = at + sizes[sample++];
                        if (end < at || end > size) {
                            throw malformed("a sample past the end of the file");
                        }
                        out.add(new long[] {at, end});
                        at = end;
                    }
                }
            }
            if (sample < sizes.length) {
                throw malformed("samples that belong to no chunk");
            }
            return out;
        }

        /** The sample count a track declares in its size table (read from the header only, nothing allocated). */
        private long sampleCount(Track t) throws IOException {
            Box table = t.stsz != null ? t.stsz : t.stz2;
            if (table == null) {
                return 0;
            }
            ByteBuffer b = payload(table);
            need(b, 12);
            return Integer.toUnsignedLong(b.getInt(8));
        }

        private long[] sampleSizes(Track t) throws IOException {
            if (t.stsz != null) {
                ByteBuffer b = payload(t.stsz);
                need(b, 12);
                long uniform = Integer.toUnsignedLong(b.getInt(4));
                long count = Integer.toUnsignedLong(b.getInt(8));
                if (count > MAX_SAMPLES) {
                    throw malformed("too many samples");
                }
                long[] sizes = new long[(int) count];
                if (uniform == 0) {
                    need(b, (int) (12 + count * 4));
                }
                for (int i = 0; i < count; i++) {
                    sizes[i] = uniform != 0 ? uniform : Integer.toUnsignedLong(b.getInt(12 + i * 4));
                }
                return sizes;
            }
            if (t.stz2 != null) {
                ByteBuffer b = payload(t.stz2);
                need(b, 12);
                int field = b.get(7) & 0xFF;
                long count = Integer.toUnsignedLong(b.getInt(8));
                if (count > MAX_SAMPLES || field != 4 && field != 8 && field != 16) {
                    throw malformed("an unreadable sample size table");
                }
                need(b, (int) (12 + (count * field + 7) / 8));
                long[] sizes = new long[(int) count];
                for (int i = 0; i < count; i++) {
                    sizes[i] = switch (field) {
                        case 4 -> (b.get(12 + i / 2) >> (i % 2 == 0 ? 4 : 0)) & 0x0F;
                        case 8 -> b.get(12 + i) & 0xFF;
                        default -> Short.toUnsignedInt(b.getShort(12 + i * 2));
                    };
                }
                return sizes;
            }
            return new long[0];
        }

        private long[] chunkOffsets(Track t) throws IOException {
            Box table = t.co64 != null ? t.co64 : t.stco;
            if (table == null) {
                return new long[0];
            }
            boolean wide = table == t.co64;
            ByteBuffer b = payload(table);
            need(b, 8);
            long count = Integer.toUnsignedLong(b.getInt(4));
            if (count > MAX_SAMPLES) {
                throw malformed("too many chunks");
            }
            need(b, (int) (8 + count * (wide ? 8 : 4)));
            long[] offsets = new long[(int) count];
            for (int i = 0; i < count; i++) {
                offsets[i] = wide ? b.getLong(8 + i * 8) : Integer.toUnsignedLong(b.getInt(8 + i * 4));
                if (offsets[i] < 0) {
                    throw malformed("a chunk past the end of the file");
                }
            }
            return offsets;
        }

        private static long millis(long length, long scale) {
            if (scale == 0) {
                return 0;
            }
            return length > Long.MAX_VALUE / 1000 ? Long.MAX_VALUE : length * 1000 / scale;
        }

        /** Whether a box that was to be zeroed is anything but a {@code free} box full of zeros. */
        boolean dirty() throws IOException {
            for (Box box : scrubbed) {
                if (!box.type.equals("free")) {
                    return true;
                }
                for (long at = box.payload(); at < box.end; at += SCAN_CHUNK) {
                    ByteBuffer chunk = read(at, (int) Math.min(SCAN_CHUNK, box.end - at));
                    while (chunk.hasRemaining()) {
                        if (chunk.get() != 0) {
                            return true;
                        }
                    }
                }
            }
            return false;
        }

        boolean nonZeroTimes() throws IOException {
            for (long[] field : timeFields) {
                ByteBuffer b = read(field[0], (int) field[1]);
                while (b.hasRemaining()) {
                    if (b.get() != 0) {
                        return true;
                    }
                }
            }
            return false;
        }

        /** Whether a location key name is left anywhere outside the picture data. */
        boolean leftovers() throws IOException {
            long from = 0;
            for (Box mdat : mdatBoxes) {
                if (scan(from, mdat.payload())) {
                    return true;
                }
                from = mdat.end;
            }
            return scan(from, size);
        }

        private boolean scan(long from, long to) throws IOException {
            for (long at = from; at < to; at += SCAN_CHUNK - SCAN_OVERLAP) {
                int length = (int) Math.min(SCAN_CHUNK, to - at);
                byte[] chunk = new byte[length];
                read(at, length).get(chunk);
                for (byte[] needle : LEFTOVERS) {
                    if (contains(chunk, needle)) {
                        return true;
                    }
                }
                if (at + length >= to) {
                    break;
                }
            }
            return false;
        }

        // --- reading ----------------------------------------------------------------------------------------

        private Box box(long at, long limit) throws IOException {
            if (++boxes > MAX_BOXES) {
                throw malformed("too many parts");
            }
            if (limit - at < 8) {
                throw malformed("a cut-off part");
            }
            ByteBuffer b = read(at, 8);
            long length = Integer.toUnsignedLong(b.getInt(0));
            String type = ascii(b, 4);
            int header = 8;
            if (length == 1) {
                if (limit - at < 16) {
                    throw malformed("a cut-off part");
                }
                length = read(at + 8, 8).getLong(0);
                header = 16;
                if (length < 16) {
                    throw malformed("a part with a broken size");
                }
            } else if (length == 0) {
                if (limit != size) {
                    throw malformed("a part with a broken size");
                }
                length = limit - at;
            } else if (length < 8) {
                throw malformed("a part with a broken size");
            }
            if (length > limit - at) {
                throw malformed("a part reaching past its end");
            }
            return new Box(type, at, header, at + length);
        }

        private ByteBuffer payload(Box box) throws IOException {
            long length = box.end - box.payload();
            if (length > MAX_LEAF_BYTES) {
                throw malformed("an oversized header");
            }
            return read(box.payload(), (int) length);
        }

        private ByteBuffer read(long at, int length) throws IOException {
            ByteBuffer b = ByteBuffer.allocate(length);
            while (b.hasRemaining()) {
                if (channel.read(b, at + b.position()) < 0) {
                    throw malformed("a cut-off part");
                }
            }
            return b.flip();
        }

        private static void need(ByteBuffer b, int length) {
            if (b.limit() < length) {
                throw malformed("a header that is too short");
            }
        }

        private static String ascii(ByteBuffer b, int at) {
            byte[] chars = new byte[4];
            b.get(at, chars);
            return new String(chars, StandardCharsets.ISO_8859_1);
        }

        private static boolean contains(byte[] data, byte[] needle) {
            outer:
            for (int i = 0; i + needle.length <= data.length; i++) {
                for (int j = 0; j < needle.length; j++) {
                    if (data[i + j] != needle[j]) {
                        continue outer;
                    }
                }
                return true;
            }
            return false;
        }

        private static VideoRejectedException notMp4() {
            return new VideoRejectedException("not-mp4", "This file is not an MP4 video.");
        }

        private static VideoRejectedException notH264() {
            return new VideoRejectedException("codec", "Only H.264 videos can be used. Export it again as "
                    + "\"Most Compatible\" (H.264).");
        }

        private static VideoRejectedException fragmented() {
            return new VideoRejectedException("fragmented", "This video is stored in fragments, which is not "
                    + "supported. Export it again as a normal MP4.");
        }
    }
}
