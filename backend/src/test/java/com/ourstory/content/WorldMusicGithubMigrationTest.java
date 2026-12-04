package com.ourstory.content;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;

/**
 * V12 repairs chapters saved with a GitHub music link before the bundled songs: a link to one of the songs in
 * frontend/mp3 becomes its /assets/music/ path, any other GitHub link is cleared, everything else is left alone.
 * Flyway ran it on an empty database already; this runs it again over rows written the old way.
 */
class WorldMusicGithubMigrationTest extends ContentTestBase {

    private static final String REPO = "https://github.com/someone/our-story/blob/main/frontend/mp3/";
    private static final String RAW = "https://raw.githubusercontent.com/someone/our-story/main/frontend/mp3/";

    private void runV12() throws Exception {
        String sql = new ClassPathResource("db/migration/V12__world_music_github_links.sql")
                .getContentAsString(StandardCharsets.UTF_8);
        for (String statement : sql.replaceAll("(?m)^--.*$", "").split(";")) {
            if (!statement.isBlank()) {
                jdbc.sql(statement).update();
            }
        }
    }

    private String withMusic(String url) {
        String id = newWorld("m-" + Integer.toHexString(String.valueOf(url).hashCode()), 90).id();
        jdbc.sql("UPDATE world SET music_url = :u WHERE id = :id").param("u", url).param("id", id).update();
        return id;
    }

    private String music(String id) {
        return jdbc.sql("SELECT music_url FROM world WHERE id = :id").param("id", id).query(String.class)
                .optional().orElse(null);
    }

    @Test
    void gitHubLinksToABundledSongBecomeItsPathAndOtherGitHubLinksAreCleared() throws Exception {
        Map<String, String> expected = new LinkedHashMap<>();
        expected.put(REPO + "Ed%20Patrick%20-%20Eyes%20On%20YOu.mp3", "/assets/music/ed-patrick-eyes-on-you.mp3");
        expected.put(REPO + "Ed%20Sheeran%20-%20Tenerife%20Sea.mp3?raw=true", "/assets/music/ed-sheeran-tenerife-sea.mp3");
        expected.put(RAW + "kadhalar_dhinam_theme.mp3", "/assets/music/kadhalar-dhinam-theme.mp3");
        expected.put(RAW + "kadhalar_dhinam_bgm.mp3", "/assets/music/kadhalar-dhinam-bgm.mp3");
        // the byte-identical copy is not bundled: it plays as the song it copies
        expected.put("https://GITHUB.com/someone/our-story/raw/main/frontend/mp3/kadhalar_dhinam_bgm%20(1).mp3",
                "/assets/music/kadhalar-dhinam-bgm.mp3");
        expected.put(RAW + "Lord%20Huron%20-%20The%20Night%20We%20Met.mp3", "/assets/music/lord-huron-the-night-we-met.mp3");
        expected.put("https://media.githubusercontent.com/media/x/y/main/Tori%20Harper%20-%20After%20Dark.MP3#t=3",
                "/assets/music/tori-harper-after-dark.mp3");
        expected.put(REPO + "another-song.mp3", null);
        expected.put("https://github.com/someone/our-story", null);
        expected.put("https://www.github.com/", null);
        // not GitHub: untouched
        expected.put("https://music.test/kadhalar_dhinam_theme.mp3", "https://music.test/kadhalar_dhinam_theme.mp3");
        expected.put("https://notgithub.com/kadhalar_dhinam_theme.mp3", "https://notgithub.com/kadhalar_dhinam_theme.mp3");
        expected.put("https://github.com.example.test/kadhalar_dhinam_theme.mp3",
                "https://github.com.example.test/kadhalar_dhinam_theme.mp3");
        expected.put("/assets/music/kadhalar-dhinam-theme.mp3", "/assets/music/kadhalar-dhinam-theme.mp3");

        Map<String, String> ids = new LinkedHashMap<>();
        expected.keySet().forEach(url -> ids.put(url, withMusic(url)));
        String silent = newWorld("m-silent", 91).id();
        runV12();

        expected.forEach((url, after) -> assertThat(music(ids.get(url))).as(url).isEqualTo(after));
        assertThat(music(silent)).isNull();
    }
}
