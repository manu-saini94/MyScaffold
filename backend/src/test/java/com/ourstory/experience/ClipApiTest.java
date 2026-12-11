package com.ourstory.experience;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;

import com.fasterxml.jackson.databind.JsonNode;
import com.ourstory.TestSupport;
import com.ourstory.content.World;
import com.ourstory.content.WorldKind;
import com.ourstory.content.WorldLayout;
import com.ourstory.video.Clip;
import com.ourstory.video.ClipEffects;
import com.ourstory.video.ClipRepository;
import com.ourstory.video.ClipTranscoder;
import com.ourstory.video.Mp4Builder;
import jakarta.servlet.http.Cookie;
import java.awt.Color;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CountDownLatch;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/** Video chapters end to end over the real security chain; only the converter is a stand-in. */
class ClipApiTest extends ExperienceTestBase {

    private static final Path CLIPS = Path.of("target/test-data/clips");
    private static final byte[] UPLOAD = {1, 2, 3, 4};

    @MockitoBean ClipTranscoder transcoder;
    @Autowired ClipRepository clipRows;

    private World chapter;

    @BeforeEach
    void videoChapter() throws Exception {
        World w = new World(ulids.next(), "our-videos", "Our videos", null, null, WorldLayout.FILM_STRIP, null, null,
                50, null, null, null, null, true, Instant.now(), Instant.now());
        chapter = new World(w.id(), w.slug(), w.title(), null, null, w.layout(), null, null, 50, null, null, null,
                null, true, w.createdAt(), w.updatedAt(), w.scene(), WorldKind.VIDEO);
        worlds.insert(chapter);
        when(transcoder.available()).thenReturn(true);
        when(transcoder.probe(any())).thenReturn(new ClipTranscoder.Probe("mov", 640, 360, 2000, true, false));
        doAnswer(call -> {
            Files.write(call.getArgument(2), new Mp4Builder().withAudio().build());
            return null;
        }).when(transcoder).convert(any(), any(), any(), anyLong());
        doAnswer(call -> {
            Files.write(call.getArgument(2), TestSupport.jpeg(Color.PINK, 8, 8));
            return null;
        }).when(transcoder).poster(any(), anyLong(), any());
    }

    @AfterEach
    void removeClips() throws IOException {
        jdbc.sql("DELETE FROM clip").update();
        if (Files.isDirectory(CLIPS)) {
            try (Stream<Path> files = Files.list(CLIPS)) {
                for (Path f : files.toList()) {
                    Files.delete(f);
                }
            }
        }
    }

    private MvcResult admin(MockHttpServletRequestBuilder request) throws Exception {
        String token = mvc.perform(get("/api/auth/status")).andReturn().getResponse().getCookie("XSRF-TOKEN")
                .getValue();
        return mvc.perform(request.with(admin()).cookie(new Cookie("XSRF-TOKEN", token))
                .header("X-XSRF-TOKEN", token)).andReturn();
    }

    private MvcResult upload(String worldId, byte[] data) throws Exception {
        return admin(post("/api/admin/worlds/{id}/videos", worldId).param("caption", "  The beach  ")
                .contentType("video/quicktime").content(data));
    }

    private JsonNode list() throws Exception {
        return body(admin(get("/api/admin/worlds/{id}/videos", chapter.id())));
    }

    private String ready() throws Exception {
        MvcResult result = upload(chapter.id(), UPLOAD);
        assertThat(result.getResponse().getStatus()).as(result.getResponse().getContentAsString()).isEqualTo(201);
        String id = body(result).get("id").asText();
        awaitStatus(id, "READY");
        return id;
    }

    private void awaitStatus(String id, String status) {
        await().atMost(Duration.ofSeconds(10)).until(() -> status.equals(jdbc.sql("SELECT status FROM clip WHERE id = :id")
                .param("id", id).query(String.class).single()));
    }

    @Test
    void anUploadIsConvertedAndOnlyTheConvertedCopyIsKept() throws Exception {
        String id = ready();

        JsonNode clip = list().get(0);
        assertThat(clip.get("caption").asText()).isEqualTo("The beach");
        assertThat(clip.get("hasPoster").asBoolean()).isTrue();
        assertThat(clip.get("width").asInt()).isEqualTo(64);
        assertThat(CLIPS.resolve(id + ".mp4")).exists();
        assertThat(CLIPS.resolve(id + ".source")).doesNotExist();
    }

    @Test
    void aFailedConversionSaysSoAndKeepsNothing() throws Exception {
        doAnswer(call -> {
            throw new IOException("boom");
        }).when(transcoder).convert(any(), any(), any(), anyLong());

        String id = body(upload(chapter.id(), UPLOAD)).get("id").asText();
        awaitStatus(id, "FAILED");

        assertThat(list().get(0).get("failure").asText()).isEqualTo("The video could not be converted.");
        assertThat(CLIPS.resolve(id + ".source")).doesNotExist();
        assertThat(mvc.perform(get("/api/media/clips/{id}/video", id).with(admin())).andReturn()
                .getResponse().getStatus()).isEqualTo(404);
    }

    @Test
    void withoutAConverterAnH264Mp4IsKeptAsItIsAndAnythingElseIsExplained() throws Exception {
        when(transcoder.available()).thenReturn(false);

        MvcResult kept = upload(chapter.id(), new Mp4Builder().declaredSeconds(120).build());
        assertThat(kept.getResponse().getStatus()).as(kept.getResponse().getContentAsString()).isEqualTo(201);
        assertThat(body(kept).get("status").asText()).isEqualTo("READY");

        MvcResult refused = upload(chapter.id(), "not a video at all".getBytes());
        assertThat(refused.getResponse().getStatus()).isEqualTo(422);
        assertThat(body(refused).get("detail").asText()).contains("ffmpeg");

        assertThat(body(upload(chapter.id(), new Mp4Builder().declaredSeconds(700).build())).get("detail").asText())
                .contains("10 minutes");
    }

    @Test
    void aViewerGetsAClipOnlyWhileItsChapterIsPublishedAndOpen() throws Exception {
        var viewer = viewer();
        String id = ready();

        MvcResult part = mvc.perform(get("/api/media/clips/{id}/video", id).with(viewer)
                .header("Range", "bytes=0-3")).andReturn();
        assertThat(part.getResponse().getStatus()).isEqualTo(206);
        assertThat(part.getResponse().getContentAsByteArray()).hasSize(4);
        assertThat(mvc.perform(get("/api/media/clips/{id}/poster", id).with(viewer)).andReturn()
                .getResponse().getContentType()).isEqualTo("image/jpeg");

        jdbc.sql("UPDATE world SET published = FALSE WHERE id = :id").param("id", chapter.id()).update();
        for (String route : new String[] {"video", "poster"}) {
            assertThat(mvc.perform(get("/api/media/clips/{id}/" + route, id).with(viewer)).andReturn()
                    .getResponse().getStatus()).as(route).isEqualTo(404);
        }

        jdbc.sql("UPDATE world SET published = TRUE, unlock_at = :at WHERE id = :id")
                .param("at", java.time.OffsetDateTime.parse("2027-01-01T00:00:00Z")).param("id", chapter.id()).update();
        assertThat(mvc.perform(get("/api/media/clips/{id}/video", id).with(viewer)).andReturn()
                .getResponse().getStatus()).isEqualTo(404);
        assertThat(mvc.perform(get("/api/media/clips/{id}/video", id).with(admin())).andReturn()
                .getResponse().getStatus()).isEqualTo(200);
        assertThat(mvc.perform(get("/api/media/clips/{id}/video", id)).andReturn()
                .getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void theViewerApiShowsReadyVideosAndALockedChapterShowsNone() throws Exception {
        var viewer = viewer();
        String id = ready();

        JsonNode detail = body(mvc.perform(get("/api/worlds/our-videos").with(viewer)).andReturn());
        assertThat(detail.get("kind").asText()).isEqualTo("VIDEO");
        assertThat(detail.get("clips").get(0).get("id").asText()).isEqualTo(id);
        JsonNode card = card(body(mvc.perform(get("/api/experience").with(viewer)).andReturn()));
        assertThat(card.get("videoCount").asInt()).isEqualTo(1);
        assertThat(card.get("previewClipIds").get(0).asText()).isEqualTo(id);

        jdbc.sql("UPDATE world SET unlock_at = :at WHERE id = :id")
                .param("at", java.time.OffsetDateTime.parse("2027-01-01T00:00:00Z")).param("id", chapter.id()).update();
        assertThat(body(mvc.perform(get("/api/worlds/our-videos").with(viewer)).andReturn()).toString())
                .doesNotContain(id);
        assertThat(card(body(mvc.perform(get("/api/experience").with(viewer)).andReturn())).toString())
                .doesNotContain(id).doesNotContain("videoCount");
    }

    private static JsonNode card(JsonNode experience) {
        for (JsonNode world : experience.get("worlds")) {
            if (world.get("slug").asText().equals("our-videos")) {
                return world;
            }
        }
        throw new AssertionError("no video chapter card");
    }

    @Test
    void photosAndVideosStayInTheirOwnKindOfChapter() throws Exception {
        MvcResult wrong = upload(ONE, UPLOAD);
        assertThat(wrong.getResponse().getStatus()).isEqualTo(422);
        assertThat(body(wrong).get("type").asText()).endsWith("wrong-chapter-kind");

        MvcResult photos = admin(put("/api/admin/worlds/{id}/moments", chapter.id())
                .contentType("application/json").content("{\"moments\":[]}"));
        assertThat(photos.getResponse().getStatus()).isEqualTo(422);

        MvcResult change = admin(put("/api/admin/worlds/{id}", chapter.id()).contentType("application/json")
                .content("{\"slug\":\"our-videos\",\"title\":\"T\",\"layout\":\"FILM_STRIP\",\"kind\":\"PHOTO\"}"));
        assertThat(change.getResponse().getStatus()).isEqualTo(422);

        MvcResult created = admin(post("/api/admin/worlds").contentType("application/json")
                .content("{\"slug\":\"more-videos\",\"title\":\"T\",\"layout\":\"FILM_STRIP\",\"kind\":\"VIDEO\"}"));
        assertThat(body(created).get("kind").asText()).isEqualTo("VIDEO");
    }

    @Test
    void captionsAndOrderCanBeChanged() throws Exception {
        String first = ready();
        String second = ready();

        assertThat(body(admin(patch("/api/admin/clips/{id}", first).contentType("application/json")
                .content("{\"caption\":\"New\"}"))).get("caption").asText()).isEqualTo("New");
        admin(put("/api/admin/worlds/{id}/videos/order", chapter.id()).contentType("application/json")
                .content("{\"orderedIds\":[\"" + second + "\",\"" + first + "\"]}"));
        assertThat(list().get(0).get("id").asText()).isEqualTo(second);
        assertThat(admin(put("/api/admin/worlds/{id}/videos/order", chapter.id()).contentType("application/json")
                .content("{\"orderedIds\":[\"" + second + "\"]}")).getResponse().getStatus()).isEqualTo(422);
    }

    private MvcResult effects(String id, String json) throws Exception {
        return admin(put("/api/admin/clips/{id}/effects", id).contentType("application/json").content(json));
    }

    @Test
    void reelEffectsAreSavedAndShownToViewers() throws Exception {
        var viewer = viewer();
        String id = ready();
        jdbc.sql("UPDATE clip SET duration_ms = 5000 WHERE id = :id").param("id", id).update();
        assertThat(list().get(0).get("effects").get("filter").asText()).isEqualTo("NONE");

        MvcResult saved = effects(id,
                "{\"filter\":\"SEPIA\",\"transition\":\"FADE\",\"trimStartMs\":500,\"trimEndMs\":4000}");
        assertThat(saved.getResponse().getStatus()).as(saved.getResponse().getContentAsString()).isEqualTo(200);

        JsonNode shown = body(mvc.perform(get("/api/worlds/our-videos").with(viewer)).andReturn())
                .get("clips").get(0).get("effects");
        assertThat(shown.get("filter").asText()).isEqualTo("SEPIA");
        assertThat(shown.get("transition").asText()).isEqualTo("FADE");
        assertThat(shown.get("trimStartMs").asInt()).isEqualTo(500);
        assertThat(shown.get("trimEndMs").asInt()).isEqualTo(4000);
    }

    @Test
    void effectsOutsideTheVideoOrTheVocabularyAreRefused() throws Exception {
        String id = ready();
        jdbc.sql("UPDATE clip SET duration_ms = 5000 WHERE id = :id").param("id", id).update();
        String body = "{\"filter\":\"%s\",\"transition\":\"CUT\",\"trimStartMs\":%s,\"trimEndMs\":%s}";

        for (String bad : new String[] {body.formatted("NONE", -1, "null"), body.formatted("NONE", 4500, "null"),
                body.formatted("NONE", 0, 6000), body.formatted("NONE", 3000, 3500), body.formatted("NEON", 0, "null"),
                "{\"trimStartMs\":0}"}) {
            assertThat(effects(id, bad).getResponse().getStatus()).as(bad).isEqualTo(400);
        }
        assertThat(list().get(0).get("effects").get("trimStartMs").asInt()).isZero();
    }

    @Test
    void deletingAClipOrItsChapterRemovesTheFiles() throws Exception {
        String first = ready();
        String second = ready();

        assertThat(admin(delete("/api/admin/clips/{id}", first)).getResponse().getStatus()).isEqualTo(204);
        assertThat(CLIPS.resolve(first + ".mp4")).doesNotExist();

        assertThat(body(admin(delete("/api/admin/worlds/{id}", chapter.id()))).get("videoCount").asInt()).isEqualTo(1);
        assertThat(admin(delete("/api/admin/worlds/{id}", chapter.id()).param("confirm", "true")).getResponse()
                .getStatus()).isEqualTo(204);
        assertThat(CLIPS.resolve(second + ".mp4")).doesNotExist();
        assertThat(CLIPS.resolve(second + ".poster.jpg")).doesNotExist();
    }

    @Test
    void aSecondUploadWhileOneIsBeingReceivedIsToldToWait() throws Exception {
        CountDownLatch inside = new CountDownLatch(1);
        CountDownLatch release = new CountDownLatch(1);
        when(transcoder.probe(any())).thenAnswer(call -> {
            inside.countDown();
            release.await(15, java.util.concurrent.TimeUnit.SECONDS);
            return new ClipTranscoder.Probe("mov", 640, 360, 2000, true, false);
        });
        CompletableFuture<MvcResult> first = CompletableFuture.supplyAsync(() -> {
            try {
                return upload(chapter.id(), UPLOAD);
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });
        try {
            assertThat(inside.await(10, java.util.concurrent.TimeUnit.SECONDS)).isTrue();

            MvcResult second = upload(chapter.id(), UPLOAD);

            assertThat(second.getResponse().getStatus()).isEqualTo(409);
            assertThat(body(second).get("type").asText()).endsWith("upload-in-progress");
        } finally {
            release.countDown();
        }
        assertThat(first.get(10, java.util.concurrent.TimeUnit.SECONDS).getResponse().getStatus()).isEqualTo(201);
    }

    @Test
    void aChapterAlreadyHoldingTheMostVideosRefusesAnother() throws Exception {
        for (int i = 1; i <= 100; i++) {
            clipRows.insert(new Clip(ulids.next(), chapter.id(), "c" + i, Clip.Status.READY, null, 64, 64, 2000, false,
                    10, null, i, Instant.now(), ClipEffects.NONE));
        }

        MvcResult refused = upload(chapter.id(), UPLOAD);

        assertThat(refused.getResponse().getStatus()).isEqualTo(422);
        assertThat(body(refused).get("type").asText()).endsWith("too-many-videos");
    }

    @Test
    void viewersAndRequestsWithoutCsrfCannotUpload() throws Exception {
        var viewer = viewer();
        String token = mvc.perform(get("/api/auth/status")).andReturn().getResponse().getCookie("XSRF-TOKEN")
                .getValue();
        assertThat(mvc.perform(post("/api/admin/worlds/{id}/videos", chapter.id()).with(viewer)
                .cookie(new Cookie("XSRF-TOKEN", token)).header("X-XSRF-TOKEN", token).contentType("video/mp4")
                .content(UPLOAD)).andReturn().getResponse().getStatus()).isEqualTo(403);
        assertThat(mvc.perform(post("/api/admin/worlds/{id}/videos", chapter.id()).with(admin())
                .contentType("video/mp4").content(UPLOAD)).andReturn().getResponse().getStatus()).isEqualTo(403);
    }
}
