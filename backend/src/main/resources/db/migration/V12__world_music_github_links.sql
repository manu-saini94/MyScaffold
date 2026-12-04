-- Music fix: chapters saved before the songs were bundled may hold a GitHub link as their music. A
-- github.com/.../blob/... link is a web page (the audio element cannot play it) and a raw.githubusercontent.com link
-- leaves our origin for the public repo, so ContentDtos.NOT_GITHUB now refuses both. This repairs stored rows:
--   * a GitHub link (github.com, githubusercontent.com or a subdomain) whose last path segment names one of the
--     songs in frontend/mp3 becomes that song's bundled path, /assets/music/<slug>.mp3;
--   * any other GitHub link is cleared to NULL: it never played, and NULL lets the chapter's theme song play instead.
-- Other https links and bundled paths are left alone.
--
-- The bundled list is built by Vite (frontend/plugins/bundledSongs.ts) and is not visible here, so the six slugs
-- known on 2026-10-30 are written out below. The last segment is slugged the way the plugin does it, with the file
-- extension folded in ("Ed%20Patrick%20-%20Eyes%20On%20YOu.mp3" -> ed-patrick-eyes-on-you-mp3). URL decoding is
-- approximated: every %XX escape counts as a separator, which is exact for these names (ASCII letters, digits,
-- spaces, '-', '_', '(' and ')'). The byte-identical copy kadhalar_dhinam_bgm (1).mp3 is not bundled, so a link to
-- it gets the song it copies.
UPDATE world
SET music_url = CASE REGEXP_REPLACE(REGEXP_REPLACE(LOWER(REGEXP_REPLACE(
        REGEXP_REPLACE(REGEXP_REPLACE(music_url, '[?#].*$', ''), '^.*/', ''),
        '%[0-9a-fA-F]{2}', '-')), '[^a-z0-9]+', '-'), '^-+|-+$', '')
    WHEN 'ed-patrick-eyes-on-you-mp3' THEN '/assets/music/ed-patrick-eyes-on-you.mp3'
    WHEN 'ed-sheeran-tenerife-sea-mp3' THEN '/assets/music/ed-sheeran-tenerife-sea.mp3'
    WHEN 'kadhalar-dhinam-bgm-mp3' THEN '/assets/music/kadhalar-dhinam-bgm.mp3'
    WHEN 'kadhalar-dhinam-bgm-1-mp3' THEN '/assets/music/kadhalar-dhinam-bgm.mp3'
    WHEN 'kadhalar-dhinam-theme-mp3' THEN '/assets/music/kadhalar-dhinam-theme.mp3'
    WHEN 'lord-huron-the-night-we-met-mp3' THEN '/assets/music/lord-huron-the-night-we-met.mp3'
    WHEN 'tori-harper-after-dark-mp3' THEN '/assets/music/tori-harper-after-dark.mp3'
    ELSE NULL
END
WHERE REGEXP_LIKE(music_url, '^https://([a-z0-9-]+\.)*(github\.com|githubusercontent\.com)\.?([:/?#]|$)', 'i');
