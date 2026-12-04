# Chapter transitions

What plays when one chapter gives way to the next. Code: `frontend/src/features/worlds/transitions/` (the effects)
and `frontend/src/features/scenes/SceneStage.tsx` (the stage that runs them). The admin picks them in the chapter
editor and in a theme's "Default transition"; `/playground` (admin only) plays any of them between any two themes and
layouts.

## The 16 transitions

Default length and easing apply only when neither the chapter nor its theme sets one (see "Which one plays"). Every
default easing is `cubic-bezier(0.65, 0, 0.35, 1)` (`EASE_IN_OUT`, `play.ts`).

| id | Label in the admin | Default ms | What it does | Lighter on phones and low-end devices |
|---|---|---|---|---|
| `crossfade` | Crossfade | 700 | The next scene fades in over the current one. Opacity only. Also the fallback and the reduced-motion effect. | — |
| `color-morph` | Color-morph | 1400 | The chapter's colours flow into the next chapter's (the theme morph runs on the same clock); the next chapter fades in over the first part. | — |
| `portal` | Portal | 1200 | The next scene opens through a circle grown from the clicked card, edged by a glowing ring in its accent. | — |
| `typewriter` | Typewriter | 2200 | A veil closes over the current scene, the next title types itself out on it, then the veil lifts. Opacity only. | — |
| `match-cut` | Match cut | 1000 | The current scene drifts and swells; at the halfway mark the next takes over mid-move and settles. | — |
| `letter-reveal` | Letter reveal | 1800 | The next scene shows through the letters of its title, which swell until a disc finishes the reveal. | — |
| `zoom-through` | Zoom through | 1100 | The current scene rushes past from the clicked card while the next rises out of the distance. | no blur |
| `shutter` | Shutter | 1100 | Six camera blades twist shut over the current scene and open on the next. | — |
| `liquid-wipe` | Liquid wipe | 1300 | The next scene rises behind a rolling wave front (one clip-path polygon). | — |
| `bloom` | Bloom | 1400 | A glow bursts from the clicked card, floods the screen, and the next scene comes up out of the light. | — |
| `film-burn` | Film burn | 1600 | Burn holes creep in with a projector flicker, a white flare covers the cut, the next scene comes up warm. | — |
| `particle-dissolve` | Particle dissolve | 1800 | The current scene's largest photo on screen crumbles into particles, nearest the clicked card first, while the next fades in beneath. | 1,200 particles instead of 2,800; canvas at pixel ratio 1 instead of up to 1.5 |
| `camera-parallax` | Camera parallax | 1400 | A camera move down: the next scene rises from below and the current one leaves upward; backgrounds lag behind the content (depth). | each scene moves as a whole (no depth planes) |
| `svg-morph` | SVG morph | 1800 | The next scene shows through a heart that turns into a star, then a moon, growing from the clicked card; an accent outline traces it. | no dimming of the current scene |
| `page-turn` | Page turn | 1500 | A page turns over a spine down the middle: its front is the current scene's right half, its back the next scene's left half. | no cast shadows, no sheen |
| `magnetic-cursor` | Magnetic cursor | 1400 | The next scene grows out of a point that follows the mouse like a magnet. | no ring, no dimming |

"Phones and low-end devices" is `lightEffects()` in `play.ts`: at most 4 CPU cores, the browser's data saver on, or a
coarse (touch-first) pointer.

### Notes on the five heavier ones
- **particle-dissolve** needs a decoded photo on screen whose pixels the canvas may read (our own `/api/media` photos
  always qualify). Without one, or without a 2D canvas, it plays the crossfade.
- **svg-morph**: the three shapes are hand-written paths in `svgShapes.ts`, each one move, the same 10 cubic segments
  and a close, so they morph number by number. The order is `heart`, `star`, `moon`. A test checks that every shape
  has exactly the same command letters.
- **page-turn**: the two faces are still copies of the two scenes (ids removed, `inert`, hidden from screen readers).
  A canvas in the scene (an ambient layer) is copied once as it was at the start.
- **camera-parallax**: the depth planes are the `data-part`s of a scene: `backdrop` and `content` in a chapter
  (`SceneScope.tsx`), `paint`, `wash`, `ambient` and `content` in a journey world (`WorldScene.tsx`).
- **magnetic-cursor** follows the pointer only under `(hover: hover) and (pointer: fine)` (a mouse or trackpad;
  `finePointer()` in `features/scenes/theme/cursor/gate.ts`). Elsewhere (touch screens) it grows from the tapped card,
  or the centre, without following.

## Which one plays

`resolveSceneTransition` (`transitions/resolve.ts`) decides each part in the same order:

1. **The chapter's own setting** (the chapter editor: transition, length in ms, easing).
2. **Its theme's default** ("Default transition" and "Default transition length (ms)" in the theme editor). Themes carry
   no easing.
3. **The effect's own default** (the table above). With no id anywhere, it is `crossfade`.

An id the registry does not know plays the crossfade, at the chosen length and easing. Lengths outside 100 to 6000 ms
are ignored at that step. The easing ids are `linear`, `ease`, `ease-in`, `ease-out`, `ease-in-out`, `ease-out-expo`,
`ease-in-out-cubic` and `back-out` (their curves are in `EASINGS`, `resolve.ts`).

## Reduced motion

With "reduce motion" on in the system, every transition is a 240 ms crossfade (`REDUCED_MS`), opacity only, whatever
the chapter or theme asks for. The theme colours switch without morphing. The lazy effects below load nothing then.

## Lazy chunks

`particle-dissolve`, `camera-parallax`, `svg-morph`, `page-turn` and `magnetic-cursor` (`LAZY_TRANSITIONS` in
`types.ts`) each live in their own JavaScript chunk:

- Their id, label, length and easing stay in the main bundle (`registry.ts`), so the pickers and the resolver never
  load them.
- `lazyTransition` (`lazy.ts`) fetches the chunk the first time a stage is about to play it. The stage waits for it
  before it mounts the next chapter, so the first frame painted is already the effect's.
- The stage waits once, before the next chapter appears, at most 2.5 s (`CHUNK_WAIT_MS`, the same cap as the photo
  preload). If the chunk failed (offline, a new deploy replaced it) or is still loading by then, the crossfade plays
  at once: no second wait and no second fetch during that transition. The next transition's wait asks for the chunk
  again (a chunk still on its way when the cap passed is used once it arrives).
- The admin pickers list each transition by its label (`transitionLabel` in `registry.ts`).
- Each chunk is 0.4 to 1.9 KB gzipped (Phase 7 build).

## What the stage does around an effect

- Fetches the next chapter and decodes its first 5 photos (`CHAPTER_PRELOAD_COUNT`), waiting at most 2.5 s.
- Mounts the next chapter on top of the current one, runs the effect and the theme morph on one clock, then unmounts
  the old chapter.
- A newer click (or the browser's back and forward) aborts the running effect: its animations cancel, its elements go,
  and the stage settles on the newest chapter.
- Afterwards, keyboard focus moves to the new chapter's title, and screen readers hear the title once.

## Add a transition

1. Write `transitions/<name>.ts` exporting a `Transition` (`types.ts`): `async (ctx) => { ... }`.
   - `ctx` has `from` and `to` (the two scene layers, `to` on top), `container` (the stage), `fromTheme` and `toTheme`
     (null for none), `reducedMotion`, `durationMs`, `easing`, and optional `origin` (the clicked card's rect), `title`
     (the next chapter's title) and `signal` (an `AbortSignal`).
   - Start with `const reduced = reducedCrossfade(ctx); if (reduced) return reduced`.
   - Use `timeline(ctx)` from `play.ts`: `t.play(el, keyframes, from, until)` runs a Web Animation on the effect's
     clock, easing and abort signal; `t.add(...)` and `t.adopt(...)` add decorative elements; `await t.settle()` waits,
     then cancels every animation (so `to` is back at rest) and removes what was added. For canvas or SVG-attribute
     drawing, drive it with `eachFrame(driver, draw)`, so it follows the same clock and stops on abort.
   - Animate transform, opacity, clip-path, filter or CSS variables only. Use `lightEffects()` to drop the costly part
     on phones.
2. Register it:
   - its id in `TRANSITION_IDS` (`transitions/types.ts`) and its entry in `TRANSITIONS` (`registry.ts`). A heavier
     effect goes through `lazyTransition({ id, label, duration, easing }, () => import('./<name>').then((m) => m.<name>))`
     and into `LAZY_TRANSITIONS`;
   - its id in `SCENE_TRANSITION_IDS` (`features/scenes/theme/schema.ts`);
   - on the server, in the transition enum of `com.ourstory.admin.SceneDefinitions` and in
     `backend/src/test/resources/scene-vocabulary.json`. The tests fail until all of these agree.
3. Run `npx vitest run src/features/worlds/transitions` (resolves, settles without WAAPI, leaves nothing behind, no
   lazy chunk imported statically). Then try it in `/playground`.
