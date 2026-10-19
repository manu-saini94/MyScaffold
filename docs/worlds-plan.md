# Worlds journey — approved plan (2026-10-19)

Owner prompt: "Add a Worlds feature with cinematic transitions" (pasted in chat, summarised here). Approved choices:
frontend config, no backend changes, a `/journey` route, one small "Enter our worlds ✨" button on the home page,
finished light/dark correction first (done, fd4f288), and the remaining Round 2 phases C-H afterwards minus overlaps.

## Rules
- Additive. Do not restructure, rename or rewrite existing components, routes, slices, endpoints or themes. New code
  lives in `frontend/src/features/worlds/`. Edits to existing files are wiring only (route registration, the home
  button, env typing).
- The landing page (bubbles, roses, petals) stays as it is apart from the one small button.
- Behind `VITE_FEATURE_WORLDS` (default off in `.env.example`, on in dev via `frontend/.env.development` if present —
  check how Vite env files are set up; never commit secrets). When off: no route, no button, no extra chunk.
- Site theme = one theme, light/dark toggle only. A world's palette and ambience are WALLPAPER tokens scoped to the
  `WorldStage` container through the existing `ThemeScope`; they never leak to the rest of the app and never appear
  as viewer buttons. Every world palette has a light AND a dark variant that follows the toggle.
- Photos, captions, notes, letters and music come from the EXISTING `GET /api/worlds/{slug}` (RTK Query
  `useGetWorldQuery`, `services/experienceApi.ts`). There are no Google albums (Library API cannot read them; photos are
  cached locally, so base-URL expiry does not apply). `GET /api/worlds` is already the chapter API: add no endpoint.
- 60 fps on a mid-range phone: animate only transform, opacity, clip-path, filter and CSS variables. Preload and
  decode the next world's first images before a transition starts. `prefers-reduced-motion` → crossfade, static
  ambient. Keyboard (arrows, Enter, Escape), swipe, visible focus.
- Dependencies: `motion` 13 + Web Animations API + View Transitions only. Ask the owner before adding GSAP (only
  Phase 3's ScrollTrigger camera might need it). Heavy Canvas/WebGL effects are lazy chunks.

## Config (adding a world = adding config)
`features/worlds/worlds.config.ts`, typed:
```ts
type JourneyWorld = {
  id: string; title: string; subtitle?: string; order: number;
  source?: string;                    // existing world slug: photos/captions/letter/music; optional for intro scenes
  palette: { light: WallpaperTokens & WorldAccent; dark: WallpaperTokens & WorldAccent };
  ambient: 'starfield' | 'petals' | 'merged' | 'fireflies' | 'none';
  enterTransition: TransitionId;
  captions?: Record<string, string>;  // override by moment id
  letter?: { title: string; body: string };
  music?: string;                     // optional override of the source world's music
};
```
Initial worlds: Manu's World (deep navy/midnight, starfield, mountain silhouettes, subtle tech motifs), Anvi's World
(warm pink and gold, floating petals, dreamy clouds, light leaks), Our World (both palettes merge, stars and petals
together), Story chapters as placeholders ("How we met", "First trip", "The proposal", "Engagement") mapped to the
existing seeded slugs where sensible (the owner renames and remaps later).

## Transition engine
`features/worlds/transitions/registry.ts`; every effect implements
`(ctx: { from: HTMLElement; to: HTMLElement; container: HTMLElement; fromWorld; toWorld; reducedMotion: boolean;
origin?: DOMRect }) => Promise<void>`. `WorldStage` mounts the current and next world, awaits the transition, then
unmounts the old one. Navigation: a Netflix-style row of world cards (new component; the home uses bubbles), arrow
keys, swipe/scroll.

- Phase 1: Portal (glowing ring, `clip-path: circle()` from the clicked card; default between Manu, Anvi and Our
  World), Color-morph (animate the scope's CSS variables between palettes while ambient layers crossfade), Crossfade
  (fallback + reduced motion), Typewriter reveal (captions and letters).
- Phase 2: Match-cut / shared element (FLIP), Letter / memory reveal (3D flip unfolding into a scene), Zoom through
  image, Shutter / split screen (his half and her half slide apart to reveal Our World).
- Phase 3 (lazy, optional): Particle dissolve (Canvas first), Cinematic camera/parallax, bloom/light leak, film burn,
  morphing SVG (heart ↔ star ↔ moon), 3D page turn.
One commit per transition.

## Ambient layers
`Starfield`, `Petals` (reuse `components/Particles` where it fits), `Fireflies`, `MergedSky` in
`features/worlds/ambient/`. Pause when the tab is hidden, lower density on mobile, static under reduced motion, light
and dark looks.

## Deliverables
`/journey` (the stage), `/worlds-playground` (dev builds only: trigger any transition between any two worlds, tune
timing), `docs/worlds.md` (how to add a world and a transition), tests, Playwright screenshots (1440 + 390, light +
dark), and a list of anything not verified.
