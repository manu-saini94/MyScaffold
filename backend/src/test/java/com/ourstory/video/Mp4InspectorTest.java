package com.ourstory.video;

import static com.ourstory.video.Mp4Builder.ascii;
import static com.ourstory.video.Mp4Builder.box;
import static com.ourstory.video.Mp4Builder.concat;
import static com.ourstory.video.Mp4Builder.fullBox;
import static com.ourstory.video.Mp4Builder.u16;
import static com.ourstory.video.Mp4Builder.u32;
import static com.ourstory.video.Mp4Builder.u64;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.ourstory.media.MetadataStripperTest;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * The MP4 check an uploaded live wallpaper goes through: only plain progressive H.264 files within the caps are kept,
 * and what a phone records about where and when (udta ©xyz, the meta location key, XMP, the header times) is gone
 * from the file while it still plays. Mirrors MetadataStripperTest for photos.
 */
class Mp4InspectorTest {

    @TempDir Path dir;

    private Path write(byte[] data) throws IOException {
        Path file = Files.createTempFile(dir, "upload", ".mp4");
        Files.write(file, data);
        return file;
    }

    private Mp4Inspector.Facts clean(byte[] data) throws IOException {
        return Mp4Inspector.clean(write(data));
    }

    private void refused(byte[] data, String reason) {
        assertThatThrownBy(() -> clean(data))
                .isInstanceOfSatisfying(VideoRejectedException.class, e -> assertThat(e.reason()).isEqualTo(reason));
    }

    // --- what is kept -----------------------------------------------------------------------------------------

    @Test
    void aPlainH264FileIsKeptWithItsFacts() throws IOException {
        Mp4Inspector.Facts facts = clean(new Mp4Builder().frames(4).fps(2).build());
        assertThat(facts.width()).isEqualTo(64);
        assertThat(facts.height()).isEqualTo(64);
        assertThat(facts.durationMillis()).isEqualTo(2000);
        assertThat(facts.hasAudio()).isFalse();
    }

    @Test
    void everyAllowedBrandIsKept() throws IOException {
        for (String brand : List.of("isom", "iso2", "mp41", "mp42", "avc1")) {
            assertThat(clean(new Mp4Builder().brand(brand).build()).width()).as(brand).isEqualTo(64);
        }
    }

    @Test
    void avc3IsH264Too() throws IOException {
        assertThat(clean(new Mp4Builder().codec("avc3").build()).width()).isEqualTo(64);
    }

    @Test
    void aSoundTrackIsAllowedAndReported() throws IOException {
        assertThat(clean(new Mp4Builder().withAudio().build()).hasAudio()).isTrue();
    }

    @Test
    void sixtySecondsAndPortraitFullHdAreWithinTheCaps() throws IOException {
        assertThat(clean(new Mp4Builder().declaredSeconds(60).build()).durationMillis()).isEqualTo(60_000);
        Mp4Inspector.Facts portrait = clean(new Mp4Builder().size(64, 1920).frames(1).build());
        assertThat(portrait.height()).isEqualTo(1920);
    }

    @Test
    void sixtyFourBitBoxSizesAreRead() throws IOException {
        byte[] plain = new Mp4Builder().build();
        // a trailing free box written with the 64-bit size form (size field 1, then the real size)
        byte[] large = concat(u32(1), ascii("free"), u64(20), new byte[4]);
        assertThat(clean(concat(plain, large)).width()).isEqualTo(64);
    }

    @Test
    void aLastBoxRunningToTheEndOfTheFileIsRead() throws IOException {
        byte[] plain = new Mp4Builder().build();
        byte[] open = concat(u32(0), ascii("free"), new byte[12]);
        assertThat(clean(concat(plain, open)).width()).isEqualTo(64);
    }

    // --- what is refused --------------------------------------------------------------------------------------

    @Test
    void aNegativeSixtyFourBitDurationCountsAsTooLong() {
        refused(new Mp4Builder().version1Headers().rawDuration(-5).build(), "too-long");
    }

    @Test
    void aTrackLongerThanTheMovieHeaderSaysIsStillTooLong() {
        refused(new Mp4Builder().mediaSeconds(120).build(), "too-long");
    }

    @Test
    void theTrackHeaderSizeIsReadInVersionOneToo() {
        refused(new Mp4Builder().version1Headers().tkhdSize(2000, 64).build(), "too-large");
        refused(new Mp4Builder().tkhdSize(2000, 64).build(), "too-large");
    }

    @Test
    void headersWithNothingInsideAreRefusedNotACrash() {
        refused(new Mp4Builder().shortMvhd().build(), "malformed");
        refused(new Mp4Builder().shortTkhd().build(), "malformed");
    }

    @Test
    void hevcIsRefusedWithTheExportHint() {
        for (String codec : List.of("hvc1", "hev1")) {
            assertThatThrownBy(() -> clean(new Mp4Builder().codec(codec).build()))
                    .isInstanceOfSatisfying(VideoRejectedException.class, e -> {
                        assertThat(e.reason()).isEqualTo("hevc");
                        assertThat(e.getMessage()).contains("Most Compatible").contains("Camera");
                    });
        }
    }

    @Test
    void anotherCodecIsRefused() {
        refused(new Mp4Builder().codec("mp4v").build(), "codec");
    }

    @Test
    void aBrandOutsideTheListIsRefused() {
        refused(new Mp4Builder().brand("M4V ").build(), "not-mp4");
        refused(new Mp4Builder().brand("3gp4").build(), "not-mp4");
    }

    /** What an iPhone records on "Most Compatible": a QuickTime file (brand "qt  ") with H.264 inside. */
    @Test
    void aQuickTimeFileWithH264IsKeptUnderTheSameRules() throws IOException {
        assertThat(clean(new Mp4Builder().brand("qt  ").build()).width()).isEqualTo(64);
        refused(new Mp4Builder().brand("qt  ").codec("hvc1").build(), "hevc");
        refused(new Mp4Builder().brand("qt  ").declaredSeconds(61).build(), "too-long");
        Path file = write(withEverything(new Mp4Builder().brand("qt  ")));
        Mp4Inspector.clean(file);
        assertThat(MetadataStripperTest.contains(Files.readAllBytes(file), XYZ)).isFalse();
    }

    @Test
    void somethingThatIsNotAnMp4IsRefused() {
        refused(new byte[0], "not-mp4");
        refused("GIF89a-not-a-video-at-all".getBytes(StandardCharsets.US_ASCII), "not-mp4");
        byte[] plain = new Mp4Builder().build();
        refused(concat(box("free", new byte[8]), plain), "not-mp4");
    }

    @Test
    void fragmentedFilesAreRefused() {
        refused(new Mp4Builder().fragmented().build(), "fragmented");
        refused(new Mp4Builder().withMvexOnly().build(), "fragmented");
    }

    @Test
    void theMovieAndDataBoxesMustBeThere() {
        refused(new Mp4Builder().withoutMoov().build(), "malformed");
        refused(new Mp4Builder().withTwoMoov().build(), "malformed");
        refused(new Mp4Builder().withoutMdat().build(), "malformed");
    }

    @Test
    void onlyOneVideoTrack() {
        refused(new Mp4Builder().withSecondVideoTrack().build(), "tracks");
    }

    @Test
    void longerThanSixtySecondsIsRefused() {
        refused(new Mp4Builder().declaredSeconds(61).build(), "too-long");
    }

    @Test
    void largerThanFullHdIsRefusedInEitherOrientation() {
        refused(new Mp4Builder().size(1936, 16).frames(1).build(), "too-large");
        refused(new Mp4Builder().size(1088, 1088).frames(1).build(), "too-large");
    }

    // --- hostile structure ------------------------------------------------------------------------------------

    @Test
    void aBoxSmallerThanItsHeaderIsRefused() {
        byte[] plain = new Mp4Builder().build();
        refused(concat(plain, u32(4), ascii("free")), "malformed");
        refused(concat(plain, u32(1), ascii("free"), u64(8)), "malformed");
    }

    @Test
    void aBoxReachingPastTheFileIsRefused() {
        byte[] plain = new Mp4Builder().build();
        refused(concat(plain, u32(4096), ascii("free"), new byte[8]), "malformed");
        refused(concat(plain, u32(1), ascii("free"), u64(Long.MAX_VALUE), new byte[8]), "malformed");
        refused(concat(plain, u32(1), ascii("free"), u64(-16), new byte[8]), "malformed");
        refused(Arrays.copyOf(plain, plain.length - 100), "malformed");
        refused(concat(plain, new byte[5]), "malformed");
    }

    @Test
    void aChildReachingPastItsParentIsRefused() throws IOException {
        byte[] plain = new Mp4Builder().build();
        int moov = indexOf(plain, "moov") - 4;
        int trak = indexOf(plain, "trak") - 4;
        ByteBuffer.wrap(plain).putInt(trak, ByteBuffer.wrap(plain).getInt(moov) + 64);
        refused(plain, "malformed");
    }

    @Test
    void anOpenEndedBoxIsOnlyAllowedLastAtTheTop() {
        byte[] plain = new Mp4Builder().withAudio().build();
        int trak = indexOf(plain, "trak") - 4;
        ByteBuffer.wrap(plain).putInt(trak, 0);
        refused(plain, "malformed");
    }

    @Test
    void aFloodOfBoxesIsRefused() {
        byte[] plain = new Mp4Builder().build();
        byte[] flood = new byte[8 * 50_000];
        ByteBuffer b = ByteBuffer.wrap(flood);
        for (int i = 0; i < 50_000; i++) {
            b.putInt(8).put(ascii("free"));
        }
        // the flood sits inside moov: the moov size is moved on to cover it
        int moovAt = indexOf(plain, "moov") - 4;
        int moovSize = ByteBuffer.wrap(plain).getInt(moovAt);
        byte[] moov = Arrays.copyOfRange(plain, moovAt, moovAt + moovSize);
        ByteBuffer.wrap(moov).putInt(0, moovSize + flood.length);
        byte[] rest = Arrays.copyOfRange(plain, moovAt + moovSize, plain.length);
        refused(concat(Arrays.copyOfRange(plain, 0, moovAt), moov, flood, rest), "malformed");
    }

    // --- privacy ----------------------------------------------------------------------------------------------

    private static final byte[] XYZ = {(byte) 0xA9, 'x', 'y', 'z'};

    private static byte[] withEverything(Mp4Builder builder) {
        return builder.withUdtaLocation("+40.7128-074.0060/").withMetaLocation("+40.7128-074.0060+010.000/")
                .withXmpUuid().withTopLevelMeta().creationTime(0x7000_0000L).build();
    }

    @Test
    void whereAndWhenAreGoneAndTheFileStillPlays() throws IOException {
        byte[] original = withEverything(new Mp4Builder());
        assertThat(MetadataStripperTest.contains(original, XYZ)).isTrue();
        assertThat(MetadataStripperTest.contains(original, ascii("ISO6709"))).isTrue();

        Path file = write(original);
        Mp4Inspector.Facts facts = Mp4Inspector.clean(file);
        byte[] cleaned = Files.readAllBytes(file);

        assertThat(cleaned).hasSameSizeAs(original);
        for (String gone : List.of("ISO6709", "+40.7128", "xmpmeta", "GPS", "mdta", "mdir", "udta", "meta", "uuid")) {
            assertThat(MetadataStripperTest.contains(cleaned, ascii(gone))).as(gone).isFalse();
        }
        assertThat(MetadataStripperTest.contains(cleaned, XYZ)).isFalse();
        assertThat(types(cleaned)).doesNotContain("udta", "meta", "uuid");
        assertThat(headerTimes(cleaned)).containsOnly(0L);

        // the pictures are where the offsets say: mdat is byte for byte the original
        int mdat = indexOf(original, "mdat");
        assertThat(Arrays.copyOfRange(cleaned, mdat, cleaned.length))
                .isEqualTo(Arrays.copyOfRange(original, mdat, original.length));
        assertThat(facts.width()).isEqualTo(64);
        assertThat(Mp4Inspector.clean(file)).isEqualTo(facts);
    }

    @Test
    void sixtyFourBitHeaderTimesAreZeroedToo() throws IOException {
        Path file = write(withEverything(new Mp4Builder().version1Headers()));
        Mp4Inspector.clean(file);
        byte[] cleaned = Files.readAllBytes(file);
        assertThat(headerTimes(cleaned)).hasSize(6).containsOnly(0L);
        assertThat(MetadataStripperTest.contains(cleaned, XYZ)).isFalse();
    }

    // --- the allowlist and the safety net -------------------------------------------------------------------

    private static final byte[] PHONE_XYZ = concat(XYZ, ascii("+40.7128-074.0060/"));

    /** A box of `type` whose payload carries a location, the way a phone would write it. */
    private static byte[] located(String type) {
        return box(type, new byte[4], PHONE_XYZ, ascii(" loci XMP_ ISO6709"));
    }

    private static byte[] cleaned(byte[] data) throws IOException {
        Path file = Files.createTempFile("cleaned", ".mp4");
        try {
            Files.write(file, data);
            Mp4Inspector.clean(file);
            return Files.readAllBytes(file);
        } finally {
            Files.delete(file);
        }
    }

    private static void noLocation(byte[] data) {
        for (byte[] needle : List.of(XYZ, ascii("+40.7128"), ascii("loci"), ascii("XMP_"), ascii("ISO6709"))) {
            assertThat(MetadataStripperTest.contains(data, needle)).as(new String(needle, StandardCharsets.ISO_8859_1)).isFalse();
        }
    }

    @Test
    void anUnknownTopLevelBoxIsRenamedFreeAndZeroed() throws IOException {
        byte[] out = cleaned(new Mp4Builder().topLevelBox(located("ABCD")).build());
        noLocation(out);
        assertThat(types(out)).doesNotContain("ABCD").contains("free");
    }

    @Test
    void freeSkipAndWideBoxesAreZeroedWhereverTheyAre() throws IOException {
        byte[] out = cleaned(new Mp4Builder().topLevelBox(located("free")).topLevelBox(located("skip"))
                .topLevelBox(located("wide")).moovChild(located("free")).build());
        noLocation(out);
    }

    @Test
    void anyBoxInTheMovieThatIsNotNeededToPlayIsZeroed() throws IOException {
        byte[] out = cleaned(new Mp4Builder().moovChild(located("tagX")).moovChild(box("free", ascii("loci at home")))
                .build());
        noLocation(out);
        assertThat(types(out)).doesNotContain("tagX");
    }

    @Test
    void anUnknownChildOfTheSampleEntryIsZeroedAndTheKnownOnesKept() throws IOException {
        byte[] original = new Mp4Builder().sampleEntryChild(box("pasp", u32(1), u32(1)))
                .sampleEntryChild(located("gps ")).build();
        byte[] out = cleaned(original);
        noLocation(out);
        assertThat(MetadataStripperTest.contains(out, ascii("avcC"))).isTrue();
        assertThat(MetadataStripperTest.contains(out, ascii("pasp"))).isTrue();
        assertThat(MetadataStripperTest.contains(out, ascii("gps "))).isFalse();
    }

    @Test
    void locationBytesInThePictureDataAreLeftAsTheyAre() throws IOException {
        byte[] tail = concat(PHONE_XYZ, ascii("ISO6709"));
        byte[] original = new Mp4Builder().mdatTail(tail).build();
        byte[] out = cleaned(original);
        int mdat = indexOf(original, "mdat");
        assertThat(Arrays.copyOfRange(out, mdat, out.length)).isEqualTo(Arrays.copyOfRange(original, mdat, original.length));
    }

    @Test
    void aLocationKeyLeftInAKeptBoxIsRefused() {
        refused(new Mp4Builder().handlerName("ISO6709 +40.7128-074.0060/").build(), "metadata");
        refused(new Mp4Builder().handlerName("Core Media loci").build(), "metadata");
        refused(new Mp4Builder().handlerName("XMP_ packet").build(), "metadata");
    }

    /** The re-check, with the clean-up switched off: what it would have missed is refused, not kept. */
    @Test
    void theRecheckRefusesAnythingTheCleanUpMissed() throws IOException {
        for (byte[] data : List.of(new Mp4Builder().moovChild(located("tagX")).build(),
                new Mp4Builder().topLevelBox(box("free", ascii("Johns iPhone"))).build(),
                new Mp4Builder().moovChild(box("tagX", ascii("Johns iPhone 15"))).build(),
                new Mp4Builder().topLevelBox(box("free", ascii("loci"))).build(),
                new Mp4Builder().creationTime(0x7000_0000L).build())) {
            Path file = write(data);
            assertThatThrownBy(() -> Mp4Inspector.clean(file, false))
                    .isInstanceOfSatisfying(VideoRejectedException.class, e -> assertThat(e.reason()).isEqualTo("metadata"));
        }
    }

    /** With the movie after the picture data, a location name left in it is found by the scan after the last mdat. */
    @Test
    void aLocationKeyInAMovieAfterThePicturesIsRefused() {
        refused(new Mp4Builder().moovLast().handlerName("ISO6709 +40.7128-074.0060/").build(), "metadata");
    }

    // --- round 2: real names at every level, sample entries by their own type, QuickTime sound, metadata tracks -----

    private static final List<String> LEVELS = List.of("top", "moov", "trak", "mdia", "minf", "dinf", "stbl", "edts",
            "visual", "sound");
    private static final List<String> PRIVATE_TYPES = List.of("udta", "meta", "uuid", "free", "loci");

    private static byte[] plantedBox(String type, String marker) {
        byte[] text = ascii(marker);
        return type.equals("uuid") ? box("uuid", new byte[16], text) : box(type, text);
    }

    private static Mp4Builder planted(String level, byte[] box) {
        Mp4Builder b = new Mp4Builder();
        return switch (level) {
            case "top" -> b.topLevelBox(box);
            case "moov" -> b.moovChild(box);
            case "visual" -> b.sampleEntryChild(box);
            case "sound" -> b.audioWave().plant("sound", box);
            default -> b.plant(level, box);
        };
    }

    @Test
    void udtaMetaUuidFreeAndLociAreZeroedAtEveryLevel() throws IOException {
        for (String level : LEVELS) {
            for (String type : PRIVATE_TYPES) {
                String marker = "PLANTED-" + level + "-" + type;
                byte[] out = cleaned(planted(level, plantedBox(type, marker)).build());
                assertThat(MetadataStripperTest.contains(out, ascii(marker))).as(marker).isFalse();
            }
        }
    }

    @Test
    void aSampleEntryIsScrubbedEvenWhenTheHandlerComesAfterIt() throws IOException {
        byte[] out = cleaned(new Mp4Builder().hdlrAfterMinf().sampleEntryChild(located("gps ")).build());
        noLocation(out);
        assertThat(MetadataStripperTest.contains(out, ascii("avcC"))).isTrue();
    }

    @Test
    void aTrackWithoutAHandlerIsRefused() {
        refused(new Mp4Builder().withoutVideoHandler().build(), "malformed");
    }

    @Test
    void quickTimeSoundDescriptionsZeroToTwoAreReadAndOthersRefused() throws IOException {
        for (int version : List.of(0, 1, 2)) {
            byte[] out = cleaned(new Mp4Builder().audioVersion(version).audioWave()
                    .plant("sound", box("udta", ascii("SOUND-PLANT-" + version))).build());
            assertThat(MetadataStripperTest.contains(out, ascii("SOUND-PLANT-" + version))).as("v" + version).isFalse();
            assertThat(MetadataStripperTest.contains(out, ascii("wave"))).as("v" + version).isTrue();
            assertThat(MetadataStripperTest.contains(out, ascii("frma"))).as("v" + version).isTrue();
        }
        refused(new Mp4Builder().audioVersion(3).build(), "malformed");
    }

    @Test
    void sampleEntriesAreJudgedByTheirOwnType() throws IOException {
        assertThat(clean(new Mp4Builder().audioCodec("lpcm").build()).hasAudio()).isTrue();
        assertThat(clean(new Mp4Builder().audioCodec("sowt").build()).hasAudio()).isTrue();
        refused(new Mp4Builder().audioCodec("ac-3").build(), "codec");
        refused(new Mp4Builder().codec("mp4a").build(), "codec");
    }

    @Test
    void theQuickTimeShapedFixtureIsKept() throws IOException {
        byte[] original = new Mp4Builder().quickTimeShape().build();
        assertThat(types(original)).contains("wide", "moov", "mdat");
        assertThat(MetadataStripperTest.contains(original, ascii("wave"))).isTrue();
        Mp4Inspector.Facts facts = Mp4Inspector.clean(write(original));
        assertThat(facts.hasAudio()).isTrue();
    }

    // --- track and sample limits ---------------------------------------------------------------------------------

    private static final int MAX_TOTAL_SAMPLES = 2_000_000;

    /** A track with the given handler and sample entry; {@code samples} uniform one-byte samples are declared, never read. */
    private static byte[] trak(int id, String handler, byte[] entry, int timescale, int samples) {
        byte[] tkhd = fullBox("tkhd", 0, 3, u32(0), u32(0), u32(id), u32(0), u32(1000), new byte[8], new byte[8],
                new byte[36], u32(0), u32(0));
        byte[] mdhd = fullBox("mdhd", 0, 0, u32(0), u32(0), u32(timescale), u32(1000), u16(0x55C4), u16(0));
        byte[] hdlr = fullBox("hdlr", 0, 0, u32(0), ascii(handler), new byte[12], new byte[] {0});
        byte[] stbl = box("stbl", fullBox("stsd", 0, 0, u32(1), entry), fullBox("stsz", 0, 0, u32(1), u32(samples)));
        return box("trak", tkhd, box("mdia", mdhd, hdlr, box("minf", stbl)));
    }

    private static byte[] soundTrak(int id, int samples) {
        byte[] entry = box("mp4a", new byte[6], u16(1), u16(0), u16(0), u32(0), u16(2), u16(16), u16(0), u16(0),
                u32(44100 << 16));
        return trak(id, "soun", entry, 1000, samples);
    }

    @Test
    void atMostTwoSoundTracksAreKept() throws IOException {
        assertThat(clean(new Mp4Builder().withAudio().moovChild(soundTrak(9, 1)).build()).hasAudio()).isTrue();
        refused(new Mp4Builder().withAudio().moovChild(soundTrak(9, 1)).moovChild(soundTrak(10, 1)).build(), "tracks");
    }

    @Test
    void samplesAcrossAllTracksAreCappedAtTwoMillionExactly() throws IOException {
        int frames = 4; // the picture track's own samples
        assertThat(clean(new Mp4Builder().frames(frames).moovChild(soundTrak(9, MAX_TOTAL_SAMPLES - frames)).build())
                .hasAudio()).isTrue();
        refused(new Mp4Builder().frames(frames).moovChild(soundTrak(9, MAX_TOTAL_SAMPLES - frames + 1)).build(),
                "malformed");
    }

    @Test
    void aWipedTrackWithoutATimeScaleIsStillWipedButAKeptOneIsRefused() throws IOException {
        byte[] meta = trak(9, "meta", box("mebx", new byte[6], u16(1)), 0, 0);
        Path file = write(new Mp4Builder().moovChild(meta).build());
        Mp4Inspector.clean(file);
        assertThat(MetadataStripperTest.contains(Files.readAllBytes(file), ascii("mebx"))).isFalse();
        refused(new Mp4Builder().moovChild(soundTrak(9, 0)).moovChild(trak(10, "soun",
                box("mp4a", new byte[6], u16(1), u16(0), u16(0), u32(0), u16(2), u16(16), u16(0), u16(0),
                        u32(44100 << 16)), 0, 0)).build(), "malformed");
    }

    // --- iPhone timed-metadata tracks ------------------------------------------------------------------------

    private static final byte[] TIMED_LOCATION = concat(ascii("mebx-sample "), PHONE_XYZ, ascii(" 40.7128 -74.0060"));

    @Test
    void aTimedMetadataTrackIsWipedWithItsSamplesAndThePicturesAreUntouched() throws IOException {
        byte[] original = new Mp4Builder().withAudio().metadataSample(TIMED_LOCATION).build();
        byte[] plain = new Mp4Builder().withAudio().build();
        Path file = write(original);
        Mp4Inspector.Facts facts = Mp4Inspector.clean(file);
        byte[] out = Files.readAllBytes(file);

        assertThat(facts.hasAudio()).isTrue();
        assertThat(out).hasSameSizeAs(original);
        assertThat(MetadataStripperTest.contains(out, ascii("mebx"))).isFalse();
        assertThat(MetadataStripperTest.contains(out, ascii("40.7128"))).isFalse();
        assertThat(MetadataStripperTest.contains(out, XYZ)).isFalse();
        // the picture samples, byte for byte: the same as in the file without the metadata track
        int mdat = indexOf(out, "mdat") + 4;
        int plainMdat = indexOf(plain, "mdat") + 4;
        int pictures = plain.length - plainMdat;
        assertThat(Arrays.copyOfRange(out, mdat, mdat + pictures))
                .isEqualTo(Arrays.copyOfRange(plain, plainMdat, plain.length));
        // the wiped sample is zeros, where it was
        assertThat(Arrays.copyOfRange(out, mdat + pictures, mdat + pictures + TIMED_LOCATION.length))
                .containsOnly((byte) 0);
        assertThat(Mp4Inspector.clean(file)).isEqualTo(facts);
    }

    @Test
    void aMetadataTrackPointingOutsideThePictureDataOrIntoThePicturesIsRefused() {
        byte[] original = new Mp4Builder().metadataSample(TIMED_LOCATION).build();
        int picturesStart = indexOf(original, "mdat") + 4;
        // into the file header
        refused(new Mp4Builder().metadataSample(TIMED_LOCATION).metadataChunkOffset(8).build(), "malformed");
        // past the end of the file
        refused(new Mp4Builder().metadataSample(TIMED_LOCATION).metadataChunkOffset(original.length - 4).build(), "malformed");
        // on top of the first picture
        refused(new Mp4Builder().metadataSample(TIMED_LOCATION).metadataChunkOffset(picturesStart + 10).build(), "malformed");
    }

    @Test
    void aPlainFileHasNothingToNeutraliseAndKeepsItsPictures() throws IOException {
        byte[] original = new Mp4Builder().build();
        Path file = write(original);
        Mp4Inspector.clean(file);
        assertThat(Files.readAllBytes(file)).isEqualTo(original);
    }

    // --- helpers ----------------------------------------------------------------------------------------------

    private static final Set<String> CONTAINERS = Set.of("moov", "trak", "mdia", "minf", "stbl", "udta", "edts");

    /** Every box type in the file, descending the movie containers (and udta, so a nested meta would show). */
    private static List<String> types(byte[] data) {
        List<String> out = new ArrayList<>();
        walk(ByteBuffer.wrap(data), 0, data.length, out);
        return out;
    }

    private static void walk(ByteBuffer b, int from, int to, List<String> out) {
        int at = from;
        while (at + 8 <= to) {
            long size = Integer.toUnsignedLong(b.getInt(at));
            String type = new String(new byte[] {b.get(at + 4), b.get(at + 5), b.get(at + 6), b.get(at + 7)},
                    StandardCharsets.ISO_8859_1);
            int header = 8;
            if (size == 1) {
                size = b.getLong(at + 8);
                header = 16;
            } else if (size == 0) {
                size = to - at;
            }
            out.add(type);
            if (CONTAINERS.contains(type)) {
                walk(b, at + header, (int) (at + size), out);
            }
            at += (int) size;
        }
    }

    /** The creation and modification times of every mvhd, tkhd and mdhd. */
    private static List<Long> headerTimes(byte[] data) {
        List<Long> out = new ArrayList<>();
        ByteBuffer b = ByteBuffer.wrap(data);
        for (String type : List.of("mvhd", "tkhd", "mdhd")) {
            for (int at = indexOf(data, type, 0); at >= 0; at = indexOf(data, type, at + 4)) {
                int payload = at + 4;
                if (data[payload] == 1) {
                    out.add(b.getLong(payload + 4));
                    out.add(b.getLong(payload + 12));
                } else {
                    out.add(Integer.toUnsignedLong(b.getInt(payload + 4)));
                    out.add(Integer.toUnsignedLong(b.getInt(payload + 8)));
                }
            }
        }
        return out;
    }

    private static int indexOf(byte[] data, String type) {
        return indexOf(data, type, 0);
    }

    private static int indexOf(byte[] data, String type, int from) {
        byte[] needle = ascii(type);
        outer:
        for (int i = from; i + needle.length <= data.length; i++) {
            for (int j = 0; j < needle.length; j++) {
                if (data[i + j] != needle[j]) {
                    continue outer;
                }
            }
            return i;
        }
        return -1;
    }
}
