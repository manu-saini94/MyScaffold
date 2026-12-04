package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.ourstory.common.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * Resetting a duplicated theme to its built-in must not leave a wallpapered chapter unreadable. No shipped preset
 * triggers that (every built-in reads on every wallpaper), so the guard is pinned here with a stub preset.
 */
class SceneServiceResetTest {

    private final SceneRepository scenes = mock(SceneRepository.class);
    private final BuiltInScenes builtIns = mock(BuiltInScenes.class);
    private final ChapterWallpapers chapterWallpapers = mock(ChapterWallpapers.class);
    private final SceneService service = new SceneService(scenes, builtIns, mock(SceneJson.class),
            mock(com.ourstory.media.MediaRepository.class), mock(ChapterLayouts.class), chapterWallpapers,
            mock(VideoWallpapers.class), Clock.systemUTC());

    @Test
    void resetIsRefusedAndStoresNothingWhenAChapterWouldBeLeftUnreadable() {
        Object presetDefinition = new Object();
        SceneRow copy = new SceneRow("our-blush", "Our blush", false, "minimal-blush", "{}", Instant.EPOCH, Instant.EPOCH);
        when(scenes.findById(SceneKind.THEME, "our-blush")).thenReturn(Optional.of(copy));
        when(builtIns.find(SceneKind.THEME, "minimal-blush"))
                .thenReturn(Optional.of(new BuiltInScenes.Preset("minimal-blush", "Minimal blush", presetDefinition)));
        ApiException unreadable = new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "unreadable-palette", "unreadable");
        doThrow(unreadable).when(chapterWallpapers).requireChaptersReadable("our-blush", presetDefinition);

        assertThatThrownBy(() -> service.reset(SceneKind.THEME, "our-blush")).isSameAs(unreadable);

        verify(scenes, never()).updateCustom(any(), any());
        assertThat(copy.definition()).isEqualTo("{}");
    }
}
