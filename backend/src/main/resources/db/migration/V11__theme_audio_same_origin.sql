-- Our World Phase 6: a theme's audio may only be a song bundled with the app (/assets/music/<name>.<ext>), never an
-- external URL, because no viewer request may reach a third party (com.ourstory.admin.SceneDefinitions.Audio). Custom
-- themes saved before this rule could hold an https song: their audio block is dropped (the theme plays nothing; a
-- chapter's own music is untouched). Built-ins carry no audio and are re-seeded from the classpath on startup.
--
-- definition is compact JSON written by Jackson in record order (palette, background, ambient, overlays, typography,
-- cursor, audio, ...), so audio always follows a comma, starts with "src" and holds no nested object; a src can never
-- contain a quote (the old rule refused them).
UPDATE scene_theme
SET definition = REGEXP_REPLACE(definition, ',"audio":\{"src":"(?!/assets/music/)[^"]*"[^{}]*\}', '')
WHERE built_in = FALSE AND definition LIKE '%"audio":{"src":"%';
