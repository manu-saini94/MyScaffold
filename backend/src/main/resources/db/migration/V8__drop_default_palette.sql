-- Round 2 Phase B correction (owner, 2026-10-15; docs/round2-plan.md "Owner correction"): the site has one colour
-- scheme with a light and a dark mode, so there is no palette to choose and no default palette to store. V7 stays as
-- history; this removes the row it inserted.
DELETE FROM settings WHERE "key" = 'default_palette';
