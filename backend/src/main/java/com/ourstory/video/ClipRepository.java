package com.ourstory.video;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** The clip rows. */
@Repository
public class ClipRepository {

    private static final String ORDER = " ORDER BY sort_order, id";

    private final JdbcClient jdbc;

    public ClipRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(Clip c) {
        jdbc.sql("""
                INSERT INTO clip (id, world_id, caption, status, failure, width, height, duration_ms, has_audio,
                                  size_bytes, poster_type, sort_order, created_at)
                VALUES (:id, :world, :caption, :status, :failure, :w, :h, :ms, :audio, :bytes, :poster, :sort,
                        :created)
                """)
                .param("id", c.id()).param("world", c.worldId()).param("caption", c.caption())
                .param("status", c.status().name()).param("failure", c.failure()).param("w", c.width())
                .param("h", c.height()).param("ms", c.durationMs()).param("audio", c.hasAudio())
                .param("bytes", c.sizeBytes()).param("poster", c.posterType()).param("sort", c.sortOrder())
                .param("created", c.createdAt().atOffset(ZoneOffset.UTC))
                .update();
    }

    public Optional<Clip> findById(String id) {
        return jdbc.sql("SELECT * FROM clip WHERE id = :id").param("id", id).query(ClipRepository::map).optional();
    }

    public List<Clip> findByWorld(String worldId) {
        return jdbc.sql("SELECT * FROM clip WHERE world_id = :world" + ORDER).param("world", worldId)
                .query(ClipRepository::map).list();
    }

    /** Every READY clip, by chapter, in display order. */
    public Map<String, List<Clip>> readyByWorld() {
        return jdbc.sql("SELECT * FROM clip WHERE status = 'READY'" + ORDER).query(ClipRepository::map).list().stream()
                .collect(Collectors.groupingBy(Clip::worldId));
    }

    public List<Clip> findProcessing() {
        return jdbc.sql("SELECT * FROM clip WHERE status = 'PROCESSING' ORDER BY created_at, id")
                .query(ClipRepository::map).list();
    }

    /**
     * The clip, only if a viewer may see it now: it is READY and its chapter is published and open. The rule is part
     * of the query, so a clip of a hidden or locked chapter reads exactly like a missing one.
     */
    public Optional<Clip> findViewable(String id, Instant now) {
        return jdbc.sql("""
                        SELECT c.* FROM clip c JOIN world w ON w.id = c.world_id
                        WHERE c.id = :id AND c.status = 'READY' AND w.published = TRUE
                          AND (w.unlock_at IS NULL OR w.unlock_at <= :now)
                        """)
                .param("id", id).param("now", now.atOffset(ZoneOffset.UTC))
                .query(ClipRepository::map).optional();
    }

    public Map<String, Integer> countsByWorld() {
        return jdbc.sql("SELECT world_id, COUNT(*) AS n FROM clip GROUP BY world_id")
                .query((rs, i) -> Map.entry(rs.getString("world_id"), rs.getInt("n"))).list().stream()
                .collect(Collectors.toMap(Map.Entry::getKey, Map.Entry::getValue));
    }

    public int nextSortOrder(String worldId) {
        return jdbc.sql("SELECT COALESCE(MAX(sort_order), 0) + 1 FROM clip WHERE world_id = :world")
                .param("world", worldId).query(Integer.class).single();
    }

    /** False when the clip was deleted meanwhile (or is no longer waiting). */
    public boolean markReady(String id, int width, int height, int durationMs, boolean hasAudio, long sizeBytes,
            String posterType) {
        return jdbc.sql("""
                UPDATE clip SET status = 'READY', failure = NULL, width = :w, height = :h, duration_ms = :ms,
                                has_audio = :audio, size_bytes = :bytes, poster_type = :poster
                WHERE id = :id AND status = 'PROCESSING'
                """)
                .param("id", id).param("w", width).param("h", height).param("ms", durationMs)
                .param("audio", hasAudio).param("bytes", sizeBytes).param("poster", posterType).update() == 1;
    }

    public void markFailed(String id, String failure) {
        jdbc.sql("UPDATE clip SET status = 'FAILED', failure = :failure WHERE id = :id AND status = 'PROCESSING'")
                .param("id", id).param("failure", failure).update();
    }

    public boolean setCaption(String id, String caption) {
        return jdbc.sql("UPDATE clip SET caption = :caption WHERE id = :id")
                .param("id", id).param("caption", caption).update() == 1;
    }

    public boolean setEffects(String id, ClipEffects effects) {
        return jdbc.sql("""
                UPDATE clip SET filter = :filter, transition = :transition, trim_start_ms = :start,
                                trim_end_ms = :end
                WHERE id = :id
                """)
                .param("id", id).param("filter", effects.filter().name())
                .param("transition", effects.transition().name()).param("start", effects.trimStartMs())
                .param("end", effects.trimEndMs()).update() == 1;
    }

    public boolean setPosterType(String id, String posterType) {
        return jdbc.sql("UPDATE clip SET poster_type = :type WHERE id = :id")
                .param("id", id).param("type", posterType).update() == 1;
    }

    public boolean delete(String id) {
        return jdbc.sql("DELETE FROM clip WHERE id = :id").param("id", id).update() == 1;
    }

    /** Sets sort_order 1..n following the list, all or nothing. */
    @Transactional
    public void reorder(List<String> orderedIds) {
        int position = 1;
        for (String id : orderedIds) {
            jdbc.sql("UPDATE clip SET sort_order = :sort WHERE id = :id")
                    .param("sort", position++).param("id", id).update();
        }
    }

    private static Clip map(ResultSet rs, int row) throws SQLException {
        return new Clip(rs.getString("id"), rs.getString("world_id"), rs.getString("caption"),
                Clip.Status.valueOf(rs.getString("status")), rs.getString("failure"), rs.getInt("width"),
                rs.getInt("height"), rs.getInt("duration_ms"), rs.getBoolean("has_audio"), rs.getLong("size_bytes"),
                rs.getString("poster_type"), rs.getInt("sort_order"),
                rs.getObject("created_at", OffsetDateTime.class).toInstant(),
                new ClipEffects(ClipEffects.Filter.valueOf(rs.getString("filter")),
                        ClipEffects.Transition.valueOf(rs.getString("transition")), rs.getInt("trim_start_ms"),
                        rs.getObject("trim_end_ms", Integer.class)));
    }
}
