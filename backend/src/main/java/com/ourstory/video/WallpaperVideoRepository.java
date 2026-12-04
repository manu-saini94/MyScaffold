package com.ourstory.video;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ourstory.admin.VideoWallpapers;
import com.ourstory.admin.WallpaperRef;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** The wallpaper_video rows, and where a video is used (themes' live backgrounds, chapters' own wallpapers). */
@Repository
public class WallpaperVideoRepository implements VideoWallpapers {

    private static final Logger log = LoggerFactory.getLogger(WallpaperVideoRepository.class);

    private final JdbcClient jdbc;
    private final ObjectMapper mapper;

    public WallpaperVideoRepository(JdbcClient jdbc, ObjectMapper mapper) {
        this.jdbc = jdbc;
        this.mapper = mapper;
    }

    /** Where a video is used: theme ids and chapter slugs. */
    public record Usage(List<String> themes, List<String> chapters) {
        public boolean isEmpty() {
            return themes.isEmpty() && chapters.isEmpty();
        }
    }

    public void insert(WallpaperVideo v) {
        jdbc.sql("""
                INSERT INTO wallpaper_video (id, name, width, height, duration_ms, has_audio, size_bytes, created_at)
                VALUES (:id, :name, :w, :h, :ms, :audio, :bytes, :created)
                """)
                .param("id", v.id()).param("name", v.name()).param("w", v.width()).param("h", v.height())
                .param("ms", v.durationMs()).param("audio", v.hasAudio()).param("bytes", v.sizeBytes())
                .param("created", v.createdAt().atOffset(ZoneOffset.UTC))
                .update();
    }

    public List<WallpaperVideo> findAll() {
        return jdbc.sql("SELECT * FROM wallpaper_video ORDER BY created_at DESC, id DESC")
                .query(WallpaperVideoRepository::map).list();
    }

    public Optional<WallpaperVideo> findById(String id) {
        return jdbc.sql("SELECT * FROM wallpaper_video WHERE id = :id").param("id", id)
                .query(WallpaperVideoRepository::map).optional();
    }

    public List<WallpaperVideo> findByIds(List<String> ids) {
        if (ids.isEmpty()) {
            return List.of();
        }
        return jdbc.sql("SELECT * FROM wallpaper_video WHERE id IN (:ids) ORDER BY id").param("ids", ids)
                .query(WallpaperVideoRepository::map).list();
    }

    public boolean rename(String id, String name) {
        return jdbc.sql("UPDATE wallpaper_video SET name = :name WHERE id = :id")
                .param("id", id).param("name", name).update() == 1;
    }

    /** Sets the poster's type and the three tones together (the table's CHECK keeps them together too). */
    public boolean setPoster(String id, String posterType, List<String> tones) {
        return jdbc.sql("""
                UPDATE wallpaper_video SET poster_type = :type, tone_top = :top, tone_centre = :centre,
                                           tone_bottom = :bottom
                WHERE id = :id
                """)
                .param("id", id).param("type", posterType).param("top", tones.get(0))
                .param("centre", tones.get(1)).param("bottom", tones.get(2)).update() == 1;
    }

    public boolean delete(String id) {
        return jdbc.sql("DELETE FROM wallpaper_video WHERE id = :id").param("id", id).update() == 1;
    }

    @Override
    public boolean isReady(String videoId) {
        return findById(videoId).map(WallpaperVideo::ready).orElse(false);
    }

    @Override
    public List<String> of(String videoId) {
        return findById(videoId).map(WallpaperVideo::tones).orElse(List.of());
    }

    /** The themes (built-in or custom) whose live background shows {@code id} in either mode, and the chapters
     * whose own wallpaper is {@code id}. */
    public Usage usage(String id) {
        String ref = WallpaperRef.VIDEO_PREFIX + id;
        List<String> themes = jdbc.sql("SELECT id, definition FROM scene_theme WHERE POSITION(:ref IN definition) > 0"
                        + " ORDER BY id")
                .param("ref", ref)
                .query((rs, i) -> Map.entry(rs.getString("id"), rs.getString("definition"))).list().stream()
                .filter(t -> showsVideo(t.getKey(), t.getValue(), ref)).map(Map.Entry::getKey).toList();
        List<String> chapters = jdbc.sql("SELECT slug FROM world WHERE wallpaper = :ref ORDER BY sort_order, id")
                .param("ref", ref).query(String.class).list();
        return new Usage(themes, chapters);
    }

    /**
     * Whether a PUBLISHED chapter that is open at {@code now} shows video {@code id}: as its own wallpaper, or through
     * its theme's live background when it has no wallpaper of its own (which would replace it). A locked chapter never
     * does (its teaser shows the palette colour instead).
     */
    public boolean isShownInOpenChapter(String id, Instant now) {
        String ref = WallpaperRef.VIDEO_PREFIX + id;
        OffsetDateTime at = now.atOffset(ZoneOffset.UTC);
        boolean own = jdbc.sql("""
                        SELECT COUNT(*) FROM world w WHERE w.wallpaper = :ref AND w.published = TRUE
                          AND (w.unlock_at IS NULL OR w.unlock_at <= :now)
                        """)
                .param("ref", ref).param("now", at).query(Long.class).single() > 0;
        if (own) {
            return true;
        }
        return jdbc.sql("""
                        SELECT t.id, t.definition FROM scene_theme t
                        WHERE POSITION(:ref IN t.definition) > 0
                          AND EXISTS (SELECT 1 FROM world w WHERE w.theme_id = t.id AND w.published = TRUE
                                      AND w.wallpaper IS NULL
                                      AND (w.unlock_at IS NULL OR w.unlock_at <= :now))
                        """)
                .param("ref", ref).param("now", at)
                .query((rs, i) -> Map.entry(rs.getString("id"), rs.getString("definition"))).list().stream()
                .anyMatch(t -> showsVideo(t.getKey(), t.getValue(), ref));
    }

    /**
     * Whether a stored theme's background is live with {@code ref} in either mode. Read from the JSON tree; a
     * definition that does not parse shows nothing (logged by theme id only).
     */
    private boolean showsVideo(String themeId, String definition, String ref) {
        JsonNode background;
        try {
            background = mapper.readTree(definition).path("background");
        } catch (JsonProcessingException e) {
            log.warn("Stored definition of theme '{}' does not parse; treating it as showing no video", themeId);
            return false;
        }
        if (!"live".equals(background.path("type").asText())) {
            return false;
        }
        JsonNode value = background.path("value");
        return ref.equals(value.path("light").asText(null)) || ref.equals(value.path("dark").asText(null));
    }

    private static WallpaperVideo map(ResultSet rs, int row) throws SQLException {
        String poster = rs.getString("poster_type");
        List<String> tones = poster == null ? List.of()
                : List.of(rs.getString("tone_top"), rs.getString("tone_centre"), rs.getString("tone_bottom"));
        return new WallpaperVideo(rs.getString("id"), rs.getString("name"), rs.getInt("width"), rs.getInt("height"),
                rs.getInt("duration_ms"), rs.getBoolean("has_audio"), rs.getLong("size_bytes"), poster, tones,
                rs.getObject("created_at", OffsetDateTime.class).toInstant());
    }
}
