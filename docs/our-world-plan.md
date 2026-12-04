# Our World: theme engine, layouts, transitions, admin and Google sign-in (plan, 2026-10-20)

Status: **approved 2026-10-20**. All the recommended answers to D1–D8 were accepted (D7 as recorded in §8).
Progress: Phases 1–3 and 3b done and reviewed (Phase 3b approved by legolas 2026-10-25). From 2026-10-25 the owner
asked for the remaining phases to run without approval stops; per-phase reports are in `docs/our-world-reports.md`.
Phase 5 (stage and transitions): status reviewed, implemented_by gimli, reviewed_by legolas, 2026-10-29.
Phase 6 (admin UI): status reviewed, implemented_by gimli, reviewed_by legolas and boromir, 2026-10-30.
Phase 4 (layouts) reviewed by legolas and boromir, 2026-10-28.
Phase 7 (Phase 3 transitions, performance, docs): status reviewed, implemented_by gimli, reviewed_by legolas,
2026-10-31. Music fix (bundled songs from frontend/mp3, V12): reviewed_by legolas, 2026-10-31. All phases are
built and reviewed. Nothing gets committed: every change stays uncommitted in the working tree.

## 1. What exists today (explore report)

### Routing (`frontend/src/app/router.tsx`)
- `/unlock`: the question screen.
- `/who`: the "Who's here?" profile screen.
- `/`: the home, with the chapter orbs.
- `/world/:slug`: one chapter, as a lazy chunk.
- `/story`: "Play our story".
- `/journey` and the dev-only `/worlds-playground`: behind `VITE_FEATURE_WORLDS`.
- `/admin/*`: a lazy chunk, outside `SessionGate`.
- `SessionGate` redirects between `/unlock`, `/who` and the app.
- On the server, `SpaRoutes` serves `index.html` for client routes.

### Theming
There is no "Love Touch" or "Rose Touch" any more:
- The old `rose`/`cinema` themes became one site theme with a single light/dark toggle (fd4f288, after the
  2026-10-15 correction). Code: `themes/siteTokens.ts`, `themes/layers.ts`, `themes/ThemeScope.tsx`.
- Per-chapter looks are wallpaper tokens (`bg`, `bg-2`, `bg-wash`, `leaf-line`, `decor-opacity`) applied by
  `ThemeScope`, which only scopes to its container.
- The site toggle also covers the "midnight" Konami override.

### Auth today: two separate gates
- **Viewer.** Optional "Who's here?" profiles first. This is UI only: `sessionStorage`, a viewer profile plus a
  "decoy" profile named after you.
  - Then ONE shared question from `OURSTORY_UNLOCK_QUESTION`. The answers are hashed with PBKDF2 into the
    settings table.
  - The question is currently "If I am Raja, you are what?". It is public by design, since `/api/auth/question`
    serves it.
  - A correct answer sets an HMAC-signed HttpOnly `os_viewer` cookie for 7 days. The unlock is rate-limited.
  - Nothing ties a viewer to a Google account: anyone with the link who guesses the answer gets in.
- **Admin.** Spring `oauth2Login` with registration `google` (`openid email profile`) and a server session
  (`JSESSIONID`: HttpOnly, Secure outside dev, SameSite=Lax, 30 min).
  - `AdminGuard`: the verified email must equal `ADMIN_EMAIL`. It fails closed.
  - A second registration, `google-picker` (scope `photospicker.mediaitems.readonly`, offline), is used only for
    the Photos import. It is already separate from login.

### RTK Query
- One `api` slice: `services/api.ts`, with CSRF cookie-to-header.
- Endpoints are injected by `authApi.ts`, `experienceApi.ts`, `adminApi.ts` and `features/admin/sessionApi.ts`.
- Tag types are used for admin edits.

### Spring
- **`auth`:** viewer unlock, admin login, settings, sign-out-everyone.
- **`content`:** worlds (= chapters), moments (= a photo in a chapter, with caption, note, date and place) and
  letters, with full admin CRUD, reorder and a moments editor.
- **`experience`:** `GET /api/experience` and `GET /api/worlds/{slug}`.
- **`google` / `media`:** Picker sessions, import jobs, the disk media cache, and `GET /api/media/{id}/{size}`.
- **`settings`:** the settings table.
- **`config`:** the security chain (deny-by-default, CSP `script-src 'self'`, `img-src 'self' data:`).

### Persistence
- H2 file DB plus Flyway (V1–V8) and JdbcClient.
- The media files live on disk under `OURSTORY_DATA_DIR`.
- The `world` table has a `layout` CHECK of six values: `POLAROID_TABLE`, `FILM_STRIP`, `POSTCARDS`,
  `MEMORY_WALL`, `ENVELOPE`, `CONSTELLATION`.

### Animation and libraries
- Animation: `motion` 13 (LazyMotion, `m.*`), the Web Animations API, View Transitions, `canvas-confetti`.
- UI libraries: `@dnd-kit` (admin reorder), `yet-another-react-lightbox`, `react-markdown` (safe mode).
- Not installed: GSAP, zod, flubber, three.

### Already built that this plan reuses
- Six chapter layouts (`frontend/src/worlds/*`).
- Phase 1 of the journey (`features/worlds/**`):
  - the transition registry with the contract;
  - crossfade, color-morph, portal and typewriter;
  - the starfield, petals, fireflies and merged-sky ambient layers;
  - `WorldStage`, the card row, and the playground.
- The admin pages: chapters, the moments/captions editor, letters, import, library, settings.

## 2. Privacy audit
**Your fiancée's address does not appear anywhere.** Checked:
- every tracked file (`git grep -i`);
- all of git history (`git log --all -S` and `-G`);
- the ignored files: `.env`, `.env.example`, `frontend/.env*`, every `*.yml` and `*.properties`;
- `data/`, `graphify-out/`, `.clawness/`, `.enola/`, `docs/fellowship/`, and the untracked prompt file.

There is no viewer-email setting yet, so the allowlist work introduces the only place one will live: an env var.

Other personal addresses in this PUBLIC repo:
- `docs/google-photos-picker-notes.md:170` contained a personal address (redacted; replaced in Phase 1).
- History: commits `0275345` and `580931a` once had a personal `ADMIN_EMAIL` value (redacted) in
  `.env.example`. Only a history rewrite removes it; that is the owner's call.
  That line was later replaced with `you@example.com`.
- The allowlist default the prompt suggests would add a third (yours). See decision D1.

**The surprise is safe:**
- The repo has no mail or notification code and no mail dependency.
- Google access is the read-only Picker scope, which cannot share albums.
- The plan adds none of these.

## 3. Technique research: the lightest technique per effect
No GSAP is needed:
- `motion` 13 already covers layout/FLIP, scroll-linked values and spring timelines.
- Everything else is WAAPI, CSS (`clip-path`, 3D transforms, `@property` animated colours) or Canvas 2D.

GSAP is free now, Flip and ScrollTrigger included, but it would add about 25–45 KB gzipped for things we can
already do. I chose from established practice and the code already proven in Phase 1; I did not run web searches
this round.

| Effect | Technique |
|---|---|
| Portal / iris reveal (Codrops-style) | `clip-path: circle(r at x y)` animated with WAAPI, plus a box-shadow ring layer (done) |
| Color-morph | `@property`-registered colour variables on the scope, animated by WAAPI (done) |
| Match-cut / shared element | Manual FLIP: measure both rects, invert with `transform`, play with WAAPI. Works across two mounted scenes, where `layoutId` does not |
| Letter reveal | CSS 3D `rotateX` flaps, `perspective`, `backface-visibility`; then a scale-up into the scene |
| Zoom through image | Scale the clicked image towards the viewport centre plus a `clip-path` inset to full bleed, then a crossfade |
| Shutter / split screen | Two copies with `clip-path: inset()` halves sliding apart with `translate` |
| Liquid wipe | `clip-path: polygon()` with about 40 points along a sine edge, animated through a CSS variable. Chosen over an SVG `feDisplacementMap`, which is too slow on Android |
| Bloom / light leak | A pre-blurred radial-gradient layer with `mix-blend-mode: screen`, animating only opacity and transform (never a live `filter: blur` on the scene) |
| Film burn | An expanding radial-gradient mask driven by an `@property` length, plus a warm overlay flash |
| Particle dissolve (Phase 3) | Canvas 2D: sample the outgoing scene's hero image into about 2–3k particles, scatter them, fade them out. WebGL only if a phone drops below about 50 fps |
| Cinematic camera / parallax (Phase 3) | `motion`'s `useScroll` and `useTransform` on `transform` only. No ScrollTrigger |
| SVG morph heart ↔ star ↔ moon (Phase 3) | Hand-authored paths with the SAME cubic-segment count, interpolated by `motion` on `d`. No flubber |
| 3D page turn (Phase 3) | Two-faced page, `rotateY` about the spine, a moving shading gradient; no curl mesh |
| Magnetic cursor (Phase 3) | `pointermove` plus rAF lerp on `transform`, only under `(hover:hover) and (pointer:fine)` |
| Grain | A small static noise tile (`/assets/fx/grain.v1.png`) with a stepped `transform` jitter; no live SVG turbulence |
| Vignette, scanlines | `radial-gradient` / `repeating-linear-gradient` layers |
| Bokeh | Canvas sprites (pre-rendered blurred discs) |

Ambient layers stay "data, not code". One shared `ParticleField` canvas engine handles sprite kinds:
- the kinds are star, petal, blossom, firefly, bokeh, snow, rain, dust, lantern, ember and heart;
- each theme supplies the density, speed, colour and wind for its kind.

Seven layers are bespoke because no particle kind can draw them: aurora ribbons, clouds, nebula, waves, floating
isles with mist, the rune ring, and rain on glass. Rain on glass is faked with blurred droplets and streaks; real
refraction is too expensive.

Every layer:
- pauses on `visibilitychange`;
- lowers its density under `(max-width: 640px)` or when `navigator.hardwareConcurrency <= 4`;
- draws one static frame under reduced motion.

## 4. Design

### Concept
- "Our World" is the whole experience. Its chapters are the EXISTING `world` rows (the six seeded chapters plus
  any you add). They keep the `world` table name and API so nothing is renamed; the UI calls them "Chapters".
- The Phase 1 `Manu's World` / `Anvi's World` / `Our World` scenes are removed from `worlds.config.ts`. `/journey`
  becomes the Our World stage, driven by the chapters from the API instead of the frontend config.
- The `/who` profile step is removed from the flow. The route redirects home, and its code stays unused until you
  say delete it.

### Auth (Part A)
One combined `/login` screen: a "Sign in with Google" button in the app's style, then, if enabled, the shared
question on the same screen. The flow:

1. **Sign-in.** `/oauth2/authorization/google` runs the existing `google` registration (`openid email profile`).
   The `google-picker` registration is untouched.
2. **Check.** An `AllowlistGuard` (a sibling of `AdminGuard`) gives `ROLE_VIEWER` to any verified email in
   `allowed-emails`, and `ROLE_ADMIN` to any verified email in `admin-emails`. Emails are compared trimmed and
   case-insensitively. Admins are implicitly allowed.
3. **Rejection.** Unverified or unlisted accounts: the session is invalidated and the browser goes to
   `/private` ("This space is private").
4. **Question.** If `require_question_after_login` is on, the gate's pass is recorded in the server session. The
   existing hashing and rate limits are reused; `/api/auth/unlock` now requires a signed-in session.
   - **Today the answer alone opens the door; afterwards it never does.**
5. **Session.** A server-side session (HttpOnly; Secure outside dev; SameSite=Lax).
   - The viewer idle timeout goes up from 30 minutes to 14 days, or another value you pick.
   - In-memory sessions are lost on a restart; she clicks the button again, and Google remembers her.
6. **Old cookie.** The old `os_viewer` HMAC cookie stops granting access. The filter stays in code, disabled, and
   its removal can come later.

**Properties.** They follow the codebase's `ourstory.*` naming:
```yaml
ourstory.auth.allowed-emails: ${ALLOWED_EMAILS:}
ourstory.auth.admin-emails:   ${ADMIN_EMAILS:${ADMIN_EMAIL:}}
```
- The `ADMIN_EMAIL` fallback keeps your current `.env` working.
- Startup fails closed if Google is configured and `ALLOWED_EMAILS` plus `ADMIN_EMAILS` are both blank.

**Route protection.**
- `/api/**` requires `VIEWER` or `ADMIN`; `/api/admin/**` and `/playground` require `ADMIN`.
- `SessionGate` redirects to `/login`.
- The JS bundle is public by nature (the login page needs it), so no private text may live in frontend code. All
  captions and letters come from the API.

**Docs.** `docs/auth.md` covers:
- the Cloud OAuth client;
- the JS origins `http://localhost:5173` and `http://localhost:8080`;
- the redirect URI `http://localhost:8080/login/oauth2/code/google`;
- keeping the consent screen in Testing, with test users;
- refresh tokens in Testing expiring after 7 days (this affects the Picker import);
- prod URLs.

### Theme engine (Part B)
- **`features/scenes/theme/ThemeEngine`.** `applyTheme(scopeEl, theme, mode, {from?, durationMs})`:
  - writes `--scene-*` custom properties ONLY on the `[data-theme-scope]` element;
  - registers the colour properties with `@property` so they interpolate;
  - mounts ambient, overlay, cursor and audio on one shared timeline.
  - The site `ThemeScope`, its tokens and the light/dark toggle stay untouched.
- **Data.** A `Theme` is JSON with the schema from the prompt, with a light and a dark version of its look
  (decision D7), plus the safety rules below. Validated by zod
  (frontend) and Bean Validation records (backend).
- **The 20 built-ins.** `backend/src/main/resources/scenes/themes/*.json`, the single source of truth:
  - upserted into the DB on every startup as `built_in = true` (read-only through the API);
  - "reset to original" re-copies from the classpath (decision D4).
- **Safety: theme values become CSS, so they are structured, never free CSS text.**
  - Colours: hex or `rgb()` only.
  - Gradients: `{kind, angle, stops[]}`, built into CSS by our code.
  - Background images or videos: a media id from your own library, served by `/api/media` (CSP `'self'`).
  - Fonts: an enum of self-hosted fonts.
  - Audio: the existing `musicUrl` rule (https, or a bundled `/assets/music/*`).
  - `params`: a bounded map of numbers, booleans and short strings.

**The owner's 20-theme table (source of truth for `resources/scenes/themes/*.json`):**

| # | id | Palette / background | Ambient | Overlay FX | Default transition |
|---|----|----------------------|---------|------------|--------------------|
| 1 | twilight-blend (default) | navy fading into rose-gold | stars and petals mixed | soft vignette | color-morph |
| 2 | starlit-portal | deep cosmic blue, cyan glow | starfield plus glowing rune ring | bloom | portal |
| 3 | floating-isles | twilight teal, golden halo | drifting islands (parallax), mist | light rays | cinematic camera |
| 4 | firefly-forest | dark emerald/teal | fireflies with glow pulse | vignette, fog | particle dissolve |
| 5 | cotton-candy-sky | pastel pink and baby blue watercolour | slow drifting clouds | paper texture | color-morph |
| 6 | golden-hour | amber, honey, warm brown | floating bokeh orbs | light leak | match-cut |
| 7 | love-letter | parchment, ink, deep red | falling rose petals | paper grain | letter reveal |
| 8 | rose-petal-drift | blush pink, gold | petals with wind gusts | soft glow | liquid wipe |
| 9 | aurora-night | midnight, aurora greens and violets | animated aurora ribbons | grain | crossfade |
| 10 | moonlit-lake | silver, indigo | moon reflection shimmer, ripples | vignette | zoom-through |
| 11 | sakura-breeze | cream, sakura pink | cherry blossoms | light bloom | liquid wipe |
| 12 | monsoon-window | slate grey-blue | raindrops on glass (refraction) | blur, condensation | crossfade |
| 13 | festival-of-lights | deep maroon, marigold, gold | floating diyas/lanterns rising | warm bokeh | bloom |
| 14 | vintage-film | sepia, faded cream | dust specks, flicker | heavy grain, scratches | film burn |
| 15 | ocean-sunset | coral, peach, deep sea blue | gentle wave parallax | lens flare | parallax |
| 16 | winter-snowfall | icy blue, white | snowfall with depth layers | frost vignette | crossfade |
| 17 | nebula-dream | purple/magenta nebula | slow nebula clouds, twinkle | bloom | portal |
| 18 | candlelight | near-black, warm orange | candle flicker glow points | vignette | bloom |
| 19 | paper-hearts | kraft, red, pink | origami hearts floating | paper texture | 3D page turn |
| 20 | minimal-blush | clean ivory and blush | none or very subtle | none | crossfade |

`minimal-blush` doubles as the low-power/accessibility fallback.

**Script font (owner, 2026-10-25).**
- Great Vibes (`@fontsource/great-vibes`, OFL, self-hosted, approved) is `--font-script`.
- The owner chose "literally everywhere": it is the first font for ALL text, including buttons, inputs, errors,
  labels, numerals and the admin panel. Fraunces and Inter remain as fallbacks, for Devanagari and missing glyphs.
- Minimum size: about 18px, and 20px for running text.
- It is also the `great-vibes` accent-font option, and the accentFont of all 20 built-in themes ("literally
  everywhere").
- **Owner update (2026-10-25):** these changes replace the "literally everywhere" rule above.
  - The admin panel goes back to Inter and Fraunces at its original sizes.
  - The sign-in page and the main site keep Great Vibes for running text.
  - Headings use Alex Brush (`@fontsource/alex-brush`, OFL, approved), a heavier script from the same foundry. It is
    the `alex-brush` accentFont of all 20 built-ins.
  - Inside a themed chapter, all text colours follow the theme's palette for the current light/dark mode, and must
    pass AA contrast.
  - The admin theme, layout and transition pickers on the chapter editor move forward from Phase 6.
- Legibility: `font-size-adjust: ex-height` enlarges the script (its x-height is 0.328em), plus a size floor on
  every declaration under 18px. Script text is never uppercased or letter-spaced.

### Layouts (Part C)
- **`features/scenes/layouts/registry.ts`.** `{ id, component (lazy), paramsSchema, defaults, mobileFallback }`.
- **Built-in layout presets.** JSON next to the themes, seeded the same way.
- **The six existing layouts map onto the list:**
  - `POLAROID_TABLE` → `polaroid-scatter`
  - `FILM_STRIP` → `film-strip`
  - `MEMORY_WALL` → `gallery-wall`
  - `ENVELOPE` → `envelopes`
  - `CONSTELLATION` → `constellation`
  - `POSTCARDS` is not in your 20, so it stays as a 21st built-in (additive).
- **New layouts (15):**
  - `netflix-rows`: reuses the home and Shell row components.
  - `ken-burns`, `masonry`, `timeline`, `scrapbook`, `coverflow`, `split-story`, `card-stack`, `bento`,
    `heart-mosaic`, `parallax-scroll`, `magazine`, `map-journey`, `orbit`, `letterbox`.
  - Map coordinates come from a new `lat`/`lng` on moments (decision D6).
- **Every layout:**
  - lazy images with explicit sizes;
  - keyboard: Tab, arrows, Enter opens the lightbox;
  - a reduced-motion path;
  - a stated mobile fallback, for example `coverflow` → swipe row, `heart-mosaic` → masonry under 8 photos.

### Transition engine (Part D)
- **The contract.** The Phase 1 registry keeps its contract, renamed in place: `fromWorld`/`toWorld` →
  `fromTheme`/`toTheme`, plus `durationMs` and `easing`.
- **`SceneStage`** generalises `WorldStage`:
  - mounts the current and next chapter;
  - preloads and `decode()`s the next chapter's first 5 images (the Phase 1 helper);
  - runs the transition and `ThemeEngine.morph` on the same clock;
  - unmounts the old chapter.
- **Phase 1 is already built:** crossfade, color-morph, portal, typewriter.
- **Phase 2**, one file each: match-cut, letter-reveal, zoom-through, shutter, liquid-wipe, bloom, film-burn.
- **Phase 3**, each its own lazy chunk: particle-dissolve, camera-parallax, svg-morph, page-turn,
  magnetic-cursor.
- Unknown ids or reduced motion → crossfade, as today.

### Persistence and admin backend (Part E)
**Flyway V9:**
- `scene_theme (id slug PK, name, built_in, based_on, definition CLOB json, created_at, updated_at)`.
- `scene_layout (same shape)`.
- New nullable columns on `world`: `theme_id`, `layout_id`, `transition_in`, `transition_ms`,
  `transition_easing`.
  - The old `layout` column stays and is the fallback when `layout_id` is null, so existing chapters render
    unchanged.
- New nullable columns on `moment` (decision D6): `lat`, `lng`.

**New package `com.ourstory.admin`:**
- `/api/admin/themes` and `/api/admin/layouts`: list, get, duplicate, update (custom only), delete (custom only,
  and not while in use), and reset.
- `/api/admin/config/export` and `/api/admin/config/import`: custom themes, custom layouts and the chapter
  settings. Media files are not included. Import has a dry-run plus validation.
- Chapter fields extend the existing `AdminWorldController` DTOs rather than adding a duplicate chapters API.

**Public read.** `GET /api/worlds/{slug}` and `/api/experience` gain the RESOLVED theme and layout for each
chapter, and nothing else.

**Frontend data.** `injectEndpoints` into the existing `api`, with `Theme`, `Layout`, `World` and `Experience`
tags, so admin saves refresh the viewer.

### Admin UI
The existing `AdminApp` gains:
- **Chapters**, the existing Worlds page renamed in its label only. It adds theme, layout and transition pickers,
  duration and easing. Captions stay in the existing moments editor; the letter stays in Letters.
- **Themes:** a grid of live thumbnails (a small `[data-theme-scope]` per card, with ambient paused off-screen),
  "Duplicate" and the editor:
  - native colour inputs;
  - an ambient select plus sliders;
  - overlay toggles plus intensity;
  - the font, cursor, audio URL and default transition;
  - an "Advanced JSON" textarea with zod errors inline.
- **Layouts:** the same pattern for params.
- **Preview:** a split view, with the chapter rendered in the chosen theme, layout and transition, and
  "Play transition".
- **`/playground`** (admin only): any transition between any two theme + layout combinations. It replaces the
  dev-only `/worlds-playground`.

## 5. Files

### ADD
**Backend**
- `auth/AllowlistGuard.java`: one place that decides viewer and admin by email.
- `auth/ViewerLoginHandlers.java`: the success and rejection redirects (`/private`).
- `admin/{SceneThemeController, SceneLayoutController, ConfigTransferController}.java`: admin REST.
- `admin/{SceneTheme, SceneLayout, SceneDefinitions, SceneRepository, SceneService, BuiltInSeeder}.java`: records
  with Bean Validation, JDBC, and the startup upsert.
- `resources/scenes/themes/*.json` (20) and `resources/scenes/layouts/*.json` (21): built-in data.
- `db/migration/V9__scenes.sql`: the new tables and columns.
- Tests:
  - `AllowlistGuardTest`;
  - the rejected/allowed login wiring tests;
  - `SceneDefinitionValidationTest`;
  - `AdminScenesAuthorizationTest`;
  - `BuiltInSeederTest`;
  - `ConfigTransferTest`.

**Frontend**
- `features/login/{LoginScreen, PrivatePage}.tsx` + scss: the combined screen and the rejection page.
- `features/scenes/theme/{schema.ts, ThemeEngine.ts, cssFromTheme.ts, overlays/*, cursor/*, audio.ts}`: the
  engine. zod is a dependency (decision D3).
- `features/scenes/ambient/{ParticleField, Aurora, Clouds, Nebula, Waves, Isles, RuneRing, GlassRain}.tsx`: the
  ambient layers. The four Phase 1 layers move into this registry via re-exports.
- `features/scenes/layouts/{registry.ts, schema.ts, <15 new layout folders>}`: the layouts.
- `features/scenes/transitions/{match-cut, letter-reveal, zoom-through, shutter, liquid-wipe, bloom, film-burn,
  particle-dissolve, camera-parallax, svg-morph, page-turn}.ts`: one file per transition.
- `features/scenes/SceneStage.tsx`: the stage.
- `features/admin/{ThemesPage, ThemeEditor, LayoutsPage, LayoutEditor, PreviewPane, JsonEditor}.tsx`: the admin
  UI.
- `features/playground/PlaygroundRoute.tsx`: the admin-only playground.
- `services/scenesApi.ts`: the injected endpoints.
- `public/assets/fx/grain.v1.png`: the grain tile.
- A cross-check test: every backend built-in JSON must pass the zod schema, so the two schemas cannot drift.

**Docs**
- `docs/auth.md`: the Google setup.
- `docs/themes.md`: how to add a theme, an ambient layer, a layout and a transition.

### TOUCH (wiring only)
**Backend**
- `config/SecurityConfig.java`: the viewer role from Google, `/private`, the success and failure handlers.
- `auth/AdminAuthoritiesMapper.java`: delegates to `AllowlistGuard`.
- `config/OurStoryProperties.java` + `application.yml` + `application-dev.yml`: the allowlist properties and the
  session timeout.
- `config/StartupConfigValidator.java`: fails closed on an empty allowlist.
- `config/SpaRoutes.java`: `/login`, `/private`, `/playground`.
- `auth/ViewerAuthController.java`: unlock requires a signed-in session.
- `auth/ViewerAuthenticationFilter.java`: disabled.
- `content/{World, WorldRepository, ContentDtos, AdminWorldController}.java`: the new chapter columns.
- `experience/{ExperienceDtos, WorldViewService}.java`: expose the resolved theme and layout.

**Frontend**
- `app/router.tsx`: `/login`, `/private`, `/playground`; `/who` → `/`.
- `features/session/SessionGate.tsx`: redirect to `/login`.
- `services/authApi.ts`: the status shape.
- `types/api.ts`: the new fields.
- `features/admin/AdminApp.tsx` (nav) and `WorldEditor.tsx`: the pickers.
- `features/worlds/{worlds.config.ts, WorldStage.tsx, transitions/types.ts}`: drop the person worlds, the
  renamed ctx fields, the API-driven chapters.

**Root**
- `.env.example`: `ALLOWED_EMAILS` and `ADMIN_EMAILS` placeholders.
- `README.md` + `backend/README.md`: the env table.

**Docs (privacy)**
- `docs/google-photos-picker-notes.md:170`: replace the personal address with `you@example.com` (decision D1).

## 6. Phases (each stops for approval; nothing is committed)
1. **Auth:** `/login`, `/private`, the allowlist, the session question gate, `docs/auth.md`, tests.
2. **Data:** V9, the `admin` package, built-in seeding, export/import, the zod and Bean Validation schemas, tests.
3. **Theme engine:** overlays, the cursor, audio, `ParticleField` plus the 7 bespoke layers, the 20 themes, in
   batches.
4. **Layouts:** the registry, then the 15 new layouts in three batches of five.
5. **Stage and transitions:** `SceneStage`, the Phase 1 transitions rewired, the 7 Phase 2 transitions.
6. **Admin UI:** Chapters pickers, the Themes and Layouts editors, Preview, `/playground`.
   - (Logged 2026-10-25, Phase 3b review.) The theme editor must show a contrast check for CUSTOM themes, and the
     server should run it too. The engine already derives readable text, muted text, link accent, heading stops and
     button text (features/scenes/theme/readableText.ts). But a custom palette whose own colours fail is silently
     nudged or replaced by black/white, and the admin should see that before saving.
7. **Phase 3 transitions** (lazy chunks), the performance pass on a mid-range Android, and the docs.

**Verification per phase:**
- tsc, eslint, vitest, `mvnw test`.
- Playwright screenshots (390 + 1440, light + dark) against a mocked API.

What I cannot verify myself:
- A real Google sign-in. I cannot log in to Google: you test the allowed and rejected accounts.
- A real phone at 60 fps.
- Safari and Firefox.

## 7. Risks
- **Testing-mode consent screen.** Only listed test users can sign in. With only your address there, she is
  rejected by Google itself.
  - She must be added as a test user in Cloud Console at deploy time.
  - I believe Google does not email test users when they are added, but I have not verified that.
- **Scope.** 20 themes × 21 layouts × 16 transitions is a large surface; the phases keep each step reviewable.
  **Size estimate:**
  - large overall;
  - phases 1–2: medium;
  - phases 3–5: large;
  - phases 6–7: medium.
- **Performance.** Bespoke layers, bloom and blur overlays are the 60 fps risk on Android. Each has a density
  knob and `motion: 'low'`, and `minimal-blush` is the fallback.
- **Devanagari titles** need a font with those glyphs. The system fallback works (Noto on Android, Kohinoor on
  iOS), but a self-hosted face looks consistent (decision D5).
- **Session.** Sessions in memory are lost on a restart. This is acceptable for two users; a JDBC session store is
  the upgrade if it annoys.

## 8. Decisions for the owner
- **D1.** The allowlist default should be empty, with your address only in `.env`, because the repo is public.
  Also scrub `docs/google-photos-picker-notes.md:170`. Recommended: yes to both.
- **D2.** The question gate after Google sign-in: keep the one question ("If I am Raja, you are what?") as a
  switchable second step? Recommended: keep, on by default.
- **D3.** Add `zod` (about 13 KB gzipped, loaded only with admin and stage code)? The alternative is hand-written
  validators. Recommended: add zod.
- **D4.** Built-ins are read-only, and you edit a duplicate. Does "Reset" mean resetting a duplicate back to its
  preset? Recommended: yes.
- **D5.** Add one self-hosted Devanagari font (`@fontsource/tiro-devanagari-hindi`, about 40 KB, loaded only when
  a title contains Devanagari)? Recommended: yes.
- **D6.** Map Journey: add `lat`/`lng` to moments, entered in the moments editor. Recommended: yes.
- **D7 (decided 2026-10-20).** There are two independent layers:
  - **Light/dark** is GLOBAL: one toggle for the whole app and every world.
  - **The world theme** is LOCAL: it lives only inside its world's `[data-theme-scope]` and never appears as a
    toggle.
  - Every world theme ships a light AND a dark version, and the global toggle picks which one shows.
  - Schema: `palette: { light, dark }` (both required; tests enforce it), plus `light`/`dark` values for the
    background and the ambient colour.
- **D8.** Background video: allow it (heavy on phones), or images and gradients only for now? Recommended: images
  and gradients only.
