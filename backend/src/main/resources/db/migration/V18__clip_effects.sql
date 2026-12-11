-- Reel effects (docs/video-memories-plan.md, Phase 6): applied by the browser, the video file is untouched.
ALTER TABLE clip ADD COLUMN filter VARCHAR(8) DEFAULT 'NONE' NOT NULL;
ALTER TABLE clip ADD COLUMN transition VARCHAR(8) DEFAULT 'CUT' NOT NULL;
ALTER TABLE clip ADD COLUMN trim_start_ms INT DEFAULT 0 NOT NULL;
ALTER TABLE clip ADD COLUMN trim_end_ms INT;
ALTER TABLE clip ADD CONSTRAINT ck_clip_filter
    CHECK (filter IN ('NONE', 'WARM', 'COOL', 'MONO', 'SEPIA', 'VIVID', 'DREAM'));
ALTER TABLE clip ADD CONSTRAINT ck_clip_transition CHECK (transition IN ('CUT', 'FADE', 'SLIDE', 'ZOOM', 'WIPE'));
ALTER TABLE clip ADD CONSTRAINT ck_clip_trim
    CHECK (trim_start_ms >= 0 AND (trim_end_ms IS NULL OR trim_end_ms > trim_start_ms));
