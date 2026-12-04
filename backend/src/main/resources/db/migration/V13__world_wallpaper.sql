-- Live wallpapers, Phase 2b (docs/wallpapers.md): a chapter may pick one of the app's own wallpapers, which overrides
-- its theme's background (and works without a theme). Nullable: a chapter without one renders exactly as before.
-- Request validation (com.ourstory.admin.SceneDefinitions.WallpaperId) is the authority; this CHECK is the last line
-- of defence and lists the same 15 ids.
ALTER TABLE world ADD COLUMN wallpaper VARCHAR(40);
ALTER TABLE world ADD CONSTRAINT ck_world_wallpaper CHECK (wallpaper IS NULL OR wallpaper IN (
    'rose-garden', 'blush-peony', 'sakura-spring', 'lavender-field', 'golden-marigold', 'jasmine-night',
    'autumn-maple', 'winter-rose', 'starry-vines', 'lantern-festival', 'ocean-bloom', 'love-letters',
    'sunflower-meadow', 'lotus-pond', 'moonlit-lilies'));
