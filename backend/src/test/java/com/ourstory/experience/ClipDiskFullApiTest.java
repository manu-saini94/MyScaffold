package com.ourstory.experience;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.ourstory.content.World;
import com.ourstory.content.WorldKind;
import com.ourstory.content.WorldLayout;
import com.ourstory.video.ClipTranscoder;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;

/** A server whose disk reserve can never be met: an upload is refused up front and nothing is kept. */
@TestPropertySource(properties = "ourstory.import-job.min-free-bytes=9223372036854775807")
class ClipDiskFullApiTest extends ExperienceTestBase {

    @MockitoBean ClipTranscoder transcoder;

    @Test
    void anUploadIsAnswered507WhenTheDiskIsNearlyFull() throws Exception {
        World chapter = new World(ulids.next(), "full-videos", "Videos", null, null, WorldLayout.FILM_STRIP, null, null,
                50, null, null, null, null, true, Instant.now(), Instant.now(), null, WorldKind.VIDEO);
        worlds.insert(chapter);
        String token = mvc.perform(get("/api/auth/status")).andReturn().getResponse().getCookie("XSRF-TOKEN")
                .getValue();

        MvcResult result = mvc.perform(post("/api/admin/worlds/{id}/videos", chapter.id()).with(admin())
                .cookie(new Cookie("XSRF-TOKEN", token)).header("X-XSRF-TOKEN", token)
                .contentType("video/quicktime").content(new byte[] {1, 2, 3, 4})).andReturn();

        assertThat(result.getResponse().getStatus()).isEqualTo(507);
        assertThat(body(result).get("type").asText()).endsWith("disk-full");
    }
}
