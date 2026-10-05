-- Round 2 Phase B: the single theme setting becomes the site palette (docs/round2-plan.md, Foundation).
-- default_theme held 'rose' (light) or 'cinema' (dark). Light/dark is now a viewer/OS layer that the server never
-- stores, so nothing of 'cinema' carries over, and the owner chose 'royal' as the new default (2026-10-05): every
-- installation starts on 'royal' whatever default_theme held. The admin can pick 'love' or 'rose' afterwards.
INSERT INTO settings ("key", "value", updated_at) VALUES ('default_palette', 'royal', CURRENT_TIMESTAMP);
DELETE FROM settings WHERE "key" = 'default_theme';
