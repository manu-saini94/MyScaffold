-- Live wallpapers, Phase 2c (docs/wallpapers.md): MP4 videos the admin uploads, played muted and looping behind a
-- chapter. The file lives in {OURSTORY_DATA_DIR}/videos/{id}.mp4 (its poster beside it); this row says what it is.
-- A video is choosable once its poster and its three sampled tones (top, centre, bottom of the first frame) are set.
CREATE TABLE wallpaper_video (
    id           VARCHAR(26)  NOT NULL PRIMARY KEY,
    name         VARCHAR(80)  NOT NULL,
    width        INT          NOT NULL,
    height       INT          NOT NULL,
    duration_ms  INT          NOT NULL,
    has_audio    BOOLEAN      NOT NULL,
    size_bytes   BIGINT       NOT NULL,
    poster_type  VARCHAR(20),
    tone_top     VARCHAR(7),
    tone_centre  VARCHAR(7),
    tone_bottom  VARCHAR(7),
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_wallpaper_video_poster CHECK (poster_type IS NULL OR poster_type IN ('image/jpeg', 'image/png')),
    CONSTRAINT ck_wallpaper_video_tones CHECK (
        (poster_type IS NULL AND tone_top IS NULL AND tone_centre IS NULL AND tone_bottom IS NULL)
        OR (poster_type IS NOT NULL
            AND REGEXP_LIKE(tone_top, '^#[0-9a-f]{6}$')
            AND REGEXP_LIKE(tone_centre, '^#[0-9a-f]{6}$')
            AND REGEXP_LIKE(tone_bottom, '^#[0-9a-f]{6}$')))
);
CREATE INDEX idx_wallpaper_video_created ON wallpaper_video (created_at DESC, id DESC);

-- A chapter's own wallpaper may now be an uploaded video too: 'video:' and the video's id.
ALTER TABLE world DROP CONSTRAINT ck_world_wallpaper;
ALTER TABLE world ADD CONSTRAINT ck_world_wallpaper CHECK (wallpaper IS NULL OR wallpaper IN (
    'rose-garden', 'blush-peony', 'sakura-spring', 'lavender-field', 'golden-marigold', 'jasmine-night',
    'autumn-maple', 'winter-rose', 'starry-vines', 'lantern-festival', 'ocean-bloom', 'love-letters',
    'sunflower-meadow', 'lotus-pond', 'moonlit-lilies')
    OR REGEXP_LIKE(wallpaper, '^video:[0-7][0-9A-HJKMNP-TV-Z]{25}$'));
