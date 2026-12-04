package com.ourstory.video;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Test fixture: writes small, real MP4 files with an H.264 track that browsers play, with no encoder. Every macroblock
 * is I_PCM (raw samples, baseline profile), so the bitstream is a few header fields and then the pixels. Knobs build
 * the hostile and private variants the validator must catch: an HEVC sample entry, phone location data in udta/meta,
 * an XMP uuid, fragments, a second video track, odd box sizes.
 */
public final class Mp4Builder {

    private int width = 64;
    private int height = 64;
    private int frames = 4;
    private int fps = 2;
    private String brand = "isom";
    private String codec = "avc1";
    private boolean audio;
    private boolean secondVideo;
    private boolean metadataTrack;
    private boolean fragmented;
    private boolean mvexOnly;
    private boolean noMoov;
    private boolean noMdat;
    private boolean twoMoov;
    private String udtaLocation;
    private String metaIso6709;
    private boolean xmpUuid;
    private boolean topLevelMeta;
    private long creationTime;
    private int durationSeconds = -1;
    private boolean moovVersion1;
    private Long rawDuration;
    private int mediaSeconds = -1;
    private int tkhdWidth = -1;
    private int tkhdHeight = -1;
    private boolean shortMvhd;
    private boolean shortTkhd;
    private String handlerName = "VideoHandler";
    private byte[] mdatTail = new byte[0];
    private final List<byte[]> topBoxes = new ArrayList<>();
    private final List<byte[]> moovChildren = new ArrayList<>();
    private final List<byte[]> entryChildren = new ArrayList<>();
    private final Map<String, List<byte[]>> plants = new HashMap<>();
    private boolean hdlrAfterMinf;
    private boolean noVideoHandler;
    private int audioVersion;
    private boolean audioWave;
    private String audioCodec = "mp4a";
    private boolean moovLast;
    private boolean wideBeforeMdat;
    private byte[] metadataSample;
    private Long metadataChunkOffset;

    public Mp4Builder size(int w, int h) { this.width = w; this.height = h; return this; }
    public Mp4Builder frames(int n) { this.frames = n; return this; }
    public Mp4Builder fps(int f) { this.fps = f; return this; }
    public Mp4Builder brand(String b) { this.brand = b; return this; }
    public Mp4Builder codec(String c) { this.codec = c; return this; }
    public Mp4Builder withAudio() { this.audio = true; return this; }
    public Mp4Builder withSecondVideoTrack() { this.secondVideo = true; return this; }
    public Mp4Builder withMetadataTrack() { this.metadataTrack = true; return this; }
    public Mp4Builder fragmented() { this.fragmented = true; return this; }
    /** Declares fragments (moov/mvex) without any moof box following. */
    public Mp4Builder withMvexOnly() { this.mvexOnly = true; return this; }
    public Mp4Builder withoutMoov() { this.noMoov = true; return this; }
    public Mp4Builder withoutMdat() { this.noMdat = true; return this; }
    public Mp4Builder withTwoMoov() { this.twoMoov = true; return this; }
    /** A phone's location in moov/udta/©xyz, e.g. "+40.7128-074.0060/". */
    public Mp4Builder withUdtaLocation(String iso6709) { this.udtaLocation = iso6709; return this; }
    /** A location in moov/meta (keys + ilst) under com.apple.quicktime.location.ISO6709. */
    public Mp4Builder withMetaLocation(String iso6709) { this.metaIso6709 = iso6709; return this; }
    public Mp4Builder withXmpUuid() { this.xmpUuid = true; return this; }
    public Mp4Builder withTopLevelMeta() { this.topLevelMeta = true; return this; }
    public Mp4Builder creationTime(long seconds) { this.creationTime = seconds; return this; }
    /** Declares this duration in mvhd/tkhd/mdhd regardless of the frames (to test the cap). */
    public Mp4Builder declaredSeconds(int s) { this.durationSeconds = s; return this; }
    /** Writes mvhd/tkhd/mdhd as version 1 (64-bit times). */
    public Mp4Builder version1Headers() { this.moovVersion1 = true; return this; }
    /** Writes this exact duration value into mvhd/tkhd/mdhd (version 1 takes it as a signed 64-bit number). */
    public Mp4Builder rawDuration(long value) { this.rawDuration = value; return this; }
    /** Declares this duration in the media header (mdhd) only; mvhd keeps the real one. */
    public Mp4Builder mediaSeconds(int s) { this.mediaSeconds = s; return this; }
    /** Writes these dimensions into tkhd only; the sample description keeps the real size. */
    public Mp4Builder tkhdSize(int w, int h) { this.tkhdWidth = w; this.tkhdHeight = h; return this; }
    /** An mvhd with nothing after its header. */
    public Mp4Builder shortMvhd() { this.shortMvhd = true; return this; }
    /** A video tkhd with nothing after its header. */
    public Mp4Builder shortTkhd() { this.shortTkhd = true; return this; }
    /** The name in the video track's hdlr. */
    public Mp4Builder handlerName(String name) { this.handlerName = name; return this; }
    /** Bytes appended to the picture data, after the samples (as some cameras embed in the stream). */
    public Mp4Builder mdatTail(byte[] bytes) { this.mdatTail = bytes; return this; }
    /** A whole box placed at the top level between ftyp and moov. */
    public Mp4Builder topLevelBox(byte[] box) { this.topBoxes.add(box); return this; }
    /** A whole box placed inside moov, after the tracks. */
    public Mp4Builder moovChild(byte[] box) { this.moovChildren.add(box); return this; }
    /** A whole box placed inside the video sample entry, after avcC. */
    public Mp4Builder sampleEntryChild(byte[] box) { this.entryChildren.add(box); return this; }
    /**
     * A whole box placed at {@code level} of the video track (trak, mdia, minf, dinf, stbl, edts; edts is then written)
     * or in the sound sample entry ("sound", after its codec boxes).
     */
    public Mp4Builder plant(String level, byte[] box) { plants.computeIfAbsent(level, k -> new ArrayList<>()).add(box); return this; }
    /** The video track's hdlr after its minf, as some writers order them. */
    public Mp4Builder hdlrAfterMinf() { this.hdlrAfterMinf = true; return this; }
    /** The video track without any hdlr. */
    public Mp4Builder withoutVideoHandler() { this.noVideoHandler = true; return this; }
    /** The sound sample description's version (QuickTime 0, 1 or 2; others to test the refusal). Implies a sound track. */
    public Mp4Builder audioVersion(int version) { this.audio = true; this.audioVersion = version; return this; }
    /** QuickTime's `wave` box (frma + esds) inside the sound sample entry. Implies a sound track. */
    public Mp4Builder audioWave() { this.audio = true; this.audioWave = true; return this; }
    /** The sound sample entry's type. Implies a sound track. */
    public Mp4Builder audioCodec(String type) { this.audio = true; this.audioCodec = type; return this; }
    /** The movie after the picture data, as cameras write it. */
    public Mp4Builder moovLast() { this.moovLast = true; return this; }
    /**
     * Shaped as an iPhone's QuickTime file: brand "qt  ", a `wide` box before the picture data, the movie last and a
     * sound track with a version 1 QuickTime sound description holding `wave`.
     */
    public Mp4Builder quickTimeShape() {
        brand = "qt  ";
        wideBeforeMdat = true;
        moovLast = true;
        return audioVersion(1).audioWave();
    }
    /** A timed-metadata (mebx) track whose one sample, these bytes, sits in the picture data after the video. */
    public Mp4Builder metadataSample(byte[] sample) { this.metadataTrack = true; this.metadataSample = sample; return this; }
    /** Points the metadata track's chunk at this absolute file offset instead. */
    public Mp4Builder metadataChunkOffset(long offset) { this.metadataChunkOffset = offset; return this; }

    static final byte[] XMP_UUID = {(byte) 0xBE, 0x7A, (byte) 0xCF, (byte) 0xCB, (byte) 0x97, (byte) 0xA9, 0x42,
            (byte) 0xE8, (byte) 0x9C, 0x71, (byte) 0x99, (byte) 0x94, (byte) 0x91, (byte) 0xE3, (byte) 0xAF, (byte) 0xAC};

    public byte[] build() {
        List<byte[]> samples = new ArrayList<>();
        for (int f = 0; f < frames; f++) {
            samples.add(lengthPrefixed(idrSlice(f)));
        }
        int timescale = 1000;
        int delta = timescale / fps;
        long mediaDuration = rawDuration != null ? rawDuration
                : durationSeconds >= 0 ? (long) durationSeconds * timescale : (long) frames * delta;

        byte[] ftyp = box("ftyp", ascii(brand), u32(512), ascii("isom"), ascii("iso2"), ascii("avc1"), ascii("mp41"));
        byte[] top = topLevelMeta ? box("meta", u32(0), box("hdlr", u32(0), u32(0), ascii("mdir"), new byte[12], new byte[] {0})) : new byte[0];
        byte[] xmp = xmpUuid ? box("uuid", XMP_UUID, "<x:xmpmeta>GPS 40.7128 -74.0060</x:xmpmeta>".getBytes(StandardCharsets.UTF_8)) : new byte[0];
        top = concat(top, concat(topBoxes.toArray(byte[][]::new)));

        byte[] wide = wideBeforeMdat ? box("wide") : new byte[0];
        byte[] pictures = concat(samples.toArray(byte[][]::new));
        byte[] meta = metadataSample == null ? new byte[0] : metadataSample;
        byte[] mdatPayload = concat(pictures, meta, mdatTail);
        int mdatHeader = 8;
        byte[] mdat = noMdat ? new byte[0] : box("mdat", mdatPayload);
        byte[] extra = new byte[0];
        if (fragmented) {
            extra = box("moof", box("mfhd", u32(0), u32(1)));
        }
        if (moovLast) {
            long offset = ftyp.length + top.length + xmp.length + wide.length + mdatHeader;
            byte[] moov = moov(samples, timescale, delta, mediaDuration, offset, offset + pictures.length);
            return concat(ftyp, top, xmp, wide, mdat, noMoov ? new byte[0] : moov, extra);
        }
        // moov is written twice: first to learn its size, then with the real chunk offset
        byte[] moov = moov(samples, timescale, delta, mediaDuration, 0, 0);
        long offset = ftyp.length + top.length + xmp.length + moov.length + wide.length + mdatHeader;
        moov = moov(samples, timescale, delta, mediaDuration, offset, offset + pictures.length);
        byte[] second = twoMoov ? moov : new byte[0];
        return concat(ftyp, top, xmp, noMoov ? new byte[0] : moov, wide, mdat, extra, second);
    }

    private List<byte[]> planted(String level) {
        return plants.getOrDefault(level, List.of());
    }

    private byte[] moov(List<byte[]> samples, int timescale, int delta, long duration, long chunkOffset,
            long metadataOffset) {
        List<byte[]> parts = new ArrayList<>();
        parts.add(mvhd(timescale, duration));
        parts.add(videoTrak(1, samples, timescale, delta, duration, chunkOffset, codec));
        int next = 2;
        if (secondVideo) {
            parts.add(videoTrak(next++, samples, timescale, delta, duration, chunkOffset, "avc1"));
        }
        if (audio) {
            byte[] more = audioVersion == 1 ? new byte[16] : audioVersion == 2 ? new byte[36] : new byte[0];
            byte[] wave = audioWave ? box("wave", box("frma", ascii("mp4a")), fullBox("esds", 0, 0, new byte[8])) : new byte[0];
            byte[] entry = box(audioCodec, new byte[6], u16(1), u16(audioVersion), u16(0), u32(0), u16(2), u16(16),
                    u16(0), u16(0), u32(44100 << 16), more, wave, concat(planted("sound").toArray(byte[][]::new)));
            parts.add(otherTrak(next++, "soun", entry, timescale, duration, null));
        }
        if (metadataTrack) {
            long at = metadataChunkOffset != null ? metadataChunkOffset : metadataOffset;
            parts.add(otherTrak(next++, "meta", box("mebx", new byte[6], u16(1)), timescale, duration,
                    metadataSample == null ? null : new long[] {metadataSample.length, at}));
        }
        if (fragmented || mvexOnly) {
            parts.add(box("mvex", fullBox("trex", 0, 0, u32(1), u32(1), u32(0), u32(0), u32(0))));
        }
        if (udtaLocation != null) {
            byte[] text = udtaLocation.getBytes(StandardCharsets.UTF_8);
            parts.add(box("udta", box("©xyz", u16(text.length), u16(0x15C7), text)));
        }
        if (metaIso6709 != null) {
            byte[] key = "com.apple.quicktime.location.ISO6709".getBytes(StandardCharsets.UTF_8);
            byte[] value = metaIso6709.getBytes(StandardCharsets.UTF_8);
            parts.add(box("meta", u32(0),
                    box("hdlr", u32(0), u32(0), ascii("mdta"), new byte[12], new byte[] {0}),
                    box("keys", u32(0), u32(1), u32(8 + key.length), ascii("mdta"), key),
                    box("ilst", concat(u32(8 + 16 + value.length), u32(1),
                            box("data", u32(1), u32(0), value)))));
        }
        parts.addAll(moovChildren);
        return box("moov", parts.toArray(byte[][]::new));
    }

    private byte[] mvhd(int timescale, long duration) {
        if (shortMvhd) {
            return box("mvhd");
        }
        byte[] times = times(timescale, duration);
        return fullBox("mvhd", moovVersion1 ? 1 : 0, 0, times, u32(0x00010000), u16(0x0100), new byte[10], matrix(),
                new byte[24], u32(10));
    }

    private byte[] times(int timescale, long duration) {
        return moovVersion1
                ? concat(u64(creationTime), u64(creationTime), u32(timescale), u64(duration))
                : concat(u32((int) creationTime), u32((int) creationTime), u32(timescale), u32((int) duration));
    }

    private byte[] tkhd(int trackId, long duration, int w, int h) {
        byte[] head = moovVersion1
                ? concat(u64(creationTime), u64(creationTime), u32(trackId), u32(0), u64(duration))
                : concat(u32((int) creationTime), u32((int) creationTime), u32(trackId), u32(0), u32((int) duration));
        return fullBox("tkhd", moovVersion1 ? 1 : 0, 3, head, new byte[8], u16(0), u16(0), u16(0), u16(0), matrix(),
                u32(w << 16), u32(h << 16));
    }

    private byte[] mdhd(int timescale, long duration) {
        long media = mediaSeconds >= 0 ? (long) mediaSeconds * timescale : duration;
        return fullBox("mdhd", moovVersion1 ? 1 : 0, 0, times(timescale, media), u16(0x55C4), u16(0));
    }

    private byte[] videoTrak(int id, List<byte[]> samples, int timescale, int delta, long duration, long chunkOffset,
            String entryType) {
        byte[] avcC = box(entryType.startsWith("hv") || entryType.startsWith("he") ? "hvcC" : "avcC", u8(1), u8(66), u8(0xC0), u8(10), u8(0xFF), u8(0xE1),
                u16(sps().length), sps(), u8(1), u16(pps().length), pps());
        byte[] entry = box(entryType, new byte[6], u16(1), new byte[16], u16(width), u16(height), u32(0x00480000),
                u32(0x00480000), u32(0), u16(1), new byte[32], u16(0x18), u16(0xFFFF), avcC,
                concat(entryChildren.toArray(byte[][]::new)));
        ByteArrayOutputStream sizes = new ByteArrayOutputStream();
        for (byte[] s : samples) {
            sizes.writeBytes(u32(s.length));
        }
        byte[] stbl = box("stbl",
                fullBox("stsd", 0, 0, u32(1), entry),
                fullBox("stts", 0, 0, u32(1), u32(samples.size()), u32(delta)),
                fullBox("stsc", 0, 0, u32(1), u32(1), u32(samples.size()), u32(1)),
                fullBox("stsz", 0, 0, u32(0), u32(samples.size()), sizes.toByteArray()),
                fullBox("stco", 0, 0, u32(1), u32((int) chunkOffset)),
                concat(planted("stbl").toArray(byte[][]::new)));
        byte[] minf = box("minf", fullBox("vmhd", 0, 1, new byte[8]),
                box("dinf", fullBox("dref", 0, 0, u32(1), fullBox("url ", 0, 1)), concat(planted("dinf").toArray(byte[][]::new))),
                stbl, concat(planted("minf").toArray(byte[][]::new)));
        byte[] hdlr = noVideoHandler ? new byte[0] : fullBox("hdlr", 0, 0, u32(0), ascii("vide"), new byte[12], (handlerName + "\0").getBytes(StandardCharsets.ISO_8859_1));
        byte[] mdia = hdlrAfterMinf
                ? box("mdia", mdhd(timescale, duration), minf, hdlr, concat(planted("mdia").toArray(byte[][]::new)))
                : box("mdia", mdhd(timescale, duration), hdlr, minf, concat(planted("mdia").toArray(byte[][]::new)));
        byte[] header = shortTkhd && id == 1 ? box("tkhd")
                : tkhd(id, duration, tkhdWidth >= 0 ? tkhdWidth : width, tkhdHeight >= 0 ? tkhdHeight : height);
        byte[] edts = plants.containsKey("edts")
                ? box("edts", fullBox("elst", 0, 0, u32(1), u32((int) duration), u32(0), u16(1), u16(0)),
                        concat(planted("edts").toArray(byte[][]::new)))
                : new byte[0];
        return box("trak", header, edts, mdia, concat(planted("trak").toArray(byte[][]::new)));
    }

    /** {@code sample}: {size, absolute offset} of the track's one sample, or null for a track without samples. */
    private byte[] otherTrak(int id, String handler, byte[] entry, int timescale, long duration, long[] sample) {
        byte[] stbl = sample == null
                ? box("stbl", fullBox("stsd", 0, 0, u32(1), entry), fullBox("stts", 0, 0, u32(0)),
                        fullBox("stsc", 0, 0, u32(0)), fullBox("stsz", 0, 0, u32(0), u32(0)), fullBox("stco", 0, 0, u32(0)))
                : box("stbl", fullBox("stsd", 0, 0, u32(1), entry), fullBox("stts", 0, 0, u32(1), u32(1), u32(1000)),
                        fullBox("stsc", 0, 0, u32(1), u32(1), u32(1), u32(1)),
                        fullBox("stsz", 0, 0, u32((int) sample[0]), u32(1)),
                        fullBox("stco", 0, 0, u32(1), u32((int) sample[1])));
        byte[] minf = box("minf", fullBox("smhd", 0, 0, new byte[4]),
                box("dinf", fullBox("dref", 0, 0, u32(1), fullBox("url ", 0, 1))), stbl);
        byte[] mdia = box("mdia", mdhd(timescale, duration),
                fullBox("hdlr", 0, 0, u32(0), ascii(handler), new byte[12], "Handler\0".getBytes(StandardCharsets.US_ASCII)), minf);
        return box("trak", tkhd(id, duration, 0, 0), mdia);
    }

    // --- H.264, all I_PCM -------------------------------------------------------------------------------------

    private byte[] sps() {
        Bits b = new Bits();
        b.u(8, 66).u(8, 0xC0).u(8, 10).ue(0).ue(0).ue(2).ue(1).u(1, 0).ue(width / 16 - 1).ue(height / 16 - 1)
                .u(1, 1).u(1, 1).u(1, 0).u(1, 0).trailing();
        return nal(0x67, b.bytes());
    }

    private byte[] pps() {
        Bits b = new Bits();
        b.ue(0).ue(0).u(1, 0).u(1, 0).ue(0).ue(0).ue(0).u(1, 0).u(2, 0).se(0).se(0).se(0).u(1, 1).u(1, 0).u(1, 0)
                .trailing();
        return nal(0x68, b.bytes());
    }

    /** One IDR frame: every macroblock I_PCM, coloured by the frame number so a loop is visible. */
    private byte[] idrSlice(int frame) {
        Bits b = new Bits();
        b.ue(0).ue(7).ue(0).u(4, 0).ue(frame % 2).u(1, 0).u(1, 0).se(0).ue(1);
        int mbs = (width / 16) * (height / 16);
        int luma = 40 + (frame * 50) % 180;
        for (int mb = 0; mb < mbs; mb++) {
            b.ue(25).align();
            for (int i = 0; i < 256; i++) {
                b.u(8, Math.min(235, luma + (mb * 7 + i / 16) % 30));
            }
            for (int i = 0; i < 64; i++) {
                b.u(8, 90 + frame * 10);
            }
            for (int i = 0; i < 64; i++) {
                b.u(8, 160 - frame * 10);
            }
        }
        b.trailing();
        return nal(0x65, b.bytes());
    }

    /** A NAL unit: its header byte and the payload with emulation prevention. */
    private static byte[] nal(int header, byte[] rbsp) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(header);
        int zeros = 0;
        for (byte value : rbsp) {
            int v = value & 0xFF;
            if (zeros >= 2 && v <= 3) {
                out.write(3);
                zeros = 0;
            }
            out.write(v);
            zeros = v == 0 ? zeros + 1 : 0;
        }
        return out.toByteArray();
    }

    private static byte[] lengthPrefixed(byte[] nal) {
        return concat(u32(nal.length), nal);
    }

    /** A big-endian bit writer with exp-Golomb codes. */
    private static final class Bits {
        private final ByteArrayOutputStream out = new ByteArrayOutputStream();
        private int current;
        private int count;

        Bits u(int n, long value) {
            for (int i = n - 1; i >= 0; i--) {
                bit((int) ((value >> i) & 1));
            }
            return this;
        }

        Bits ue(int value) {
            long v = value + 1L;
            int len = 64 - Long.numberOfLeadingZeros(v);
            u(len - 1, 0);
            return u(len, v);
        }

        Bits se(int value) {
            return ue(value <= 0 ? -2 * value : 2 * value - 1);
        }

        Bits align() {
            while (count != 0) {
                bit(0);
            }
            return this;
        }

        Bits trailing() {
            bit(1);
            return align();
        }

        private void bit(int b) {
            current = (current << 1) | b;
            if (++count == 8) {
                out.write(current);
                current = 0;
                count = 0;
            }
        }

        byte[] bytes() {
            return out.toByteArray();
        }
    }

    // --- boxes ------------------------------------------------------------------------------------------------

    static byte[] box(String type, byte[]... parts) {
        byte[] payload = concat(parts);
        return concat(u32(8 + payload.length), type.getBytes(StandardCharsets.ISO_8859_1), payload);
    }

    static byte[] fullBox(String type, int version, int flags, byte[]... parts) {
        return box(type, concat(u32((version << 24) | flags), concat(parts)));
    }

    private static byte[] matrix() {
        return concat(u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000));
    }

    static byte[] ascii(String s) {
        return s.getBytes(StandardCharsets.ISO_8859_1);
    }

    static byte[] u8(int v) {
        return new byte[] {(byte) v};
    }

    static byte[] u16(int v) {
        return new byte[] {(byte) (v >> 8), (byte) v};
    }

    static byte[] u32(int v) {
        return ByteBuffer.allocate(4).putInt(v).array();
    }

    static byte[] u64(long v) {
        return ByteBuffer.allocate(8).putLong(v).array();
    }

    static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] p : parts) {
            out.writeBytes(p);
        }
        return out.toByteArray();
    }
}
