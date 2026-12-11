# UX round 3: plan and decisions

Approved by the owner on 2026-12-04. Branch: `feat/our-world-scenes` (checkpoint `3785813`). Not pushed.

## Decisions
- Layers, bottom to top: live wallpaper (uploaded video, or a drawn animated background), 4-edge drawn frame,
  gallery content. Either one alone keeps working.
- Full-screen test mode shows a real chapter. The home page keeps the rose look.
- Home rings are themed from each world's theme and still show progress.

## Phases
0. Checkpoint commit. **Done** (frontend 2031 tests and backend suite passed).
1. Quick wins
   - Google sign-in lands on `/`. Photos picker consent and sign-in started from `/admin` or `/playground` return
     there. Admins get an "Admin" link in the home header.
   - Rose petal cursor trail on home: off for touch, reduced motion and while a world is open.
   - Home rings take palette and motif from the world's theme; progress arc stays with a clear "N% seen" label;
     fall back to `themeAccent` without a theme.
2. Admin UX and spacing: 44px controls, section rhythm, grouped sidebar (Content, Look, System) with "View site",
   chapter editor split into Basics / Look / Story and music / Photos / Publish, sticky save bar, unsaved warning,
   Delete apart from Save, thumbnail pickers, compact moments, "Chapter" wording, videos in the Library,
   preview panes split only at wide widths, roomier public chrome. **Built** (not committed, not browser-checked).
3. Full-screen test mode: "Try it full screen" in theme, layout and chapter editors; real chapter with unsaved
   draft; side drawer (desktop) or bottom sheet (phone); light/dark, chapter switcher, Apply, Discard, Back to
   editor. Nothing saved until Apply; built-ins copied only then; no viewing progress recorded; draft kept for the
   tab session. **Built** (not committed, not browser-checked).
4. Layered wallpaper: optional frame field on theme and chapter, migration V15, falling particles off by default
   over video, low-power and reduced-motion paths, contrast parity, locked chapters never receive the video.
   **Built** (not committed, not browser-checked).
5. Six layouts (Hero Spotlight, Justified Rows, Mosaic Quilt, Flower Bloom, Wave Ribbon, Diary Pages) and eight
   themes (Royal Peacock, Marigold Mandap, Mehndi Night, Lavender Dusk, Emerald Forest, Midnight Roses, Desert
   Dunes, Blue Pottery). **Built** (not committed, not browser-checked).
6. Verification: tsc, both suites, code review, security review (login, media visibility), docs, owner browser check.
   **Checks and reviews done**; owner browser check and commit pending.

Phase 4 follow-ups (approved by the owner): a chapter may choose "No frame" over its theme's, and particles may
fall over a video wallpaper (theme switch, chapter override; off by default). V16. **Built** (not committed, not
browser-checked).

## Rules
Never push. Never read `.env`. Never touch ports 5173/8080. Never `npm ci`. The repo is public: nothing private.
