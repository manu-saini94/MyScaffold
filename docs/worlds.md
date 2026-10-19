# Worlds journey

`/journey` shows the worlds one after another on a full-screen stage, with cinematic transitions and a card row to
pick any world. Approved plan: `docs/worlds-plan.md`. Code: `frontend/src/features/worlds/`.

## Feature flag

`VITE_FEATURE_WORLDS` (documented in `frontend/.env.example`, default off). Only the string `true` turns it on.

- Off: no `/journey` route, no `/worlds-playground`, no home link, no extra chunk (the router reads the flag inline,
  so the build drops the lazy imports).
- On: `/journey` (lazy chunk) and the small "Enter our worlds" link under "Play our story" on the home.
- On in a dev build (`npm run dev`): also `/worlds-playground`.

To try it locally: `VITE_FEATURE_WORLDS=true npx vite`, or put `VITE_FEATURE_WORLDS=true` in
`frontend/.env.development.local` (git-ignored). Vite reads env files only at start: restart it after a change.

## How it fits together

| Piece | File | Job |
|---|---|---|
| Config | `worlds.config.ts` | Every world: title, order, source slug, palette (light + dark), ambient, enter transition. |
| Stage | `WorldStage.tsx` | Holds the current world. `go(world)` preloads the next one, mounts it on top, awaits the transition, unmounts the old one. One transition at a time. |
| Scene | `WorldScene.tsx` | One world layer: `paint`, `wash`, `ambient`, `content` (each a `data-part` the transitions address). |
| Palette | `palette.ts` | Writes the world's wallpaper tokens (site allowlist writer) and its `--journey-*` decoration accents on the layer. |
| Preload | `preloadImages.ts` | Fetches the next world (the same RTK Query entry the scene reads) and decodes its first 3 photos; capped at 2.5 s. |
| Card row | `WorldCardRow.tsx` | Netflix-style row. One tab stop; arrows / Home / End move; Enter opens; hover or focus prefetches. |
| Route | `JourneyRoute.tsx` | `/journey`: stage + card row + home link + music. Arrows (outside the row) and sideways swipes step; Escape goes home. |
| Playground | `Playground.tsx` | `/worlds-playground` (dev + flag): any transition between any two worlds, duration slider, reduced-motion switch, replay. |
| Transitions | `transitions/` | `registry.ts` plus one file per effect. |
| Ambient | `ambient/` | Canvas layers (each its own lazy chunk) plus the shared loop. |

Colours: a world sets ONLY the wallpaper tokens (`--bg`, `--bg-2`, `--bg-wash`, `--leaf-line`, `--decor-opacity`,
see `docs/theme-tokens.md`) and three decoration accents local to its layer (`--journey-accent`, `--journey-accent-2`,
`--journey-glow`: particles, the portal ring, card glow; never text). Text and surfaces stay the site theme's and
follow the light/dark toggle. Each layer is also wrapped in `ThemeScope` with the world's `scope` (a registry theme id),
so `data-world-theme` is set like on the world pages; the palette replaces that theme's wallpaper on the layer.

Photos, captions and music come from `GET /api/worlds/{source}` (no new endpoint). A world without `source` is an intro
scene (title and ambience only). API letters are markdown and stay on the world page ("Open the whole chapter"); a
`letter` in the config is plain text and types itself out.

## Add a world

1. Add an entry to `JOURNEY_WORLDS` in `worlds.config.ts`:
   - `id` unique, `order` unique (the row and the arrows follow `order`).
   - `source`: an existing world slug (admin > Worlds), or leave it out for an intro scene.
   - `scope`: a registry theme id (`themes/registry.ts`, e.g. `cosmos`).
   - `palette.light` and `palette.dark`: exactly the five wallpaper tokens and the three `journey-*` accents. Keep
     `bg`/`bg-2` light in `light` and dark in `dark`: the site text must stay readable on them.
   - `ambient`: `starfield`, `petals`, `fireflies`, `merged` or `none`.
   - `enterTransition`: the effect used when this world is entered.
   - optional `captions` (by moment id), `letter`, `music` (overrides the source world's track).
2. Run `npx vitest run src/features/worlds`. `worlds.config.test.ts` fails on a duplicate id or order, an unknown
   scope, ambient or transition, a malformed or unseeded slug, a palette with a missing or extra token, and site text
   below WCAG AA on the world's backgrounds. (Mapping a chapter to a new admin-made world: add its slug to `SEEDED` in
   that test.)

## Add a transition

1. Create `transitions/<name>.ts` exporting a `TransitionEntry` (`transitions/types.ts`): `id`, `label`, default
   `duration`, and `run(ctx)`.
   - `ctx`: `from` and `to` (the two layers, `to` on top), `container` (the stage), `fromWorld`, `toWorld`,
     `reducedMotion`, optional `origin` (the clicked card's rect) and `duration` (playground override).
   - Animate only transform, opacity, clip-path, filter and CSS variables. Use `play()` from `transitions/play.ts`
     (Web Animations, `fill: both`, never rejects, a no-op without WAAPI).
   - Resolve when done, with `to` back in its resting style (cancel its animations); `from` may stay as it ended (the
     stage unmounts it next). Remove anything you added to `container`.
   - Address layer parts with `[data-part="paint" | "wash" | "ambient" | "content"]`.
2. Add its id to `TRANSITION_IDS` (`types.ts`) and its entry to `TRANSITIONS` (`registry.ts`). Under reduced motion
   the registry always hands out the crossfade, so the new effect never runs there.
3. `npx vitest run src/features/worlds/transitions` checks that it resolves, settles without WAAPI and leaves no
   element behind. Tune it in `/worlds-playground`.

## Add an ambient layer

Write a painter in `ambient/draw.ts` (`PainterFactory`), a component that calls `useCanvasLoop(painter, tone, ...)`
(it pauses while the tab is hidden, caps the pixel ratio, scales density with the area, paints one still frame under
reduced motion), register it lazily in `ambient/registry.ts` and add its id to `AMBIENT_IDS`. Read colours from the
layer's `--journey-*` accents only.
