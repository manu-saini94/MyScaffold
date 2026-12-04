# Live wallpapers, more layouts, text alignment (plan, 2026-11-09)

Status: approved by the owner 2026-11-09 ("go ahead with the plan"; add more layouts).
Decisions taken (owner did not object; the recommended options):
- A wallpaper can be chosen per chapter (overrides the theme's background) and per theme.
- 4 new layouts, making 25.
- The 15 wallpapers below. Three are built first and checked on screenshots before the rest (no owner stop).
- Nothing in the app emails, notifies or contacts anyone. The owner shares the link personally.

## Phase 0: data and environments
- `docs/moving-to-production.md`: where data lives (`OURSTORY_DATA_DIR`: the H2 database and the photo files),
  what config export/import carries (verify against ConfigTransferService), and two ways to set up production
  (copy the data folder once, or set it up on production). Backups.

Phases 0 and 1 status: reviewed, implemented_by gimli, reviewed_by legolas, 2026-11-11.

## Phase 1: 4 new layouts (21 → 25)
- `photo-booth` (vertical strips of 4, gently tilted), `clothesline` (photos pegged on swaying strings),
  `calendar` (month grid by takenAt, photos on their day), `filmstrip-reel` (horizontal reel with sprocket holes,
  scroll-snapped). Each layout follows the existing registry contract:
  - zod params with defaults;
  - a phone fallback;
  - keyboard roving (useRoving) and Enter to open;
  - a reduced-motion version;
  - pause controls for anything that moves by itself.
- Built-in layout JSONs plus the server vocabulary (SceneDefinitions/LayoutKind, legacy twin), with parity tests.
- The chapter editor's layout picker groups the 25 by kind, labels each one, and shows a small preview.

## Phase 2: live wallpapers
Status (2a and 2b): reviewed, implemented_by gimli, reviewed_by legolas, 2026-11-12 (approved with concerns: the theme
reset readability check has no test; the corner-sway browser check is not part of the repo's test suite).
- A theme background gains `type: 'live'`, `value: { light: WallpaperId, dark: WallpaperId }` (a closed list).
- A chapter gains an optional `wallpaper` that overrides its theme's background. It needs a new Flyway migration.
- A wallpaper is drawn by the app itself (no video, no outside files) from three parts:
  - a base wash (light and dark colours, which also count as background tones in the contrast check, TS and Java);
  - a border frame on all four edges (SVG art, extending components/Rose);
  - a falling layer (the existing ParticleField sprite kinds, plus new ones where needed).
- The wallpaper sits behind the gallery:
  - `aria-hidden`, `pointer-events: none`;
  - the centre stays clear, with an optional veil behind text;
  - it pauses in hidden tabs, runs at lower density on phones and with lightEffects(), and is one still frame
    under reduced motion;
  - on phones the side borders shrink to thin vines;
  - each wallpaper is its own lazy chunk.
- The 15: rose-garden, blush-peony, sakura-spring, lavender-field, golden-marigold, jasmine-night, autumn-maple,
  winter-rose, starry-vines, lantern-festival, ocean-bloom, love-letters, sunflower-meadow, lotus-pond,
  moonlit-lilies.
- The admin gets a "Live wallpaper" background type in the theme editor, a "Wallpaper" picker in the chapter
  editor, live previews, and the playground.

## Phase 2c: upload your own MP4 live wallpaper (owner request 2026-11-11)
This reverses the earlier "no video" decision (our-world-plan D8) at the owner's request.
Status: reviewed, implemented_by gimli, reviewed_by legolas + boromir, 2026-11-14 (fixes applied: track and total-sample caps, wiped-track timescale, temp leak, ByteRangeTest; known limits in docs/wallpapers.md).
- Admin-only upload of an MP4 (H.264 video; any audio is ignored and the video always plays muted) into the
  wallpaper library. Uploads are capped by size and duration. The file type is checked by its magic bytes and
  the `ftyp` brand, not by the browser's MIME type.
- Privacy: phone videos carry GPS and device data in `udta`/`meta`/`©xyz` boxes. The server overwrites those boxes
  in place as `free` boxes of the same size, so nothing else in the file moves. No re-encoding and no new
  dependency.
- Each upload gets a poster frame and colour tones. The admin's browser captures the first frame at upload time
  and samples its colours. The poster is a still image used for reduced motion, phones on data saver and the
  contrast check, together with an always-on soft veil behind text so it stays readable over any video.
- A locked chapter never shows or serves the video or its poster. It is the owner's own footage, so it is treated
  like a photo background: the teaser falls back to the palette colour and the media policy refuses it.
- The server checks the file before storing it:
  - a strict, bounded box walk: `ftyp` brand allowlist, one `moov`, at least one `mdat`, no fragmented MP4;
  - H.264 video only. HEVC (iPhone default) is refused with a clear message to export as "Most Compatible";
  - caps on bytes (streamed to a temp file), duration and resolution;
  - creation and modification times cleared;
  - after neutralising, a re-parse that asserts no location or metadata box remains;
  - a server-generated id, never the client's file name.
  - brand `qt  ` (iPhone) accepted; kept sound is `mp4a`/`lpcm`/`sowt`/`twos`; at most 1 picture and 2 sound tracks,
    and at most 2,000,000 samples summed over all tracks (kept and wiped);
  - known limits, accepted: mdat bytes no wiped track points to and H.264 SEI user-data are not scrubbed, QuickTime
    `wave` children are kept, browsers may cache a video up to a year after its chapter locks, and the delete check
    and row delete are not atomic (single admin).
- An audio track is allowed but never played (always muted). The editor warns that the file keeps its sound
  inside, and suggests exporting without sound.
- Served same-origin at /api/media/{id}/video with Range, nosniff and a server-fixed `video/mp4`, under the same
  viewer policy as photos. Played as `muted autoplay loop playsinline` with no MediaSource and no blob: URLs,
  paused in hidden tabs and during transitions. The upload route alone raises the 1 MiB body limit.
- Choosing one: the theme editor's "Live wallpaper" type and the chapter's Wallpaper picker gain a "Your videos"
  group next to the 15 drawn ones. An upload can be renamed, and deleted when no chapter or theme uses it (409
  otherwise, naming who uses it).
- Server: a new table and a migration, a storage folder under OURSTORY_DATA_DIR, export notes (videos are files
  like photos, so the config export does not carry them), and docs.

## Phase 3: text alignment in letters, captions and headings
Status: reviewed, implemented_by gimli, reviewed_by legolas, 2026-11-11. Known limit: the letter sign-off is found
from the text (letters have no sign-off field), so a closing stanza with no end punctuation can still be centred.
- Screenshot the current state, then apply one set of rules:
  - centred titles and signatures with even spacing;
  - letter body left-aligned at about 60–70 characters, centred on the page;
  - captions centred under photos at the photo's width;
  - `text-wrap: balance` on headings and `pretty` on body text;
  - the existing typography floors still hold (typography.test.ts).
- Before and after screenshots.

## Phase 4: review and report
Status: done, 2026-11-14. Report in docs/our-world-reports.md; fixes and known limits in docs/wallpapers.md.
- Legolas reviews each phase; Boromir checks that wallpapers can load nothing from outside.
- A report in docs/our-world-reports.md, and docs (themes.md, layouts.md, a new wallpapers.md).

Verification for every phase:
- tsc, eslint, vitest, and backend tests in a scratchpad copy;
- Playwright at 390 and 1440, light and dark;
- guarded sabotage.
