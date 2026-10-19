# Round 2 plan (13 changes, phases A-H)

Source: `manu-anvi-update-prompt.md`. Status: **Phase A answered 2026-10-05; Phase B in progress.**

## Owner correction (2026-10-15) — overrides the palette parts of the prompt and of the decisions below
- The site has exactly TWO themes: light and dark, switched by ONE toggle button. There is no palette picker and no
  palette choice for the viewer or the admin. One site colour scheme only (the royal look: ivory/navy/teal/red light,
  midnight-navy dark). `love` and `rose` are removed. The hidden Konami "midnight" egg may stay (it is not a toggle).
- World themes (peacock, cosmos, ...) are WALLPAPERS: assigned per world by the admin, they change only that world's
  background and ambience (background tokens, decoration, particles, click effects), each with a light and a dark
  variant that follows the toggle. They never change text, surfaces, buttons or accent colours, and never appear as
  viewer buttons.
- Each world's wallpaper ships WITH its ambient particles (built in Phase F together with the wallpaper, not
  deferred to G): home = hearts; Peacock = hearts + feathers; Abstract = paint flecks; Ocean = bubbles;
  Botanical = leaves/blossoms; Philosophy (The Question, envelope) = rose petals; Cosmos = stars; Monsoon =
  raindrops; Diwali = diya sparks; Legends = gold motes. Admin can override per world (e.g. petals or hearts).
  Every particle set has a light AND a dark look (test-enforced like tokens).

## Owner decisions (2026-10-05)
- ~~`royal` is the default palette; `love` and `rose` stay selectable.~~ Superseded 2026-10-15: royal is the only palette.
- Access: Google sign-in allowlist of exactly two emails (`ADMIN_EMAIL`, `VIEWER_EMAIL`, both from `.env` only;
  never write either address into the repo, which is public). The unlock question stays ON as a second step.
- Music: the pasted links were `github.com/.../blob/...` pages (cause confirmed). Songs stay in `frontend/mp3/`
  permanently; Phase D imports copies into the app's music storage. Do not delete them.
- Polaroid captions were empty (cause confirmed); the owner adds captions later.
- The app title setting stays as it is. Only the browser TAB title changes: `❤️🌹 Manu ❤ Anvi` (+ ` · {World}`).
- Bubble progress: liquid fill rising inside the bubble (+ small "3/12" badge on hover/tap).
- The bloom transition replaces the bubble-to-world shared-element expand.
- Default world themes: Where It All Began = Peacock, Our Firsts = Abstract Art, Adventures Together = Ocean,
  Little Everyday Moments = Botanical, The Question = Philosophy (rose petals), Our Forever = Cosmos (edge roses off).
- Midnight easter egg: not answered; kept as a hidden palette by default.
Every phase ends with tests, Playwright screenshots (1440 + 390, light + dark, at least two world themes) and a
"what to click" list, then stops for review.

## A. Diagnosis

### Root causes

| Item | Cause (evidence) |
|---|---|
| 3 light/dark | There is no mode layer. `data-theme` holds `rose` or `cinema`, so "dark" is really a second theme, and nothing reads `prefers-color-scheme`. On top of that, about 280 hard-coded colours (hex/rgba) sit in component SCSS: Envelope 38, PolaroidTable 35, Letters 35, Postcards 31, Story 30, Constellation 26, World 25, MemoryWall 24, FilmStrip 21, plus a few in WorldOrb, EasterEggs and Lightbox. Only some files add `:global([data-theme='cinema'])` overrides, so most world surfaces keep their light colours in "dark". |
| 7 postcards crop | `ProgressiveImage.module.scss:33` sets `object-fit: cover` for every image, and `Postcards.module.scss:52-63` puts the photo in a box of fixed aspect (3/4.3 portrait card, 3/2 landscape). Any photo with a different aspect is cropped. The same default affects every layout that sizes the frame by a fixed ratio (audit list in Phase E). |
| 9 polaroid "empty back" | Rendering works: with captions the back shows them (`screenshots/phase5/polaroid-table/03-back-*.png`). Photos imported from Google have no caption, note, place or date until the admin types them, so the back shows only the "Just us." fallback (`Polaroid.tsx:111-116`), which reads as empty. The postcard turnover (`Postcard.tsx`) has the same data dependency (fallback copy only). The flip is removed in Phase E either way. |
| 10 access | The "Who's here?" choice is UI only (`sessionStorage['our-story-profile']`). The real gate is the unlock question: a correct answer sets the HMAC-signed HttpOnly `os_viewer` cookie (7 days), checked server-side on every `/api/experience`, `/api/worlds/**`, `/api/media/**`; admin is Google login limited to `ADMIN_EMAIL`. A stranger with the link can enter by guessing the answer (rate-limited: 5 failures/10 min/IP, 30/h global). Nothing ties access to a person. |
| 11 music | Tested 2026-10-05: `raw.githubusercontent.com/.../kadhalar_dhinam_theme.mp3` returns 200 `audio/mpeg` with the full file, so raw links are servable and the CSP (`media-src 'self' https:`) allows them; files are not LFS pointers. A `github.com/.../blob/...` link returns 200 `text/html` (a web page), which an audio element cannot play. Most likely cause: a blob link was pasted (owner to confirm the exact link). Before f9babb6 music also played only in story mode, never inside a world. Finding: **the repo is public**, so the committed songs are publicly downloadable. |
| 13 ring | The ring is "how far you got in this world": `localStorage['our-story-progress'][slug]`, 0.05 after the intro, then (photo i viewed in the lightbox) (i+1)/n x 0.95, 1.0 when the layout finishes. It never decreases. |

### Codebase map (files each item touches)

| # | Frontend | Backend / data |
|---|---|---|
| Foundation | `styles/_themes.scss`, `_tokens.scss`, `_typography.scss`, `global.scss`; new `themes/registry.ts`, `themes/ThemeScope.tsx`, `themes/*.ts`; `features/theme/*` (slice, toggle, default), `components/ThemeToggle`, `public/assets/theme-init.v1.js` (-> v2), every `*.module.scss` with colours | settings: `default_palette` (replaces `default_theme`) via new migration; `/api/experience` field |
| 1 | new `components/EdgeRoses/**` (replaces `components/Rose/RoseDecor`), `public/assets/roses/` | `world.show_edge_roses` |
| 2 | `themes/worlds/*`, `features/world/WorldFrame.tsx` (ThemeScope), `features/admin/WorldEditor.tsx` (+ live preview), `types/api.ts` | migration: `world.world_theme`; ContentDtos, AdminWorld DTOs, ExperienceService, WorldService; contract 3.1/3.2/4.4 |
| 3 | `components/Particles/**` (types per theme), `features/theme/useParticleKind.ts` | `world.particle_type` (nullable override) |
| 4 | new `components/Calligraphy/**`, `features/launcher/Hero.tsx`, `IntroCard`, `Outro`, letters, unlock screen, captions; `/dev/fonts` (dev-only route); Fontsource packages | settings: default `appTitle` "Manu ❤ Anvi" (data change, owner to confirm) |
| 5 | `components/ThemeToggle/ThemeToggle.tsx` (replace circular reveal), new `themes/bloomTransition.ts`, router-level transitions, `features/world/WorldFrame.tsx` + `features/launcher/WorldOrb.tsx` (shared-element expand replaced) | none |
| 6 | `features/world/OpenWorld.tsx`, `IntroCard.tsx` -> `WorldHeader.tsx`; Envelope keeps its flow | none |
| 7 | `components/ProgressiveImage` (`fit` prop default `contain` where frames are aspect-sized), `worlds/Postcards/**`, audit all six layouts + story + lightbox | none (width/height already in payload) |
| 8 | all `worlds/*`, `components/Lightbox` (calligraphy caption), new focus-mode helpers | none |
| 9 | `worlds/PolaroidTable/**` (flip removed, pagination, strip caption), `worlds/Postcards/Postcard.tsx` (turnover check) | none |
| 10 | `features/session/**`, `features/profiles/**` -> Welcome, `features/unlock/**` (optional 2nd step), `services/authApi.ts`, router, blocked page; `public/robots.txt` | `SecurityConfig`, OAuth success handler for viewers, `ViewerCookieCodec` (subject = email, 30 days), allowlist props `ADMIN_EMAIL` + `VIEWER_EMAIL`, rate limit on `/oauth2/**` + unlock, `X-Robots-Tag`, settings `unlock_after_login` |
| 11 | new `features/music/**` (floating player, crossfade, errors), `services/music.ts`, admin music library + per-world/browse assignment; remove https/`/assets/music` music paths after migration | new `music` table + `data/music/` storage, `GET /api/music/{id}` (206 Range, ETag, cache, auth), admin upload/list/delete, `world.music_id`, settings `browse_music_id`; one-time import of `frontend/mp3/*.mp3` |
| 12 | `components/ClickEffects/**` (zones + registry maps), `data-click-zone` attributes across screens | none |
| 13 | `index.html` + `themes`-aware title hook, `public/favicon*.svg`, `features/launcher/{WorldOrb,OrbField,scatter}.ts*`, `services/progress.ts` | none |

### New database columns (one new Flyway migration per phase that needs it; old migrations untouched)
`world.world_theme VARCHAR(32) NOT NULL DEFAULT 'peacock'` (CHECK list), `world.show_edge_roses BOOLEAN NOT NULL DEFAULT TRUE`,
`world.particle_type VARCHAR(32) NULL`, `world.music_id` FK -> `music(id)` ON DELETE SET NULL; `music` table
(id ULID, filename, mime, bytes, duration_ms, sha256, created_at); settings keys `default_palette`, `browse_music_id`,
`unlock_after_login`. `music_url` is kept until the import is done, then dropped in a later migration.

## Phases

| Phase | Scope | Parallel work |
|---|---|---|
| B Foundation | three layers on `<html>` (`data-palette`, `data-world-theme`, `data-mode`), OS default + toggle for mode, registry + `ThemeScope`, colour audit (all ~280 to tokens), `royal` palette light/dark, `love`/`rose` ported, token-completeness test, settings migration, pre-paint script v2 | 1 builder for the theme core first; then 3 builders for the SCSS colour audit split by folder; Legolas review |
| C Typography & transitions | `<Calligraphy>` (title/quote/signature), title stroke draw-on, 3 font pairings on `/dev/fonts` (dev only), Fontsource subsets, bloom transition (mask grid + `@property`, 700-900 ms, crossfade fallback) for palette, mode, routes, world enter/leave | 2 builders (type, transitions) |
| D Access & music | Google allowlist login for both, own 30-day cookie, auto-greeting Welcome (picker removed), optional unlock step, blocked page, rate limits, `X-Robots-Tag` + `robots.txt`; music storage + Range streaming + floating player + import of `frontend/mp3` | 2 builders (auth, music); Boromir audit is mandatory |
| E Worlds UX | direct entry (header with calligraphy; Envelope keeps Continue), contain-fit + matte for Postcards and every layout, gallery-as-hero sizing (70-85 vh desktop, near full width mobile), focus mode, Polaroid pagination (3/1 per page, prev/next, dots, keys, swipe, shuffle) | 3 builders by layout group |
| F Theme worlds | Peacock, Cosmos, Philosophy, Abstract, Legends, Monsoon, Diwali, Botanical, Ocean: tokens (light/dark), fonts, decoration, particles, click maps; admin theme picker + live preview; default assignment | 3 builders, 3 themes each, after Peacock sets the pattern |
| G Effects & ambience | EdgeRoses (4 edges, safe zone, grow-in, sway, rim light in dark, per-world toggle, SVG fallback until WebP arrive), per-page particles, zone click effects, bubble drift + sizing + packing, ring replacement, tab title + heart-rose favicon (light/dark) | 3 builders |
| H Polish | reduced-motion, accessibility, bundle + asset audit, screenshots of every theme in both modes | Legolas + Pippin |

## Risks
- HIGH: the colour audit touches almost every stylesheet; regressions are likely without the token test and the
  screenshot matrix. Mitigation: the registry test plus a Playwright matrix per phase.
- HIGH: replacing the viewer gate is security-critical and signs out the current `os_viewer` cookie holders.
  Anvi needs a Google account added as a test user. Boromir audits before merge.
- MEDIUM: mask-based View Transitions are GPU-heavy on mid-range Android; keep the grid coarse, cap at 900 ms,
  crossfade fallback. Firefox/Safari support varies, so the fallback must be first-class.
- MEDIUM: 9 themes x 2 modes x particles x click maps grows the bundle; every theme's decoration and effects are a lazy
  chunk loaded only when that world opens.
- MEDIUM: script and Devanagari fonts are heavy; subset, `unicode-range`, load Devanagari only when such text exists.
- LEGAL: the public repo hosts commercial MP3s. After the music import they should leave the repo; removing them
  from history needs a force push (owner's decision).
- ASSETS: photorealistic roses need owner-supplied WebP cutouts; the SVG fallback ships first.

## Rose cutouts wanted (item 1)
8 transparent WebP files, 72 dpi, longest side 900-1200 px, at most 50 KB each (400 KB total), deep red roses,
light from the top left, stems running off one image edge so they can grow from the screen edge:
2 full blooms (one upright, one leaning 30-45 degrees), 2 half-open (left- and right-leaning), 2 buds on long
stems, 1 leafy stem sprig without a flower, 1 small cluster of 3 roses. Named `rose-bloom-1.webp`, ..., in
`frontend/public/assets/roses/`.
