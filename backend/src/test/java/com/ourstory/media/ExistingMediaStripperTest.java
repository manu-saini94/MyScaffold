package com.ourstory.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.ourstory.TestSupport;
import java.awt.Color;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/** The opt-in clean-up of photos imported before metadata was stripped on import. Only temp files: never real media. */
class ExistingMediaStripperTest {

    @TempDir Path dir;

    private final MediaStorage storage = mock(MediaStorage.class);
    private final MediaRepository repository = mock(MediaRepository.class);
    /** The fake storage: a file per id and size under the temp dir, rewritten by write(). */
    private final Map<String, Path> files = new HashMap<>();

    private static final byte[] EXIF = "Exif\0\0".getBytes(StandardCharsets.ISO_8859_1);

    private MediaRecord record(String id, String lqip) {
        return new MediaRecord(id, "g-" + id, "image/jpeg", 24, 16, null, "a.jpg", lqip, "#112233",
                OffsetDateTime.now(ZoneOffset.UTC));
    }

    private void stored(String id, MediaSize size, byte[] bytes) throws IOException {
        Path p = dir.resolve(id + "-" + size.path() + ".jpg");
        Files.write(p, bytes);
        files.put(id + size, p);
    }

    private void wireStorage() throws IOException {
        when(storage.find(anyString(), any())).thenAnswer(inv -> {
            Path p = files.get(inv.getArgument(0, String.class) + inv.getArgument(1, MediaSize.class));
            return p == null ? Optional.empty() : Optional.of(new MediaStorage.StoredFile(p, Files.size(p), "image/jpeg"));
        });
        doAnswer(inv -> {
            Files.write(files.get(inv.getArgument(0, String.class) + inv.getArgument(1, MediaSize.class)), inv.getArgument(2, byte[].class));
            return null;
        }).when(storage).write(anyString(), any(), any());
    }

    @Test
    void stripsEveryDirtyFileAndPlaceholderOnceAndLeavesCleanOnesAlone() throws IOException {
        byte[] dirty = MetadataStripperTest.jpegWithMetadata();
        byte[] clean = TestSupport.jpeg(new Color(1, 2, 3), 8, 8);
        for (MediaSize s : MediaSize.values()) {
            stored("A", s, dirty);
            stored("B", s, clean);
        }
        wireStorage();
        String dirtyLqip = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(dirty);
        when(repository.findPage(anyInt(), anyInt())).thenReturn(List.of(record("A", dirtyLqip), record("B", null)), List.of());
        when(repository.updateLqip(anyString(), anyString())).thenReturn(true);

        ExistingMediaStripper stripper = new ExistingMediaStripper(storage, repository, true);
        assertThat(stripper.stripAll()).isEqualTo(new ExistingMediaStripper.Result(3, 1, 0, 0));
        for (MediaSize s : MediaSize.values()) {
            assertThat(MetadataStripperTest.contains(Files.readAllBytes(files.get("A" + s)), EXIF)).isFalse();
            assertThat(Files.readAllBytes(files.get("B" + s))).isEqualTo(clean);
        }
        verify(storage, never()).write(eq("B"), any(), any());
        verify(repository).updateLqip(eq("A"), org.mockito.ArgumentMatchers.argThat(l -> !MetadataStripperTest.contains(
                Base64.getDecoder().decode(l.substring(l.indexOf(',') + 1)), EXIF)));

        // a second run finds nothing left to do
        when(repository.findPage(anyInt(), anyInt())).thenReturn(List.of(record("A", null), record("B", null)), List.of());
        assertThat(stripper.stripAll()).isEqualTo(new ExistingMediaStripper.Result(0, 0, 0, 0));
    }

    @Test
    void oneBadFileIsCountedAndTheRestGoOn() throws IOException {
        byte[] dirty = MetadataStripperTest.jpegWithMetadata();
        stored("A", MediaSize.THUMB, dirty);
        stored("A", MediaSize.FULL, dirty);
        wireStorage();
        when(storage.find(eq("A"), eq(MediaSize.MEDIUM))).thenThrow(new IllegalStateException("disk"));
        when(repository.findPage(anyInt(), anyInt())).thenReturn(List.of(record("A", null)), List.of());
        assertThat(new ExistingMediaStripper(storage, repository, true).stripAll())
                .isEqualTo(new ExistingMediaStripper.Result(2, 0, 1, 0));
    }

    /** A file with metadata that no decoder can read (here a scan with no tables) is left exactly as it was. */
    @Test
    void aFileThatDoesNotDecodeToTheSamePictureIsSkippedAndKept() throws IOException {
        byte[] exif = {(byte) 0xFF, (byte) 0xE1, 0x00, 0x0A, 'E', 'x', 'i', 'f', 0, 0, 'G', 'P'};
        byte[] scan = {(byte) 0xFF, (byte) 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0x12, 0x34};
        byte[] undecodable = new byte[2 + exif.length + scan.length + 2];
        undecodable[0] = (byte) 0xFF;
        undecodable[1] = (byte) 0xD8;
        System.arraycopy(exif, 0, undecodable, 2, exif.length);
        System.arraycopy(scan, 0, undecodable, 2 + exif.length, scan.length);
        undecodable[undecodable.length - 2] = (byte) 0xFF;
        undecodable[undecodable.length - 1] = (byte) 0xD9;
        assertThat(MetadataStripper.strip(undecodable)).isNotSameAs(undecodable); // the stripper would change it
        stored("A", MediaSize.THUMB, undecodable);
        wireStorage();
        when(repository.findPage(anyInt(), anyInt())).thenReturn(List.of(record("A", null)), List.of());
        assertThat(new ExistingMediaStripper(storage, repository, true).stripAll())
                .isEqualTo(new ExistingMediaStripper.Result(0, 0, 0, 1));
        assertThat(Files.readAllBytes(files.get("A" + MediaSize.THUMB))).isEqualTo(undecodable);
        verify(storage, never()).write(anyString(), any(), any());
        assertThat(ExistingMediaStripper.samePicture(MetadataStripperTest.jpegWithMetadata(),
                MetadataStripper.strip(MetadataStripperTest.jpegWithMetadata()))).isTrue();
    }

    @Test
    void offByDefaultItTouchesNothing() {
        new ExistingMediaStripper(storage, repository, false).onStartup();
        verifyNoInteractions(storage, repository);
    }

    @Test
    void aPlaceholderWithoutMetadataOrNotADataUriIsLeftAsItIs() {
        String clean = "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(TestSupport.jpeg(new Color(1, 2, 3), 4, 4));
        assertThat(ExistingMediaStripper.cleanPlaceholder(clean)).isEmpty();
        assertThat(ExistingMediaStripper.cleanPlaceholder(null)).isEmpty();
        assertThat(ExistingMediaStripper.cleanPlaceholder("not a uri")).isEmpty();
    }
}
