package com.ourstory.media;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Removes the metadata a photo can carry (GPS position, camera, times, editing history) from JPEG, PNG and WebP
 * bytes, without re-encoding: the image data is copied as it is.
 * <ul>
 * <li>JPEG: APP1 (Exif and XMP), APP13 (Photoshop/IPTC), the APP2 multi-picture index and COM (comments) are dropped,
 * before the first scan and between the scans of a progressive JPEG alike. The markers are followed through the whole
 * file: segments are skipped by their length, scan data up to the next real marker, so a segment's payload can never
 * be mistaken for the end of the image. Everything after EOI is cut, on purpose: that is where the extra pictures MPF
 * points to live (with their own Exif), and also an Ultra HDR gain map or a Motion Photo's video. The result is a
 * valid SDR still.</li>
 * <li>PNG: {@code eXIf}, and the text chunks that carry XMP, are dropped; anything after {@code IEND} is cut.</li>
 * <li>WebP: the {@code EXIF} and {@code XMP } chunks are dropped, their VP8X flags cleared and the RIFF size fixed.</li>
 * </ul>
 * Anything it does not recognise, or that is malformed or truncated, is returned unchanged: stripping must never
 * break an import. Pure and dependency-free.
 */
public final class MetadataStripper {

    private MetadataStripper() {
    }

    /** {@code data} without its metadata; the same array when there was none or the format is not handled. */
    public static byte[] strip(byte[] data) {
        if (data == null) {
            return null;
        }
        try {
            if (isJpeg(data)) {
                return jpeg(data);
            }
            if (isPng(data)) {
                return png(data);
            }
            if (isWebp(data)) {
                return webp(data);
            }
        } catch (IndexOutOfBoundsException | IllegalArgumentException malformed) {
            return data;
        }
        return data;
    }

    // --- JPEG ----------------------------------------------------------------------------------------------------

    private static final int SOI = 0xD8;
    private static final int EOI = 0xD9;
    private static final int SOS = 0xDA;
    private static final int APP1 = 0xE1;
    private static final int APP2 = 0xE2;
    private static final int APP13 = 0xED;
    private static final byte[] MPF = "MPF\0".getBytes(StandardCharsets.ISO_8859_1);

    private static boolean isJpeg(byte[] d) {
        return d.length >= 4 && u8(d, 0) == 0xFF && u8(d, 1) == SOI;
    }

    private static final int COM = 0xFE;

    private static byte[] jpeg(byte[] d) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(d.length);
        out.write(d, 0, 2);
        boolean changed = false;
        int pos = 2;
        while (true) {
            if (pos + 1 >= d.length || u8(d, pos) != 0xFF) {
                return d; // not a marker where one must be: malformed or truncated
            }
            int marker = u8(d, pos + 1);
            if (marker == 0xFF) { // fill byte
                pos++;
                continue;
            }
            if (marker == EOI) {
                out.write(d, pos, 2);
                return changed || pos + 2 != d.length ? out.toByteArray() : d;
            }
            if (marker == 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { // standalone markers
                out.write(d, pos, 2);
                pos += 2;
                continue;
            }
            int length = u16be(d, pos + 2);
            if (length < 2 || pos + 2 + length > d.length) {
                return d;
            }
            int next = pos + 2 + length;
            if (isMetadata(d, pos, marker)) {
                changed = true;
            } else {
                out.write(d, pos, 2 + length);
            }
            if (marker == SOS) {
                // the scan's entropy-coded data, to the next real marker (FF then anything but 00 or a restart)
                int end = scanEnd(d, next);
                if (end < 0) {
                    return d; // truncated: the image never ends
                }
                out.write(d, next, end - next);
                next = end;
            }
            pos = next;
        }
    }

    /** APP1 (Exif, XMP), APP13 (IPTC), the APP2 multi-picture index, and comments. ICC profiles (APP2) and JFIF stay. */
    private static boolean isMetadata(byte[] d, int pos, int marker) {
        return marker == APP1 || marker == APP13 || marker == COM || (marker == APP2 && startsWith(d, pos + 4, MPF));
    }

    /** Index of the marker that ends the entropy-coded data starting at {@code from}, or -1 when there is none. */
    private static int scanEnd(byte[] d, int from) {
        for (int i = from; i + 1 < d.length; i++) {
            if (u8(d, i) != 0xFF) {
                continue;
            }
            int b = u8(d, i + 1);
            if (b == 0x00 || (b >= 0xD0 && b <= 0xD7)) {
                i++; // a stuffed FF, or a restart marker inside the scan
                continue;
            }
            return i;
        }
        return -1;
    }

    // --- PNG -----------------------------------------------------------------------------------------------------

    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
    private static final byte[] XMP_KEYWORD = "XML:com.adobe.xmp".getBytes(StandardCharsets.ISO_8859_1);

    private static boolean isPng(byte[] d) {
        return startsWith(d, 0, PNG_SIGNATURE);
    }

    private static byte[] png(byte[] d) {
        ByteArrayOutputStream out = new ByteArrayOutputStream(d.length);
        out.write(d, 0, PNG_SIGNATURE.length);
        boolean changed = false;
        int pos = PNG_SIGNATURE.length;
        while (true) {
            if (pos + 8 > d.length) {
                return d; // truncated before IEND
            }
            long length = u32be(d, pos);
            if (length > d.length) {
                return d;
            }
            int total = 12 + (int) length;
            if (pos + total > d.length) {
                return d;
            }
            String type = new String(d, pos + 4, 4, StandardCharsets.ISO_8859_1);
            boolean drop = type.equals("eXIf")
                    || ((type.equals("tEXt") || type.equals("iTXt") || type.equals("zTXt"))
                            && startsWith(d, pos + 8, XMP_KEYWORD) && length > XMP_KEYWORD.length
                            && d[pos + 8 + XMP_KEYWORD.length] == 0);
            if (drop) {
                changed = true;
            } else {
                out.write(d, pos, total);
            }
            pos += total;
            if (type.equals("IEND")) {
                return changed || pos != d.length ? out.toByteArray() : d;
            }
        }
    }

    // --- WebP ----------------------------------------------------------------------------------------------------

    private static final int VP8X_EXIF = 0x08;
    private static final int VP8X_XMP = 0x04;

    private static boolean isWebp(byte[] d) {
        return d.length >= 12 && ascii(d, 0, 4).equals("RIFF") && ascii(d, 8, 4).equals("WEBP");
    }

    private static byte[] webp(byte[] d) {
        long riff = u32le(d, 4);
        if (riff + 8 > d.length || riff < 4) {
            return d;
        }
        int end = (int) riff + 8;
        ByteArrayOutputStream out = new ByteArrayOutputStream(d.length);
        out.write(d, 0, 12);
        boolean changed = false;
        int pos = 12;
        while (pos < end) {
            if (pos + 8 > end) {
                return d;
            }
            String fourcc = ascii(d, pos, 4);
            long size = u32le(d, pos + 4);
            long padded = size + (size & 1);
            if (pos + 8 + padded > end) {
                // a last odd-size chunk may end without its pad byte; anything shorter is truncated
                if (pos + 8 + size != end) {
                    return d;
                }
                padded = size;
            }
            int total = 8 + (int) padded;
            if (fourcc.equals("EXIF") || fourcc.equals("XMP ")) {
                changed = true;
            } else if (fourcc.equals("VP8X") && size >= 1) {
                byte[] chunk = Arrays.copyOfRange(d, pos, pos + total);
                int flags = chunk[8] & 0xFF;
                int cleared = flags & ~(VP8X_EXIF | VP8X_XMP);
                if (cleared != flags) {
                    chunk[8] = (byte) cleared;
                    changed = true;
                }
                out.write(chunk, 0, chunk.length);
            } else {
                out.write(d, pos, total);
            }
            pos += total;
        }
        if (!changed) {
            return d;
        }
        byte[] result = out.toByteArray();
        writeU32le(result, 4, result.length - 8L);
        return result;
    }

    // --- bytes ---------------------------------------------------------------------------------------------------

    private static int u8(byte[] d, int i) {
        return d[i] & 0xFF;
    }

    private static int u16be(byte[] d, int i) {
        return (u8(d, i) << 8) | u8(d, i + 1);
    }

    private static long u32be(byte[] d, int i) {
        return ((long) u8(d, i) << 24) | ((long) u8(d, i + 1) << 16) | ((long) u8(d, i + 2) << 8) | u8(d, i + 3);
    }

    private static long u32le(byte[] d, int i) {
        return ((long) u8(d, i + 3) << 24) | ((long) u8(d, i + 2) << 16) | ((long) u8(d, i + 1) << 8) | u8(d, i);
    }

    private static void writeU32le(byte[] d, int i, long v) {
        d[i] = (byte) v;
        d[i + 1] = (byte) (v >>> 8);
        d[i + 2] = (byte) (v >>> 16);
        d[i + 3] = (byte) (v >>> 24);
    }

    private static String ascii(byte[] d, int from, int length) {
        return new String(d, from, length, StandardCharsets.ISO_8859_1);
    }

    private static boolean startsWith(byte[] d, int from, byte[] prefix) {
        if (from < 0 || from + prefix.length > d.length) {
            return false;
        }
        for (int i = 0; i < prefix.length; i++) {
            if (d[from + i] != prefix[i]) {
                return false;
            }
        }
        return true;
    }
}
