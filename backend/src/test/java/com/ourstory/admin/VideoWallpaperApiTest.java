package com.ourstory.admin;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.ourstory.common.UlidGenerator;
import com.ourstory.media.MetadataStripperTest;
import com.ourstory.video.Mp4Builder;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Uploaded video wallpapers (docs/wallpapers.md, Phase 2c) end to end over the real security chain and H2: the
 * upload is checked and cleaned before it is kept, the poster and tones follow, chapters and themes may then choose
 * it, viewers get its bytes (in ranges) only through a published chapter that is open now, and a video in use is not
 * deleted.
 */
class VideoWallpaperApiTest extends ScenesTestBase {

    private static final Path VIDEOS = Path.of("target/test-data/videos");
    private static final byte[] XYZ = {(byte) 0xA9, 'x', 'y', 'z'};

    @AfterEach
    void cleanVideos() throws IOException {
        jdbc.sql("UPDATE world SET published = TRUE, unlock_at = NULL WHERE id = :id").param("id", FIRST_WORLD).update();
        jdbc.sql("DELETE FROM wallpaper_video").update();
        if (Files.isDirectory(VIDEOS)) {
            try (Stream<Path> files = Files.list(VIDEOS)) {
                for (Path f : files.toList()) {
                    Files.delete(f);
                }
            }
        }
    }

    // --- helpers ----------------------------------------------------------------------------------------------

    private MvcResult upload(byte[] mp4, String name) throws Exception {
        return mvc.perform(post("/api/admin/videos").param("name", name).with(admin()).with(csrf())
                .contentType("video/mp4").content(mp4)).andReturn();
    }

    private String uploaded(byte[] mp4) throws Exception {
        MvcResult result = upload(mp4, "Our beach");
        assertThat(result.getResponse().getStatus()).as(result.getResponse().getContentAsString()).isEqualTo(201);
        return body(result).get("id").asText();
    }

    private static byte[] png(Color colour, int w, int h) throws IOException {
        BufferedImage image = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        for (int x = 0; x < w; x++) {
            for (int y = 0; y < h; y++) {
                image.setRGB(x, y, colour.getRGB());
            }
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        return out.toByteArray();
    }

    private MvcResult poster(String id, byte[] image, String type, String top, String centre, String bottom)
            throws Exception {
        return mvc.perform(post("/api/admin/videos/" + id + "/poster").param("top", top).param("centre", centre)
                .param("bottom", bottom).with(admin()).with(csrf()).contentType(type).content(image)).andReturn();
    }

    /** An uploaded video with its poster: choosable. */
    private String ready(String top, String centre, String bottom) throws Exception {
        String id = uploaded(new Mp4Builder().build());
        assertThat(poster(id, png(Color.PINK, 64, 36), "image/png", top, centre, bottom).getResponse().getStatus())
                .isEqualTo(200);
        return id;
    }

    private String ready() throws Exception {
        return ready("#f4e1e6", "#fbf3f5", "#e9d2d9");
    }

    private ObjectNode worldBody() throws Exception {
        JsonNode current = body(mvc.perform(get("/api/admin/worlds/" + FIRST_WORLD).with(admin())).andReturn());
        ObjectNode b = json.createObjectNode();
        for (String f : List.of("slug", "title", "subtitle", "tagline", "layout", "coverMediaId", "themeAccent",
                "introText", "outroText", "musicUrl", "published")) {
            b.set(f, current.get(f));
        }
        return b;
    }

    private ObjectNode liveTheme(String light, String dark) throws Exception {
        ObjectNode definition = builtInTheme("minimal-blush");
        ObjectNode bg = (ObjectNode) definition.get("background");
        bg.put("type", "live").remove("animateGradient");
        bg.set("value", json.createObjectNode().put("light", light).put("dark", dark));
        return definition;
    }

    private void chapterOnVideo(String id) throws Exception {
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "video:" + id).put("published", true))
                .andExpect(status().isOk());
    }

    private void lockFirstChapter() {
        jdbc.sql("UPDATE world SET unlock_at = :at WHERE id = :id").param("id", FIRST_WORLD)
                .param("at", Instant.now().plus(30, ChronoUnit.DAYS).atOffset(java.time.ZoneOffset.UTC)).update();
    }

    private List<String> filesInVideos() throws IOException {
        if (!Files.isDirectory(VIDEOS)) {
            return List.of();
        }
        try (Stream<Path> files = Files.list(VIDEOS)) {
            return files.map(f -> f.getFileName().toString()).sorted().toList();
        }
    }

    // --- upload -----------------------------------------------------------------------------------------------

    @Test
    void anUploadIsCheckedCleanedAndKeptUnderTheServersId() throws Exception {
        byte[] phone = new Mp4Builder().withUdtaLocation("+40.7128-074.0060/").withMetaLocation("+40.7128-074.0060/")
                .withXmpUuid().creationTime(0x7000_0000L).build();
        MvcResult result = upload(phone, "  ../../etc/passwd.mp4  ");
        assertThat(result.getResponse().getStatus()).isEqualTo(201);
        JsonNode video = body(result);
        String id = video.get("id").asText();
        assertThat(UlidGenerator.isValid(id)).isTrue();
        assertThat(video.get("name").asText()).isEqualTo("../../etc/passwd.mp4");
        assertThat(video.get("width").asInt()).isEqualTo(64);
        assertThat(video.get("durationMs").asInt()).isEqualTo(2000);
        assertThat(video.get("hasAudio").asBoolean()).isFalse();
        assertThat(video.get("ready").asBoolean()).isFalse();

        assertThat(filesInVideos()).containsExactly(id + ".mp4");
        byte[] kept = Files.readAllBytes(VIDEOS.resolve(id + ".mp4"));
        assertThat(kept).hasSameSizeAs(phone);
        assertThat(MetadataStripperTest.contains(kept, XYZ)).isFalse();
        assertThat(MetadataStripperTest.contains(kept, "ISO6709".getBytes(StandardCharsets.US_ASCII))).isFalse();
        assertThat(MetadataStripperTest.contains(kept, "xmpmeta".getBytes(StandardCharsets.US_ASCII))).isFalse();
    }

    @Test
    void hevcIsRefusedWithTheExportHintAndNothingIsKept() throws Exception {
        MvcResult result = upload(new Mp4Builder().codec("hvc1").build(), "Phone clip");
        assertThat(result.getResponse().getStatus()).isEqualTo(422);
        JsonNode problem = body(result);
        assertThat(problem.get("type").asText()).isEqualTo("urn:ourstory:problem:unsupported-video");
        assertThat(problem.get("reason").asText()).isEqualTo("hevc");
        assertThat(problem.get("detail").asText()).contains("Most Compatible");
        assertThat(filesInVideos()).isEmpty();
        assertThat(jdbc.sql("SELECT COUNT(*) FROM wallpaper_video").query(Long.class).single()).isZero();
    }

    @Test
    void otherRefusalsLeaveNothingEither() throws Exception {
        for (byte[] bad : List.of(new Mp4Builder().brand("M4V ").build(), new Mp4Builder().declaredSeconds(61).build(),
                new Mp4Builder().fragmented().build(), "not a video".getBytes(StandardCharsets.US_ASCII))) {
            assertThat(upload(bad, "Clip").getResponse().getStatus()).isEqualTo(422);
        }
        assertThat(filesInVideos()).isEmpty();
    }

    @Test
    void anUploadPastFiftyMebibytesIsRefusedWhileStreaming() throws Exception {
        byte[] big = new byte[50 * 1024 * 1024 + 1];
        byte[] start = new Mp4Builder().build();
        System.arraycopy(start, 0, big, 0, start.length);
        assertThat(upload(big, "Too long").getResponse().getStatus()).isEqualTo(413);
        assertThat(filesInVideos()).isEmpty();
    }

    @Test
    void theUploadIsTheAdminsWithCsrf() throws Exception {
        byte[] mp4 = new Mp4Builder().build();
        mvc.perform(post("/api/admin/videos").param("name", "x").with(admin()).contentType("video/mp4").content(mp4))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/videos").param("name", "x").with(viewer()).with(csrf()).contentType("video/mp4")
                .content(mp4)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/videos").param("name", "x").with(admin()).with(csrf())
                .contentType("application/octet-stream").content(mp4)).andExpect(status().isUnsupportedMediaType());
        for (String name : List.of("", "   ", "a".repeat(81), "line\nbreak")) {
            assertThat(upload(mp4, name).getResponse().getStatus()).as(name).isEqualTo(400);
        }
        assertThat(filesInVideos()).isEmpty();
    }

    // --- poster, rename ---------------------------------------------------------------------------------------

    @Test
    void thePosterAndTonesMakeItChoosableAndThePosterLosesItsMetadata() throws Exception {
        String id = uploaded(new Mp4Builder().build());
        byte[] exifJpeg = MetadataStripperTest.jpegWithMetadata();
        MvcResult result = poster(id, exifJpeg, "image/jpeg", "#112233", "#445566", "#778899");
        assertThat(result.getResponse().getStatus()).as(result.getResponse().getContentAsString()).isEqualTo(200);
        JsonNode video = body(result);
        assertThat(video.get("ready").asBoolean()).isTrue();
        assertThat(video.get("tones").toString()).isEqualTo("[\"#112233\",\"#445566\",\"#778899\"]");
        byte[] stored = Files.readAllBytes(VIDEOS.resolve(id + ".poster.jpg"));
        assertThat(MetadataStripperTest.contains(stored, "GPSLatitude".getBytes(StandardCharsets.US_ASCII))).isFalse();
        assertThat(MetadataStripperTest.contains(stored, "xmpmeta".getBytes(StandardCharsets.US_ASCII))).isFalse();

        // a PNG replaces it
        assertThat(poster(id, png(Color.BLUE, 64, 64), "image/png", "#000000", "#111111", "#222222")
                .getResponse().getStatus()).isEqualTo(200);
        assertThat(filesInVideos()).containsExactly(id + ".mp4", id + ".poster.png");
    }

    @Test
    void aBadPosterOrBadTonesAreRefused() throws Exception {
        String id = uploaded(new Mp4Builder().build());
        byte[] fine = png(Color.RED, 64, 64);
        for (List<String> tones : List.of(List.of("#FFFFFF", "#000000", "#000000"), List.of("red", "#000000", "#000000"),
                List.of("#fff", "#000000", "#000000"))) {
            assertThat(poster(id, fine, "image/png", tones.get(0), tones.get(1), tones.get(2)).getResponse().getStatus())
                    .as(tones.toString()).isEqualTo(400);
        }
        assertThat(poster(id, "GIF89a....".getBytes(StandardCharsets.US_ASCII), "image/png", "#000000", "#000000",
                "#000000").getResponse().getStatus()).isEqualTo(400);
        assertThat(poster(id, Arrays.copyOf(fine, 40), "image/png", "#000000", "#000000", "#000000").getResponse()
                .getStatus()).isEqualTo(400);
        assertThat(poster(id, png(Color.RED, 65, 10), "image/png", "#000000", "#000000", "#000000").getResponse()
                .getStatus()).isEqualTo(400);
        assertThat(poster("01J0000000000000000000000A", fine, "image/png", "#000000", "#000000", "#000000")
                .getResponse().getStatus()).isEqualTo(404);
        assertThat(jdbc.sql("SELECT poster_type FROM wallpaper_video").query(String.class).optional()).isEmpty();
    }

    @Test
    void renameAndList() throws Exception {
        String id = ready();
        send(patch("/api/admin/videos/" + id), Map.of("name", " Sea at dusk ")).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Sea at dusk"));
        send(patch("/api/admin/videos/" + id), Map.of("name", "")).andExpect(status().isBadRequest());
        mvc.perform(get("/api/admin/videos").with(admin())).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id)).andExpect(jsonPath("$[0].name").value("Sea at dusk"))
                .andExpect(jsonPath("$[0].usedBy.chapters").isEmpty());
        mvc.perform(get("/api/admin/videos").with(viewer())).andExpect(status().isForbidden());
    }

    // --- choosing it ------------------------------------------------------------------------------------------

    @Test
    void aChapterMayChooseAReadyVideoOnly() throws Exception {
        String pending = uploaded(new Mp4Builder().build());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "video:" + pending))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unknown-video"))
                .andExpect(jsonPath("$.errors[0].field").value("wallpaper"));
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "video:01J0000000000000000000000A"))
                .andExpect(status().isUnprocessableEntity());
        for (String bad : List.of("video:", "video:abc", "video:01j0000000000000000000000a", "VIDEO:" + pending,
                "video:" + pending + " ")) {
            send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", bad))
                    .andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("wallpaper"));
        }
        String id = ready();
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("wallpaper", "video:" + id))
                .andExpect(status().isOk()).andExpect(jsonPath("$.wallpaper").value("video:" + id));
    }

    /** A white video seen through the veil over a dark page leaves no text colour that reads in dark mode. */
    @Test
    void aVideoWhoseTonesLeaveTheChaptersThemeUnreadableIsRefused() throws Exception {
        String white = ready("#ffffff", "#ffffff", "#ffffff");
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "minimal-blush")
                .put("wallpaper", "video:" + white)).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:unreadable-palette"))
                .andExpect(jsonPath("$.modes[0]").value("dark"))
                .andExpect(jsonPath("$.errors[0].field").value("wallpaper"));
        String dusk = ready("#2a1d24", "#3a2830", "#22171d");
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "minimal-blush")
                .put("wallpaper", "video:" + dusk)).andExpect(status().isOk());
    }

    @Test
    void theDatabaseTakesAVideoReferenceAndNothingLikeIt() {
        jdbc.sql("UPDATE world SET wallpaper = 'video:01J0000000000000000000000A' WHERE id = :id")
                .param("id", FIRST_WORLD).update();
        for (String bad : List.of("video:01j0000000000000000000000a", "video:01J000", "video:../x", "videos:01J0000000000000000000000A")) {
            assertThatThrownBy(() -> jdbc.sql("UPDATE world SET wallpaper = :w WHERE id = :id").param("w", bad)
                    .param("id", FIRST_WORLD).update()).as(bad).isInstanceOf(DataIntegrityViolationException.class);
        }
    }

    @Test
    void aThemeMayShowAReadyVideoAndItsTonesCountInTheContrastCheck() throws Exception {
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "sea-live")).andExpect(status().isCreated());
        String pending = uploaded(new Mp4Builder().build());
        send(put("/api/admin/themes/sea-live"), Map.of("name", "Sea", "definition", liveTheme("video:" + pending,
                "jasmine-night"))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("definition.background.value.light"));

        // a black page with grey text: the grey reads on black, not on a white video seen through the veil
        String white = ready("#ffffff", "#ffffff", "#ffffff");
        ObjectNode definition = liveTheme("video:" + white, "jasmine-night");
        ((ObjectNode) definition.at("/palette/light")).put("bg", "#000000").put("bgAlt", "#000000")
                .put("surface", "#000000").put("text", "#bbbbbb");
        MvcResult saved = send(put("/api/admin/themes/sea-live"), Map.of("name", "Sea", "definition", definition))
                .andExpect(status().isOk()).andReturn();
        JsonNode warnings = body(saved).get("contrastWarnings");
        assertThat(warnings.toString()).contains("\"mode\":\"light\",\"role\":\"text\",\"change\":\"replaced\"");
    }

    // --- viewers ----------------------------------------------------------------------------------------------

    @Test
    void viewersGetTheVideoOnlyWhileAPublishedChapterThatShowsItIsOpen() throws Exception {
        String id = ready();
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/media/" + id + "/poster").with(viewer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/media/" + id + "/video").with(admin())).andExpect(status().isOk());

        chapterOnVideo(id);
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "video/mp4"))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("Cache-Control", org.hamcrest.Matchers.containsString("private")));
        mvc.perform(get("/api/media/" + id + "/poster").with(viewer())).andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"));
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.wallpaper").value("video:" + id))
                .andExpect(jsonPath("$.videos[0].id").value(id))
                .andExpect(jsonPath("$.videos[0].tones[1]").value("#fbf3f5"));

        lockFirstChapter();
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/media/" + id + "/poster").with(viewer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.locked").value(true))
                .andExpect(jsonPath("$.wallpaper").isEmpty())
                .andExpect(jsonPath("$.videos").doesNotExist());

        jdbc.sql("UPDATE world SET unlock_at = NULL, published = FALSE WHERE id = :id").param("id", FIRST_WORLD).update();
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/media/" + id + "/video")).andExpect(status().is4xxClientError());
    }

    @Test
    void aThemesVideoReachesViewersOfItsOpenChaptersAndNotTheLockedTeaser() throws Exception {
        String id = ready();
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "sea-live")).andExpect(status().isCreated());
        send(put("/api/admin/themes/sea-live"), Map.of("name", "Sea", "definition", liveTheme("video:" + id,
                "jasmine-night"))).andExpect(status().isOk());
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "sea-live").put("published", true))
                .andExpect(status().isOk());
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isOk());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.sceneTheme.definition.background.value.light").value("video:" + id))
                .andExpect(jsonPath("$.videos[0].id").value(id));

        // the theme counts only through a published chapter
        jdbc.sql("UPDATE world SET published = FALSE WHERE id = :id").param("id", FIRST_WORLD).update();
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());
        jdbc.sql("UPDATE world SET published = TRUE WHERE id = :id").param("id", FIRST_WORLD).update();

        lockFirstChapter();
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());
        MvcResult teaser = mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.sceneTheme.definition.background.type").value("solid")).andReturn();
        assertThat(teaser.getResponse().getContentAsString()).doesNotContain(id);
        MvcResult home = mvc.perform(get("/api/experience").with(viewer())).andExpect(status().isOk()).andReturn();
        assertThat(home.getResponse().getContentAsString()).doesNotContain(id);
    }

    /**
     * Every video a chapter could show at once (its own wallpaper and its theme's background), under both frames: the
     * locked chapter's responses name neither, so no video URL can be built from them.
     */
    @Test
    void aLockedFramedChapterNeverNamesAVideo() throws Exception {
        // dark tones: readable under the theme in both modes
        String own = ready("#202020", "#202020", "#202020");
        String themed = ready("#202020", "#202020", "#202020");
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "sea-live")).andExpect(status().isCreated());
        send(put("/api/admin/themes/sea-live"), Map.of("name", "Sea", "definition", liveTheme("video:" + themed,
                "video:" + themed).put("frame", "winter-rose"))).andExpect(status().isOk());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "sea-live")
                .put("wallpaper", "video:" + own).put("frame", "lotus-pond").put("published", true))
                .andExpect(status().isOk());
        lockFirstChapter();

        for (String path : List.of("/api/worlds/" + FIRST_SLUG, "/api/experience")) {
            String sent = mvc.perform(get(path).with(viewer())).andExpect(status().isOk()).andReturn().getResponse()
                    .getContentAsString();
            assertThat(sent).as(path).contains("winter-rose").doesNotContain(own, themed, "video:", "/video",
                    "/poster");
        }
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer()))
                .andExpect(jsonPath("$.locked").value(true))
                .andExpect(jsonPath("$.wallpaper").isEmpty())
                .andExpect(jsonPath("$.frame").value("lotus-pond"))
                .andExpect(jsonPath("$.videos").doesNotExist());
        for (String id : List.of(own, themed)) {
            mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());
            mvc.perform(get("/api/media/" + id + "/poster").with(viewer())).andExpect(status().isNotFound());
        }
    }

    /** A chapter's own wallpaper replaces its theme's background: the theme's video is then not shown, nor served. */
    @Test
    void aThemesVideoUnderAChaptersOwnWallpaperIsNotServed() throws Exception {
        String id = ready();
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "sea-live")).andExpect(status().isCreated());
        send(put("/api/admin/themes/sea-live"), Map.of("name", "Sea", "definition", liveTheme("video:" + id,
                "jasmine-night"))).andExpect(status().isOk());
        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().put("themeId", "sea-live").put("wallpaper", "rose-garden")
                .put("published", true)).andExpect(status().isOk());
        mvc.perform(get("/api/media/" + id + "/video").with(viewer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/media/" + id + "/poster").with(viewer())).andExpect(status().isNotFound());
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.videos").isEmpty());
    }

    @Test
    void anOpenChapterListsOnlyVideosThatAreReady() throws Exception {
        String id = ready();
        chapterOnVideo(id);
        jdbc.sql("UPDATE wallpaper_video SET poster_type = NULL, tone_top = NULL, tone_centre = NULL, tone_bottom = NULL")
                .update();
        mvc.perform(get("/api/worlds/" + FIRST_SLUG).with(viewer())).andExpect(status().isOk())
                .andExpect(jsonPath("$.videos").isEmpty());
    }

    // --- ranges -----------------------------------------------------------------------------------------------

    @Test
    void theVideoIsServedInSingleByteRanges() throws Exception {
        String id = ready();
        byte[] whole = Files.readAllBytes(VIDEOS.resolve(id + ".mp4"));
        int size = whole.length;
        String url = "/api/media/" + id + "/video";

        MvcResult part = mvc.perform(get(url).with(admin()).header("Range", "bytes=10-19"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Range", "bytes 10-19/" + size))
                .andExpect(header().string("Content-Length", "10"))
                .andExpect(header().string("Accept-Ranges", "bytes")).andReturn();
        assertThat(part.getResponse().getContentAsByteArray()).isEqualTo(Arrays.copyOfRange(whole, 10, 20));

        mvc.perform(get(url).with(admin()).header("Range", "bytes=0-")).andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Range", "bytes 0-" + (size - 1) + "/" + size));
        MvcResult tail = mvc.perform(get(url).with(admin()).header("Range", "bytes=-8"))
                .andExpect(status().isPartialContent()).andReturn();
        assertThat(tail.getResponse().getContentAsByteArray()).isEqualTo(Arrays.copyOfRange(whole, size - 8, size));
        MvcResult longer = mvc.perform(get(url).with(admin()).header("Range", "bytes=-" + (size + 1000)))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Range", "bytes 0-" + (size - 1) + "/" + size)).andReturn();
        assertThat(longer.getResponse().getContentAsByteArray()).isEqualTo(whole);
        mvc.perform(get(url).with(admin()).header("Range", "bytes=" + (size - 4) + "-999999999999"))
                .andExpect(status().isPartialContent())
                .andExpect(header().string("Content-Range", "bytes " + (size - 4) + "-" + (size - 1) + "/" + size));

        mvc.perform(get(url).with(admin()).header("Range", "bytes=" + size + "-"))
                .andExpect(status().isRequestedRangeNotSatisfiable())
                .andExpect(header().string("Content-Range", "bytes */" + size));
        mvc.perform(get(url).with(admin()).header("Range", "bytes=-0")).andExpect(status().isRequestedRangeNotSatisfiable());

        for (String ignored : List.of("bytes=0-1,4-5", "items=0-1", "bytes=9-3", "bytes=x-")) {
            MvcResult full = mvc.perform(get(url).with(admin()).header("Range", ignored)).andExpect(status().isOk())
                    .andReturn();
            assertThat(full.getResponse().getContentAsByteArray()).as(ignored).isEqualTo(whole);
        }
    }

    // --- delete, export ---------------------------------------------------------------------------------------

    @Test
    void aVideoInUseIsNotDeleted() throws Exception {
        String id = ready();
        chapterOnVideo(id);
        send(post("/api/admin/themes/minimal-blush/duplicate"), Map.of("id", "sea-live")).andExpect(status().isCreated());
        send(put("/api/admin/themes/sea-live"), Map.of("name", "Sea", "definition", liveTheme("video:" + id,
                "jasmine-night"))).andExpect(status().isOk());

        send(delete("/api/admin/videos/" + id), null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("urn:ourstory:problem:video-in-use"))
                .andExpect(jsonPath("$.usedBy.chapters[0]").value(FIRST_SLUG))
                .andExpect(jsonPath("$.usedBy.themes[0]").value("sea-live"));
        assertThat(filesInVideos()).contains(id + ".mp4");

        send(put("/api/admin/worlds/" + FIRST_WORLD), worldBody().putNull("wallpaper")).andExpect(status().isOk());
        send(put("/api/admin/themes/sea-live"), Map.of("name", "Sea", "definition", liveTheme("rose-garden",
                "jasmine-night"))).andExpect(status().isOk());
        send(delete("/api/admin/videos/" + id), null).andExpect(status().isNoContent());
        assertThat(filesInVideos()).isEmpty();
        send(delete("/api/admin/videos/" + id), null).andExpect(status().isNotFound());
    }

    @Test
    void anExportCarriesTheReferenceAndAnImportRefusesOneThisServerHasNot() throws Exception {
        String id = ready();
        chapterOnVideo(id);
        MvcResult exported = mvc.perform(get("/api/admin/config/export").with(admin())).andExpect(status().isOk())
                .andReturn();
        assertThat(exported.getResponse().getContentAsString()).contains("\"wallpaper\":\"video:" + id + "\"");

        Map<String, Object> chapter = new HashMap<>();
        chapter.put("slug", FIRST_SLUG);
        chapter.put("wallpaper", "video:01J0000000000000000000000A");
        Map<String, Object> bundle = Map.of("format", "ourstory-config", "version", 1, "themes", List.of(),
                "layouts", List.of(), "chapters", List.of(chapter));
        send(post("/api/admin/config/import"), bundle).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("chapters[0].wallpaper"));

        Map<String, Object> theme = Map.of("format", "ourstory-config", "version", 1, "themes", List.of(Map.of("id",
                "sea-live", "name", "Sea", "definition", liveTheme("video:01J0000000000000000000000A", "rose-garden"))),
                "layouts", List.of(), "chapters", List.of());
        send(post("/api/admin/config/import"), theme).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("themes[0].definition.background.value.light"));

        chapter.put("wallpaper", "video:" + id);
        send(post("/api/admin/config/import"), bundle).andExpect(status().isOk());
    }
}
