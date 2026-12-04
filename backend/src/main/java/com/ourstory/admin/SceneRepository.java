package com.ourstory.admin;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** JDBC access to scene_theme and scene_layout. Table names come from {@link SceneKind}, never from input. */
@Repository
public class SceneRepository {

    private static final RowMapper<SceneRow> MAPPER = SceneRepository::map;
    /** Built-ins first, then the custom ones; each group by id. */
    private static final String ORDER = " ORDER BY built_in DESC, id";

    private final JdbcClient jdbc;

    public SceneRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<SceneRow> findAll(SceneKind kind) {
        return jdbc.sql("SELECT * FROM " + kind.table + ORDER).query(MAPPER).list();
    }

    public List<SceneRow> findCustom(SceneKind kind) {
        return jdbc.sql("SELECT * FROM " + kind.table + " WHERE built_in = FALSE" + ORDER).query(MAPPER).list();
    }

    public Optional<SceneRow> findById(SceneKind kind, String id) {
        return jdbc.sql("SELECT * FROM " + kind.table + " WHERE id = :id").param("id", id).query(MAPPER).optional();
    }

    /** The existing rows among {@code ids}, by id, in one query (none for an empty set). */
    public Map<String, SceneRow> findByIds(SceneKind kind, Collection<String> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        Map<String, SceneRow> rows = new LinkedHashMap<>();
        jdbc.sql("SELECT * FROM " + kind.table + " WHERE id IN (:ids)").param("ids", ids).query(MAPPER).list()
                .forEach(r -> rows.put(r.id(), r));
        return Map.copyOf(rows);
    }

    public boolean existsById(SceneKind kind, String id) {
        return jdbc.sql("SELECT COUNT(*) FROM " + kind.table + " WHERE id = :id").param("id", id)
                .query(Long.class).single() > 0;
    }

    public void insert(SceneKind kind, SceneRow row) {
        jdbc.sql("INSERT INTO " + kind.table + " (id, name, built_in, based_on, definition, created_at, updated_at) "
                        + "VALUES (:id, :name, :builtIn, :basedOn, :definition, :created, :updated)")
                .param("id", row.id()).param("name", row.name()).param("builtIn", row.builtIn())
                .param("basedOn", row.basedOn()).param("definition", row.definition())
                .param("created", toDb(row.createdAt())).param("updated", toDb(row.updatedAt()))
                .update();
    }

    /** Name, based_on, definition and updated_at of any row (the built-in seeder); false when the id is unknown. */
    public boolean update(SceneKind kind, SceneRow row) {
        return jdbc.sql("UPDATE " + kind.table + " SET name = :name, based_on = :basedOn, definition = :definition, "
                        + "updated_at = :updated WHERE id = :id")
                .param("id", row.id()).param("name", row.name()).param("basedOn", row.basedOn())
                .param("definition", row.definition()).param("updated", toDb(row.updatedAt()))
                .update() > 0;
    }

    /** Like {@link #update} but for a CUSTOM row only (the API and import paths); false otherwise. */
    public boolean updateCustom(SceneKind kind, SceneRow row) {
        return jdbc.sql("UPDATE " + kind.table + " SET name = :name, based_on = :basedOn, definition = :definition, "
                        + "updated_at = :updated WHERE id = :id AND built_in = FALSE")
                .param("id", row.id()).param("name", row.name()).param("basedOn", row.basedOn())
                .param("definition", row.definition()).param("updated", toDb(row.updatedAt()))
                .update() > 0;
    }

    /** Deletes a CUSTOM row only; a built-in row is never deleted here. */
    public boolean deleteCustom(SceneKind kind, String id) {
        return jdbc.sql("DELETE FROM " + kind.table + " WHERE id = :id AND built_in = FALSE").param("id", id)
                .update() > 0;
    }

    /** Slugs of the chapters that use the scene, in display order. */
    public List<String> usedBy(SceneKind kind, String id) {
        return jdbc.sql("SELECT slug FROM world WHERE " + kind.worldColumn + " = :id ORDER BY sort_order, id")
                .param("id", id).query(String.class).list();
    }

    /** Chapter slugs per used scene id, in one grouped read. */
    public Map<String, List<String>> usage(SceneKind kind) {
        Map<String, List<String>> usage = new LinkedHashMap<>();
        jdbc.sql("SELECT " + kind.worldColumn + " AS scene_id, slug FROM world WHERE " + kind.worldColumn
                        + " IS NOT NULL ORDER BY sort_order, id")
                .query((rs, i) -> usage.computeIfAbsent(rs.getString("scene_id"), k -> new ArrayList<>())
                        .add(rs.getString("slug"))).list();
        Map<String, List<String>> immutable = new LinkedHashMap<>();
        usage.forEach((k, v) -> immutable.put(k, List.copyOf(v)));
        return Map.copyOf(immutable);
    }

    private static OffsetDateTime toDb(Instant instant) {
        return instant == null ? null : instant.atOffset(ZoneOffset.UTC);
    }

    private static SceneRow map(ResultSet rs, int row) throws SQLException {
        return new SceneRow(rs.getString("id"), rs.getString("name"), rs.getBoolean("built_in"),
                rs.getString("based_on"), rs.getString("definition"),
                rs.getObject("created_at", OffsetDateTime.class).toInstant(),
                rs.getObject("updated_at", OffsetDateTime.class).toInstant());
    }
}
