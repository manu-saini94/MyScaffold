-- Our World Phase 2 (docs/our-world-plan.md, Part E): themes and layouts as structured JSON, chapter scene settings
-- and moment coordinates. The request validation (com.ourstory.admin.SceneDefinitions) stays the authority; the CHECKs
-- here are the last line of defence.
--
-- definition is the validated JSON of the theme or layout, stored as-is. Built-ins (built_in = TRUE) are upserted from
-- classpath:scenes/** on every startup and are read-only through the API; based_on names the built-in a custom copy
-- was duplicated from (its "reset to original" target).
CREATE TABLE scene_theme (
    id         VARCHAR(64)  NOT NULL PRIMARY KEY,
    name       VARCHAR(80)  NOT NULL,
    built_in   BOOLEAN      DEFAULT FALSE NOT NULL,
    based_on   VARCHAR(64),
    definition CLOB         NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_scene_theme_id CHECK (REGEXP_LIKE(id, '^[a-z0-9]+(-[a-z0-9]+)*$')),
    CONSTRAINT ck_scene_theme_based_on CHECK (based_on IS NULL OR REGEXP_LIKE(based_on, '^[a-z0-9]+(-[a-z0-9]+)*$'))
);

CREATE TABLE scene_layout (
    id         VARCHAR(64)  NOT NULL PRIMARY KEY,
    name       VARCHAR(80)  NOT NULL,
    built_in   BOOLEAN      DEFAULT FALSE NOT NULL,
    based_on   VARCHAR(64),
    definition CLOB         NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_scene_layout_id CHECK (REGEXP_LIKE(id, '^[a-z0-9]+(-[a-z0-9]+)*$')),
    CONSTRAINT ck_scene_layout_based_on CHECK (based_on IS NULL OR REGEXP_LIKE(based_on, '^[a-z0-9]+(-[a-z0-9]+)*$'))
);

-- All nullable: a chapter without them renders exactly as before (layout_id NULL falls back to the old layout column).
-- A theme or layout cannot be deleted while a chapter points at it (no ON DELETE action).
ALTER TABLE world ADD COLUMN theme_id VARCHAR(64);
ALTER TABLE world ADD COLUMN layout_id VARCHAR(64);
ALTER TABLE world ADD COLUMN transition_in VARCHAR(40);
ALTER TABLE world ADD COLUMN transition_ms INT;
ALTER TABLE world ADD COLUMN transition_easing VARCHAR(32);
ALTER TABLE world ADD CONSTRAINT fk_world_theme FOREIGN KEY (theme_id) REFERENCES scene_theme (id);
ALTER TABLE world ADD CONSTRAINT fk_world_layout FOREIGN KEY (layout_id) REFERENCES scene_layout (id);
ALTER TABLE world ADD CONSTRAINT ck_world_transition_in
    CHECK (transition_in IS NULL OR REGEXP_LIKE(transition_in, '^[a-z0-9]+(-[a-z0-9]+)*$'));
ALTER TABLE world ADD CONSTRAINT ck_world_transition_ms CHECK (transition_ms IS NULL OR transition_ms BETWEEN 100 AND 6000);
ALTER TABLE world ADD CONSTRAINT ck_world_transition_easing
    CHECK (transition_easing IS NULL OR REGEXP_LIKE(transition_easing, '^[a-z0-9]+(-[a-z0-9]+)*$'));
CREATE INDEX idx_world_theme ON world (theme_id);
CREATE INDEX idx_world_layout ON world (layout_id);

-- Map Journey coordinates (decision D6), entered in the moments editor. Both or neither.
ALTER TABLE moment ADD COLUMN lat DOUBLE PRECISION;
ALTER TABLE moment ADD COLUMN lng DOUBLE PRECISION;
ALTER TABLE moment ADD CONSTRAINT ck_moment_lat CHECK (lat IS NULL OR lat BETWEEN -90 AND 90);
ALTER TABLE moment ADD CONSTRAINT ck_moment_lng CHECK (lng IS NULL OR lng BETWEEN -180 AND 180);
ALTER TABLE moment ADD CONSTRAINT ck_moment_coordinates CHECK ((lat IS NULL) = (lng IS NULL));
