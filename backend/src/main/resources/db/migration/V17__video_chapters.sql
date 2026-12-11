-- Video memories (docs/video-memories-plan.md, Phase 3). A chapter is now of one kind: photos (moments) or videos
-- (clips). It is chosen when the chapter is made and never changes.
ALTER TABLE world ADD COLUMN kind VARCHAR(8) DEFAULT 'PHOTO' NOT NULL;
ALTER TABLE world ADD CONSTRAINT ck_world_kind CHECK (kind IN ('PHOTO', 'VIDEO'));

-- One video memory of a chapter. The file lives in {OURSTORY_DATA_DIR}/clips/{id}.mp4 (its poster beside it).
-- PROCESSING: the upload is waiting to be converted; only a READY clip is ever shown or served.
CREATE TABLE clip (
    id          VARCHAR(26)  NOT NULL PRIMARY KEY,
    world_id    VARCHAR(26)  NOT NULL,
    caption     VARCHAR(200),
    status      VARCHAR(10)  NOT NULL,
    failure     VARCHAR(300),
    width       INT          NOT NULL,
    height      INT          NOT NULL,
    duration_ms INT          NOT NULL,
    has_audio   BOOLEAN      NOT NULL,
    size_bytes  BIGINT       NOT NULL,
    poster_type VARCHAR(20),
    sort_order  INT          NOT NULL,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_clip_status CHECK (status IN ('PROCESSING', 'READY', 'FAILED')),
    CONSTRAINT ck_clip_poster CHECK (poster_type IS NULL OR poster_type IN ('image/jpeg', 'image/png')),
    CONSTRAINT fk_clip_world FOREIGN KEY (world_id) REFERENCES world (id) ON DELETE CASCADE
);
CREATE INDEX idx_clip_world_sort ON clip (world_id, sort_order, id);
