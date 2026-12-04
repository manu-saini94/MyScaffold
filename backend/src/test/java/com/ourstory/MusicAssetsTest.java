package com.ourstory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.head;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/**
 * The jar serves the bundled songs (dist/assets/music/, copied into static/ by the ship profile) to anyone, as
 * audio/mpeg with byte ranges, so seeking and Safari work. Their names carry no content hash, so they are not cached
 * as immutable like the rest of /assets.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MusicAssetsTest {

    private static final String SONG = "/assets/music/test-song.mp3";
    private static final int SIZE = 32;

    @Autowired MockMvc mvc;

    @Test
    void aSongIsServedWholeAsAudioMpegToAnAnonymousViewer() throws Exception {
        byte[] body = mvc.perform(get(SONG))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "audio/mpeg"))
                .andExpect(header().string("Accept-Ranges", "bytes"))
                .andExpect(header().longValue("Content-Length", SIZE))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(body).hasSize(SIZE).startsWith('I', 'D', '3');
        mvc.perform(head(SONG)).andExpect(status().isOk());
    }

    @Test
    void aByteRangeIsAnswered206() throws Exception {
        byte[] body = mvc.perform(get(SONG).header("Range", "bytes=3-6"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Type", "audio/mpeg"))
                .andExpect(header().string("Content-Range", "bytes 3-6/" + SIZE))
                .andReturn().getResponse().getContentAsByteArray();
        assertThat(body).containsExactly(0, 1, 2, 3);
        mvc.perform(get(SONG).header("Range", "bytes=" + SIZE + "-"))
                .andExpect(status().isRequestedRangeNotSatisfiable());
    }

    @Test
    void songsAreCachedForADayNotForever() throws Exception {
        mvc.perform(get(SONG)).andExpect(header().string("Cache-Control", "max-age=86400, public"));
        // the rest of /assets keeps its year-long immutable cache (SpaFallbackTest)
        mvc.perform(get("/assets/index-AbC123.js"))
                .andExpect(header().string("Cache-Control", "max-age=31536000, public, immutable"));
    }

    @Test
    void aMissingSongIs404NotTheApp() throws Exception {
        mvc.perform(get("/assets/music/missing.mp3")).andExpect(status().isNotFound());
    }
}
