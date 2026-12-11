# Video memories, sound effects, admin fixes

Approved for development 2026-12-10. Deployment is out of scope (the owner handles it separately; both users are in
India). Branch `feat/our-world-scenes`. No commit, push or stash without the owner's say-so.

## Decisions

- Videos are uploaded from the admin's computer. No Google Photos video import.
- The server converts each upload once with ffmpeg to 720p H.264/AAC, fast-start, and makes the poster. Only the
  converted copy is kept. If ffmpeg is not available, accept H.264 MP4 as it is and explain why others are refused.
  ffmpeg 9.1 was installed on the dev machine on 2026-12-10.
- Limits for video memories: 500 MB and 10 minutes (wallpaper limits stay 50 MB and 60 s).
- Remove the "Enter our worlds" link. Keep the `/journey` code behind its flag.
- A video chapter is a `world` with kind VIDEO (migration V17+). It reuses themes, layouts, wallpapers, frames,
  music, publishing and unlock dates. Posters act as thumbnails; a tap opens one shared player.
- "Combining" videos is a reel played in the browser (per clip: filter, trim, caption, transition into the next).
  No merged file is exported.
- Sounds are synthesised with Web Audio (no audio files). Presets: fairy sparkle, wind chime, music box, heartbeat,
  soft kiss, off. Admin picks hover sound, click sound and volume. The existing music mute silences them too.
  Hover sounds only on hover-capable pointers, throttled, and only after the first user gesture.

## Phases

| # | Work | Status |
|---|------|--------|
| 1 | Remove link; fix theme/layout picker overlap and chapter row alignment; browser check | Done 2026-12-10 |
| 2 | Sound effects and admin settings | Done 2026-12-10 (not yet heard by a person) |
| 3 | Video backend: migration, upload, conversion queue, streaming, viewer access | Done 2026-12-10 (785 backend tests) |
| 4 | Public video section: bubbles, chapter page, player | Done 2026-12-10 (not yet seen in a browser) |
| 5 | Admin: video chapters, upload, reorder, look options, config export/import | Done 2026-12-10 (2438 frontend, 786 backend tests; not yet seen in a browser) |
| 6 | Reel effects and transitions with live preview | Done 2026-12-10 (2450 frontend, 789 backend tests) |
| 7 | Code review, security review (upload, ffmpeg, access), browser verification | Done 2026-12-12: reviews and fixes (802 backend, 2453 frontend); browser check passed (upload, ffmpeg, effects, reel, home bubbles, player, sounds on first gesture, clip 404 when unpublished or locked, 390px) |

Stop for the owner after phases 2, 5 and 7.

## Findings to build on

- Link: `frontend/src/features/launcher/Hero.tsx:46`; test `features/worlds/flag.test.tsx`.
- Picker overlap: `.pickerList` / `.pickerGroup` in `features/admin/Admin.module.scss` (~456-499) are height-capped
  grids with no row sizing; likely fix `grid-auto-rows: max-content; align-content: start`.
- Chapter rows: the list in `WorldsPage.tsx` stacks name and count and wraps its Up/Down buttons. The only drag
  handles are photo rows in `MomentsEditor.tsx`. The owner's wording could mean either: put both on one line.
- Sound: mute key and helpers in `services/music.ts`; click hook point `components/ClickEffects/`; settings in
  `settings/SettingKeys.java`, `SettingsValidator.java`, `SettingsService.java`, `features/admin/SettingsPage.tsx`.
- Video: wallpaper pipeline in `backend/.../video/` (`Mp4Inspector`, `ByteRange`, `VideoStorage`,
  `VideoAccessPolicy`), `common/BodyLimitFilter.java`, `posterCapture.ts`. New SPA routes go in `config/SpaRoutes.java`.
- Vocabulary changes need the parity files in `backend/src/test/resources/` and their tests on both sides.

## Working rules

- Sonnet builds and reviews, Haiku searches, Opus only for the security review.
- One agent edits the tree at a time. Never run vitest while mvnw runs.
- Run backend tests in a scratch copy (the owner's :8080 server loads `backend/target/classes`). Never touch
  :5173 or :8080, never `npm ci`, never read `.env`. The repo is public: no secrets, no real unlock answer.
