-- Layered wallpaper (docs/ux-round3-plan.md, Phase 4): a chapter may pick a 4-edge frame, one of the app's own drawn
-- borders (the wallpapers' ids), which overrides its theme's frame. Nullable: a chapter without one renders exactly as
-- before. A theme's frame lives in its definition JSON. Request validation (SceneDefinitions.WallpaperId) is the
-- authority; this CHECK is the last line of defence and lists the same 15 ids.
ALTER TABLE world ADD COLUMN frame VARCHAR(40);
ALTER TABLE world ADD CONSTRAINT ck_world_frame CHECK (frame IS NULL OR frame IN (
    'rose-garden', 'blush-peony', 'sakura-spring', 'lavender-field', 'golden-marigold', 'jasmine-night',
    'autumn-maple', 'winter-rose', 'starry-vines', 'lantern-festival', 'ocean-bloom', 'love-letters',
    'sunflower-meadow', 'lotus-pond', 'moonlit-lilies'));
