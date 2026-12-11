-- Two follow-ups to the layered wallpaper (docs/ux-round3-plan.md, Phase 4). A chapter's frame may now also say 'none',
-- which takes the theme's frame off (NULL still means "use the theme's"), and a chapter may override whether particles
-- fall over a video wallpaper (NULL: the theme's setting).
ALTER TABLE world DROP CONSTRAINT ck_world_frame;
ALTER TABLE world ADD CONSTRAINT ck_world_frame CHECK (frame IS NULL OR frame IN (
    'none', 'rose-garden', 'blush-peony', 'sakura-spring', 'lavender-field', 'golden-marigold', 'jasmine-night',
    'autumn-maple', 'winter-rose', 'starry-vines', 'lantern-festival', 'ocean-bloom', 'love-letters',
    'sunflower-meadow', 'lotus-pond', 'moonlit-lilies'));
ALTER TABLE world ADD COLUMN video_particles BOOLEAN;
