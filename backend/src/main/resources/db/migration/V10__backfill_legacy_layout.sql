-- Our World Phase 4: the viewer draws a chapter's scene layout first, and since then the server keeps the legacy
-- world.layout column in step with it (com.ourstory.admin.ChapterLayouts). Rows saved before that may hold a stale
-- legacy layout; this sets it to the legacy twin of the chapter's scene layout. Layouts with no twin, and chapters
-- with no scene layout, are left alone. A stored layout definition is the compact JSON written by SceneJson, which
-- starts with its preset ({"layout":"film-strip",...}), so the match is anchored at the start.
UPDATE world SET layout = 'POLAROID_TABLE' WHERE layout_id IN (SELECT id FROM scene_layout WHERE definition LIKE '{"layout":"polaroid-scatter"%');
UPDATE world SET layout = 'FILM_STRIP' WHERE layout_id IN (SELECT id FROM scene_layout WHERE definition LIKE '{"layout":"film-strip"%');
UPDATE world SET layout = 'MEMORY_WALL' WHERE layout_id IN (SELECT id FROM scene_layout WHERE definition LIKE '{"layout":"gallery-wall"%');
UPDATE world SET layout = 'ENVELOPE' WHERE layout_id IN (SELECT id FROM scene_layout WHERE definition LIKE '{"layout":"envelopes"%');
UPDATE world SET layout = 'CONSTELLATION' WHERE layout_id IN (SELECT id FROM scene_layout WHERE definition LIKE '{"layout":"constellation"%');
UPDATE world SET layout = 'POSTCARDS' WHERE layout_id IN (SELECT id FROM scene_layout WHERE definition LIKE '{"layout":"postcards"%');
