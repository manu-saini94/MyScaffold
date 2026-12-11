package com.ourstory.video;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.List;

/** The second look at a cleaned MP4: refuses it unless everything that was to be wiped really is. */
final class Mp4Recheck {

    private static final int SCAN_CHUNK = 64 * 1024;
    private static final int SCAN_OVERLAP = 32;
    private static final List<byte[]> LEFTOVERS = List.of(
            new byte[] {(byte) 0xA9, 'x', 'y', 'z'},
            "ISO6709".getBytes(StandardCharsets.ISO_8859_1),
            "quicktime.location".getBytes(StandardCharsets.ISO_8859_1),
            "loci".getBytes(StandardCharsets.ISO_8859_1),
            "XMP_".getBytes(StandardCharsets.ISO_8859_1));

    @FunctionalInterface
    interface Reader {
        ByteBuffer read(long at, int length) throws IOException;
    }

    private final Reader reader;
    private final long size;
    private final List<Mp4Inspector.Box> scrubbed;
    private final List<long[]> timeFields;
    private final List<Mp4Inspector.Box> mdatBoxes;

    Mp4Recheck(Reader reader, long size, List<Mp4Inspector.Box> scrubbed, List<long[]> timeFields,
            List<Mp4Inspector.Box> mdatBoxes) {
        this.reader = reader;
        this.size = size;
        this.scrubbed = scrubbed;
        this.timeFields = timeFields;
        this.mdatBoxes = mdatBoxes;
    }

    boolean leftAnything() throws IOException {
        return dirty() || nonZeroTimes() || leftovers();
    }

    /** Whether a box that was to be zeroed is anything but a {@code free} box full of zeros. */
    private boolean dirty() throws IOException {
        for (Mp4Inspector.Box box : scrubbed) {
            if (!box.type().equals("free")) {
                return true;
            }
            for (long at = box.payload(); at < box.end(); at += SCAN_CHUNK) {
                if (anyNonZero(reader.read(at, (int) Math.min(SCAN_CHUNK, box.end() - at)))) {
                    return true;
                }
            }
        }
        return false;
    }

    private boolean nonZeroTimes() throws IOException {
        for (long[] field : timeFields) {
            if (anyNonZero(reader.read(field[0], (int) field[1]))) {
                return true;
            }
        }
        return false;
    }

    private static boolean anyNonZero(ByteBuffer b) {
        while (b.hasRemaining()) {
            if (b.get() != 0) {
                return true;
            }
        }
        return false;
    }

    /** Whether a location key name is left anywhere outside the picture data. */
    private boolean leftovers() throws IOException {
        long from = 0;
        for (Mp4Inspector.Box mdat : mdatBoxes) {
            if (scan(from, mdat.payload())) {
                return true;
            }
            from = mdat.end();
        }
        return scan(from, size);
    }

    private boolean scan(long from, long to) throws IOException {
        for (long at = from; at < to; at += SCAN_CHUNK - SCAN_OVERLAP) {
            int length = (int) Math.min(SCAN_CHUNK, to - at);
            byte[] chunk = new byte[length];
            reader.read(at, length).get(chunk);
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
}
