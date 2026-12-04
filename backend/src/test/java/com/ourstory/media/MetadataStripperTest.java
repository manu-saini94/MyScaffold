package com.ourstory.media;

import static org.assertj.core.api.Assertions.assertThat;

import com.ourstory.TestSupport;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.plugins.jpeg.JPEGImageWriteParam;
import javax.imageio.stream.ImageOutputStream;
import org.junit.jupiter.api.Test;

/**
 * The metadata a photo carries (GPS above all) never reaches disk; the picture itself is untouched. Public for its two
 * fixtures, which the importer test uses too.
 */
public class MetadataStripperTest {

    private static final byte[] EXIF = "Exif\0\0".getBytes(StandardCharsets.ISO_8859_1);

    /** Whether {@code needle} occurs anywhere in {@code data}. */
    public static boolean contains(byte[] data, byte[] needle) {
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

    private static byte[] concat(byte[]... parts) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] p : parts) {
            out.writeBytes(p);
        }
        return out.toByteArray();
    }

    private static byte[] ascii(String s) {
        return s.getBytes(StandardCharsets.ISO_8859_1);
    }

    /** A JPEG segment: FF marker, a big-endian length (itself included), the payload. */
    private static byte[] segment(int marker, byte[] payload) {
        int length = payload.length + 2;
        return concat(new byte[] {(byte) 0xFF, (byte) marker, (byte) (length >> 8), (byte) length}, payload);
    }

    /** A JPEG as a camera writes it: Exif (with a GPS tag name inside), XMP, IPTC and an MPF index after SOI. */
    public static byte[] jpegWithMetadata() {
        byte[] plain = TestSupport.jpeg(new Color(200, 90, 40), 24, 16);
        byte[] exif = segment(0xE1, concat(EXIF, ascii("MM\0*GPSLatitude 12.9716")));
        byte[] xmp = segment(0xE1, ascii("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>GPS</x:xmpmeta>"));
        byte[] iptc = segment(0xED, ascii("Photoshop 3.0\0IPTC"));
        byte[] mpf = segment(0xE2, ascii("MPF\0index"));
        byte[] secondPicture = concat(new byte[] {(byte) 0xFF, (byte) 0xD8}, segment(0xE1, concat(EXIF, ascii("more"))),
                new byte[] {(byte) 0xFF, (byte) 0xD9});
        return concat(Arrays.copyOfRange(plain, 0, 2), exif, xmp, iptc, mpf, Arrays.copyOfRange(plain, 2, plain.length),
                secondPicture);
    }

    private static BufferedImage decode(byte[] data) throws IOException {
        return ImageIO.read(new ByteArrayInputStream(data));
    }

    @Test
    void jpegLosesExifXmpIptcAndTheExtraPicturesButKeepsItsImage() throws IOException {
        byte[] dirty = jpegWithMetadata();
        byte[] clean = MetadataStripper.strip(dirty);
        assertThat(contains(clean, EXIF)).isFalse();
        assertThat(contains(clean, ascii("xmpmeta"))).isFalse();
        assertThat(contains(clean, ascii("Photoshop"))).isFalse();
        assertThat(contains(clean, ascii("MPF\0"))).isFalse();
        assertThat(contains(clean, ascii("JFIF"))).isTrue(); // APP0 stays
        assertThat(clean[clean.length - 2] & 0xFF).isEqualTo(0xFF);
        assertThat(clean[clean.length - 1] & 0xFF).isEqualTo(0xD9);
        BufferedImage image = decode(clean);
        assertThat(image.getWidth()).isEqualTo(24);
        assertThat(image.getHeight()).isEqualTo(16);
    }

    /** A picture with real detail (a gradient and a diagonal), so a pixel comparison means something. */
    private static BufferedImage picture(int w, int h) {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                img.setRGB(x, y, x == y ? 0xFFFFFF : ((x * 255 / w) << 16) | ((y * 255 / h) << 8) | 0x40);
            }
        }
        return img;
    }

    private static byte[] progressiveJpeg(BufferedImage img) throws IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        JPEGImageWriteParam param = (JPEGImageWriteParam) writer.getDefaultWriteParam();
        param.setProgressiveMode(ImageWriteParam.MODE_DEFAULT);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(out)) {
            writer.setOutput(ios);
            writer.write(null, new IIOImage(img, null, null), param);
        } finally {
            writer.dispose();
        }
        return out.toByteArray();
    }

    /** Index of the n-th (0-based) SOS marker. */
    private static int sos(byte[] d, int n) {
        int seen = 0;
        for (int i = 2; i + 1 < d.length; i++) {
            if ((d[i] & 0xFF) == 0xFF && (d[i + 1] & 0xFF) == 0xDA && seen++ == n) {
                return i;
            }
        }
        throw new IllegalStateException("no SOS " + n);
    }

    private static void assertSamePixels(byte[] before, byte[] after) throws IOException {
        BufferedImage a = decode(before);
        BufferedImage b = decode(after);
        assertThat(b.getWidth()).isEqualTo(a.getWidth());
        assertThat(b.getHeight()).isEqualTo(a.getHeight());
        int w = a.getWidth();
        int h = a.getHeight();
        assertThat(b.getRGB(0, 0, w, h, null, 0, w)).isEqualTo(a.getRGB(0, 0, w, h, null, 0, w));
    }

    @Test
    void aProgressiveJpegKeepsEveryScanEvenWhenASegmentBetweenThemHoldsTheEndMarker() throws IOException {
        byte[] plain = progressiveJpeg(picture(64, 48));
        int second = sos(plain, 1);
        // a comment whose payload holds FF D9, and an Exif block, between the first and the second scan
        byte[] comment = segment(0xFE, new byte[] {'a', (byte) 0xFF, (byte) 0xD9, 'b', 'c', 'd'});
        byte[] exif = segment(0xE1, concat(EXIF, ascii("GPS between scans")));
        byte[] dirty = concat(Arrays.copyOfRange(plain, 0, second), comment, exif, Arrays.copyOfRange(plain, second, plain.length));
        assertSamePixels(plain, dirty); // the fixture itself is a valid picture

        byte[] clean = MetadataStripper.strip(dirty);
        assertThat(clean).isEqualTo(plain); // exactly the comment and the Exif are gone, not the scans after them
        assertThat(contains(clean, EXIF)).isFalse();
        assertSamePixels(dirty, clean);
    }

    @Test
    void strippingNeverChangesAPixel() throws IOException {
        byte[] baseline = jpegWithMetadata();
        assertSamePixels(baseline, MetadataStripper.strip(baseline));
        byte[] progressive = progressiveJpeg(picture(40, 30));
        byte[] dirtyProgressive = concat(Arrays.copyOfRange(progressive, 0, 2), segment(0xE1, concat(EXIF, ascii("x"))),
                Arrays.copyOfRange(progressive, 2, progressive.length));
        assertSamePixels(dirtyProgressive, MetadataStripper.strip(dirtyProgressive));
        byte[] png = pngWithMetadata();
        assertSamePixels(png, MetadataStripper.strip(png));
    }

    @Test
    void aCleanJpegComesBackAsTheSameArray() {
        byte[] plain = TestSupport.jpeg(new Color(10, 20, 30), 8, 8);
        assertThat(MetadataStripper.strip(plain)).isSameAs(plain);
        assertThat(MetadataStripper.strip(MetadataStripper.strip(jpegWithMetadata())))
                .isEqualTo(MetadataStripper.strip(jpegWithMetadata())); // idempotent
    }

    @Test
    void malformedOrTruncatedInputIsReturnedUnchanged() {
        byte[] dirty = jpegWithMetadata();
        byte[] truncated = Arrays.copyOf(dirty, 40); // cut inside the Exif segment
        assertThat(MetadataStripper.strip(truncated)).isSameAs(truncated);
        byte[] noEnd = Arrays.copyOf(dirty, dirty.length - 400); // image data never ends
        assertThat(MetadataStripper.strip(noEnd)).isSameAs(noEnd);
        byte[] garbage = {(byte) 0xFF, (byte) 0xD8, 0x00, 0x01, 0x02};
        assertThat(MetadataStripper.strip(garbage)).isSameAs(garbage);
        byte[] gif = ascii("GIF89a....");
        assertThat(MetadataStripper.strip(gif)).isSameAs(gif);
        assertThat(MetadataStripper.strip(new byte[0])).isEmpty();
        assertThat(MetadataStripper.strip(null)).isNull();
    }

    // --- PNG ---

    private static byte[] chunk(String type, byte[] data) {
        ByteBuffer b = ByteBuffer.allocate(12 + data.length).order(ByteOrder.BIG_ENDIAN);
        b.putInt(data.length).put(ascii(type)).put(data).putInt(0); // the CRC is not checked by the stripper
        return b.array();
    }

    private static byte[] pngWithMetadata() throws IOException {
        BufferedImage img = new BufferedImage(5, 4, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        byte[] plain = out.toByteArray();
        int iend = plain.length - 12;
        return concat(Arrays.copyOfRange(plain, 0, iend), chunk("eXIf", concat(ascii("MM\0*"), ascii("GPS"))),
                chunk("iTXt", concat(ascii("XML:com.adobe.xmp"), new byte[] {0, 0, 0, 0, 0}, ascii("<x:xmpmeta/>"))),
                chunk("tEXt", concat(ascii("Title"), new byte[] {0}, ascii("kept"))), Arrays.copyOfRange(plain, iend, plain.length),
                ascii("trailing"));
    }

    @Test
    void pngLosesExifAndXmpTextButKeepsOtherTextAndItsImage() throws IOException {
        byte[] clean = MetadataStripper.strip(pngWithMetadata());
        assertThat(contains(clean, ascii("eXIf"))).isFalse();
        assertThat(contains(clean, ascii("xmpmeta"))).isFalse();
        assertThat(contains(clean, ascii("trailing"))).isFalse();
        assertThat(contains(clean, ascii("Title"))).isTrue();
        assertThat(decode(clean).getWidth()).isEqualTo(5);
        byte[] truncated = Arrays.copyOf(pngWithMetadata(), 30);
        assertThat(MetadataStripper.strip(truncated)).isSameAs(truncated);
    }

    // --- WebP ---

    private static byte[] riffChunk(String fourcc, byte[] data) {
        int padded = data.length + (data.length & 1);
        ByteBuffer b = ByteBuffer.allocate(8 + padded).order(ByteOrder.LITTLE_ENDIAN);
        b.put(ascii(fourcc)).putInt(data.length).put(data);
        return b.array();
    }

    private static byte[] webp(byte[]... chunks) {
        byte[] body = concat(chunks);
        ByteBuffer b = ByteBuffer.allocate(12 + body.length).order(ByteOrder.LITTLE_ENDIAN);
        b.put(ascii("RIFF")).putInt(4 + body.length).put(ascii("WEBP")).put(body);
        return b.array();
    }

    @Test
    void webpLosesItsExifAndXmpChunksTheirFlagsAndKeepsAConsistentSize() {
        byte[] vp8x = new byte[10];
        vp8x[0] = 0x0C | 0x20; // EXIF + XMP + ICC
        byte[] dirty = webp(riffChunk("VP8X", vp8x), riffChunk("VP8L", ascii("pixels")), riffChunk("EXIF", concat(EXIF, ascii("GPS"))),
                riffChunk("XMP ", ascii("<x:xmpmeta/>")));
        byte[] clean = MetadataStripper.strip(dirty);
        assertThat(contains(clean, ascii("EXIF"))).isFalse();
        assertThat(contains(clean, ascii("xmpmeta"))).isFalse();
        assertThat(contains(clean, ascii("VP8Lpixels")) || contains(clean, ascii("pixels"))).isTrue();
        assertThat(clean[20] & 0xFF).isEqualTo(0x20); // only the ICC flag is left
        long riff = ByteBuffer.wrap(clean, 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
        assertThat(riff).isEqualTo(clean.length - 8);

        byte[] truncated = Arrays.copyOf(dirty, dirty.length - 5);
        assertThat(MetadataStripper.strip(truncated)).isSameAs(truncated);
        byte[] plain = webp(riffChunk("VP8L", ascii("pixels")));
        assertThat(MetadataStripper.strip(plain)).isSameAs(plain);
    }

    @Test
    void aLastOddSizedChunkWithoutItsPadByteIsStillStripped() {
        byte[] exif = riffChunk("EXIF", concat(EXIF, ascii("GPS"))); // 9 bytes of data: one pad byte
        byte[] unpadded = Arrays.copyOf(exif, exif.length - 1);
        byte[] dirty = webp(riffChunk("VP8L", ascii("pixels")), unpadded);
        byte[] clean = MetadataStripper.strip(dirty);
        assertThat(contains(clean, ascii("EXIF"))).isFalse();
        long riff = ByteBuffer.wrap(clean, 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
        assertThat(riff).isEqualTo(clean.length - 8);
    }
}
