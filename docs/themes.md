# Chapter themes

A theme is a chapter's look: its colours in light and in dark, its background, a moving ambient layer, overlay effects,
the heading font, the cursor, a song, its default transition and how much it moves. The site's own light/dark toggle
picks which of the theme's two looks shows; the theme never adds a toggle of its own.

There are 28 built-in themes, JSON files in `backend/src/main/resources/scenes/themes/`, copied into the database on
every start and read-only there. You edit a copy (see "In the admin"). The frontend schema is
`frontend/src/features/scenes/theme/schema.ts`; the server's (`com.ourstory.admin.SceneDefinitions`) is the authority,
and tests keep the two lists the same.

## Safety first

Theme values become CSS, so nothing in a theme is free CSS text:
- colours are `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(r, g, b)` or `rgba(r, g, b, a)` only;
- gradients are `{kind, angle, stops}`, which the app turns into CSS;
- a background photo is a media id from your own library, served by `/api/media`;
- a live background is one of the app's own 15 wallpapers, drawn in code, or one of your uploaded videos as
  `video:<id>` (`docs/wallpapers.md`): never a file name or a link;
- everything else is a closed list or a bounded number;
- the song is one of the app's bundled songs, never a web link, so playing a theme contacts no other site.

Unknown fields are errors, on the server as in the editor.

## The theme JSON

```json
{
  "id": "twilight-blend",
  "name": "Twilight Blend",
  "definition": {
    "palette": {
      "light": { "bg": "#eef0f8", "bgAlt": "#ece0ea", "surface": "#ffffff", "accent": "#a85f6a",
                 "accent2": "#2f3a6b", "text": "#1f2547", "glow": "#b76e79" },
      "dark":  { "bg": "#121834", "bgAlt": "#2a2550", "surface": "#1f2444", "accent": "#e8a598",
                 "accent2": "#c9b6ff", "text": "#f1ecf7", "glow": "#e8b4a8" }
    },
    "background": {
      "type": "gradient",
      "animateGradient": true,
      "value": {
        "light": { "kind": "linear", "angle": 160, "stops": [{ "color": "#e3e7f5", "at": 0 }, { "color": "#f4dcd2", "at": 100 }] },
        "dark":  { "kind": "linear", "angle": 160, "stops": [{ "color": "#121834", "at": 0 }, { "color": "#5c3a44", "at": 100 }] }
      }
    },
    "ambient": { "layer": "merged", "density": 0.5, "speed": 0.6,
                 "color": { "light": "#b76e79", "dark": "#f0c4b8" }, "params": { "skyBlend": 0.6, "wind": 0.1 } },
    "overlays": [{ "fx": "vignette", "intensity": 0.2 }],
    "typography": { "accentFont": "alex-brush", "headingWeight": 600 },
    "cursor": "glow",
    "defaultTransition": "color-morph",
    "defaultTransitionMs": 1200,
    "motion": "medium"
  }
}
```

(The built-in file has three gradient stops in each mode; two are shown here.)

### Every field

| Field | Required | Allowed | What it does |
|---|---|---|---|
| `id` | yes | kebab-case (`a-z`, `0-9`, hyphens), at most 64 characters | The theme's id. |
| `name` | yes | 1 to 80 characters | Shown in the pickers. |
| `palette.light`, `palette.dark` | both | each has the 7 colours below | The two looks. Both are required. |
| `palette.<mode>.bg` | yes | colour | The page background tone. |
| `palette.<mode>.bgAlt` | yes | colour | The second background tone. |
| `palette.<mode>.surface` | yes | colour | Cards and panels. |
| `palette.<mode>.accent` | yes | colour | Links, buttons, highlights. |
| `palette.<mode>.accent2` | yes | colour | The second accent: the heading gradient's second stop. |
| `palette.<mode>.text` | yes | colour | Body text. Muted text is mixed from it at render time. |
| `palette.<mode>.glow` | yes | colour | Glows, and the ambient layer's colour unless `ambient.color` is set. |
| `background.type` | yes | `solid`, `gradient`, `image`, `live` | Which shape `value` has. |
| `background.value` | yes | `{light, dark}`: a colour each (`solid`), a gradient each (`gradient`), a media id each (`image`), or a wallpaper id or `video:<id>` each (`live`, see `docs/wallpapers.md`) | The backdrop. |
| `background.animateGradient` | no | true/false; only for `gradient` | The gradient drifts slowly. |
| gradient `kind` | yes | `linear`, `radial`, `conic` | |
| gradient `angle` | yes | whole number 0 to 360 | |
| gradient `stops` | yes | 2 to 8 of `{color, at}`, `at` a whole number 0 to 100 | |
| `ambient.layer` (not drawn with a `live` background: the wallpaper brings its own falling layer) | yes | `none`, `starfield`, `petals`, `fireflies`, `merged`, `blossoms`, `bokeh`, `snow`, `rain`, `dust`, `lanterns`, `embers`, `hearts`, `aurora`, `clouds`, `nebula`, `waves`, `isles`, `rune-ring`, `glass-rain` | The moving layer behind the photos. |
| `ambient.density` | yes | 0 to 1 | 0.5 is the layer's designed amount; 0 a quarter of it, 1 seven quarters. |
| `ambient.speed` | yes | 0 to 3 | 1 as designed; 0 holds the first frame. |
| `ambient.color` | no | `{light, dark}` colours | Overrides `glow` for the layer. Both modes or none. |
| `ambient.params` | no | at most 24 keys (camelCase) of numbers, true/false or short plain strings | Knobs of the layer (below). |
| `overlays` | yes (may be empty) | at most 6 of `{fx, intensity}`, each `fx` once; `fx`: `grain`, `lightLeak`, `vignette`, `bokeh`, `scanlines`, `blur`, `bloom`; `intensity` 0 to 1 | Effects over the whole chapter. |
| `typography.accentFont` | no | `fraunces`, `inter`, `system-serif`, `system-sans`, `system-mono`, `great-vibes`, `alex-brush` | The heading font. Every built-in uses `alex-brush`. |
| `typography.headingWeight` | no | whole number 100 to 900 | |
| `cursor` | no | `none`, `glow`, `magnetic`, `trail-hearts`, `trail-sparkles` | Shown only with a mouse or trackpad, and never with reduced motion. |
| `audio` | no | `{src, volume, loop}`: `src` one of the app's bundled songs, `volume` 0 to 1, `loop` true/false | The theme's song. |
| `defaultTransition` | yes | one of the 16 ids in `docs/transitions.md` | Plays when the chapter sets no transition of its own. |
| `defaultTransitionMs` | no | whole number 100 to 6000 | Its length when the chapter sets none. |
| `motion` | yes | `low`, `medium`, `high` | `low` draws fewer ambient particles (x0.6), stops the background gradient's drift and drops the aurora and nebula blend. |
| `videoParticles` | no | true/false (absent: false) | Particles fall over a video wallpaper (`docs/wallpapers.md`). A chapter may override it. |

### Theme audio

Theme audio `src` must be one of the app's bundled songs. They are served same-origin from `frontend/mp3/` via
`frontend/plugins/bundledSongs.ts` (restart Vite after adding a file).

| Label | Path |
|---|---|
| Ed Patrick - Eyes On YOu | /assets/music/ed-patrick-eyes-on-you.mp3 |
| Ed Sheeran - Tenerife Sea | /assets/music/ed-sheeran-tenerife-sea.mp3 |
| kadhalar dhinam bgm | /assets/music/kadhalar-dhinam-bgm.mp3 |
| kadhalar dhinam theme | /assets/music/kadhalar-dhinam-theme.mp3 |
| Lord Huron - The Night We Met | /assets/music/lord-huron-the-night-we-met.mp3 |
| Tori Harper - After Dark | /assets/music/tori-harper-after-dark.mp3 |

Chapter music may be a bundled song or a non-GitHub https link. github.com and githubusercontent.com links are
refused.

### Ambient params the layers read

| Key | Layers | Meaning |
|---|---|---|
| `wind` | the particle layers, `clouds` | -1 to 1: sideways drift. |
| `gusts` | the particle layers | true: wind comes in gusts. |
| `glowPulse` | the particle layers (`fireflies`) | true: the glow pulses. |
| `skyBlend` | `merged` | 0 to 1 (default 0.6): how stars and petals mix. |
| `depthLayers` | `snow` | 1 to 3: layers of depth. |
| `flicker` | `dust` (default 0), `embers` (default 0.2) | 0 to 1. |
| `scratches` | `dust` | true: film scratches. |
| `origami` | `hearts` | true: folded paper hearts. |
| `runeRing` | `starfield` | true: adds the glowing rune ring. |
| `shimmer` | `waves` | true: moonlight shimmer on the water. |
| `mist` | `isles` | 0 to 1. |
| `twinkle` | `nebula` | true: stars twinkle. |
| `condensation` | `glass-rain` | 0 to 1. |

Any other key is allowed (within the limits) and ignored.

### Performance rules every ambient layer follows
- It stops while the tab is hidden or the layer is off screen.
- It draws fewer particles on screens under 640 px wide (x0.6), on touch screens (x0.8), on devices with 4 cores or
  fewer (x0.7) and with `motion: "low"` (x0.6); its canvas pixel ratio is capped at 1.25 then, else 1.75
  (`ambient/budget.ts`).
- Under reduced motion it draws one still frame. A live wallpaper does too, and its corners do not sway.

## Contrast rules

The engine makes every text colour readable by construction, at WCAG AA (4.5:1), in both modes
(`features/scenes/theme/readableText.ts`). Checked against every tone text can sit on: `bg`, `bgAlt`, `surface`,
each stop of the background gradient (see-through colours are first laid over `bg`) and, for a `live` background, the
wallpaper's wash (top, centre and bottom of the mode, named `wallpaper 1..3`). Only the wash: the wallpaper's frame
keeps to the edges and its falling layer fades over the content column, so neither is counted. For an uploaded video
the tones are the three colours sampled from its first frame when it was uploaded, counted as the veil shows them
(45% video over `bg`). A chapter's own
wallpaper replaces its theme's background, so the chapter is checked the same way when it is saved, and so are its
chapters when their theme is saved or imported.

| Role | Comes from | If the theme's colour does not reach 4.5:1 |
|---|---|---|
| text | `text` | replaced by black or white, whichever reads |
| muted | a mix of `text` and the background (70% text at its faintest) | moved toward the text until it reads |
| link | `accent` | nudged toward the text until it reads |
| button | the text on an `accent` button: the palette's own `bg` or `text`, whichever reads better | white or black, whichever is stronger |
| heading1, heading2 | the heading gradient stops (`accent`, `accent2`) | nudged toward the text until they read |

The theme editor's **Contrast check** lists each role against each tone, with the ratio and whether the engine
"kept", "nudged" or "replaced" the colour. Saving a theme that has adjusted colours first shows the list, with
"Save anyway" and "Keep editing". The server runs the same check (`com.ourstory.admin.ThemeContrast`; the two are
pinned by `backend/src/test/resources/contrast-parity.json`).

One hard rule: if in some mode no text colour reads on every tone, not even black or white, the theme cannot be saved.
The editor disables "Save theme", and the server answers `422 unreadable-palette` (an import gets
`400 validation-failed`). Bring `bg`, `bgAlt`, `surface` and the background closer together.

## In the admin

1. Open **Themes** (`/admin/themes`). Every theme has a card with a small live chapter in light and in dark.
2. On a built-in theme, press **Duplicate**. It makes your own copy and opens it in the editor.
3. The editor's sections: **Palette** (a colour picker per colour, light and dark), **Background**, **Ambient layer**
   (layer, density, speed, colour and params), **Overlays**, and **Type, cursor, song and motion** (heading font and
   weight, cursor, the song, motion, the default transition and its length). **Advanced JSON** shows the whole
   definition and stays in step with the form; mistakes are listed under it.
4. The **Theme preview** shows a chapter in the theme with your own photos, with "Play transition". The
   **Contrast check** lists every text colour (see "Contrast rules").
5. Press **Save theme**.
6. Back on the card: **Edit**, **Reset** (back to the built-in it came from) and **Delete**. Reset and Delete ask first.
   Delete is refused while a chapter uses the theme, and the card names those chapters.
7. Give a chapter the theme in the chapter editor's theme picker.

Opening a built-in in the editor says "Built-in themes are read-only. Duplicate it to edit your own copy."

Themes, custom layouts and chapter settings travel between installs with `/api/admin/config/export` and
`/api/admin/config/import` (no photos; the import has a dry run).

## The 28 built-ins

| id | Ambient | Overlays | Cursor | Default transition | Motion |
|---|---|---|---|---|---|
| `aurora-night` | aurora | grain | glow | crossfade, 1500 ms | high |
| `blue-pottery` | none | grain | magnetic | page-turn, 1000 ms | low |
| `candlelight` | embers | vignette | glow | bloom, 1500 ms | low |
| `cotton-candy-sky` | clouds | grain | trail-hearts | color-morph, 1200 ms | medium |
| `desert-dunes` | dust | grain, lightLeak | none | camera-parallax, 1200 ms | low |
| `emerald-forest` | fireflies | lightLeak, vignette | glow | zoom-through, 1300 ms | medium |
| `festival-of-lights` | lanterns | bokeh | trail-sparkles | bloom, 1300 ms | high |
| `firefly-forest` | fireflies | vignette, blur | trail-sparkles | particle-dissolve, 1000 ms | medium |
| `floating-isles` | isles | lightLeak | glow | camera-parallax, 1300 ms | medium |
| `golden-hour` | bokeh | lightLeak | glow | match-cut, 1400 ms | medium |
| `lavender-dusk` | dust | bloom | glow | crossfade, 1100 ms | low |
| `love-letter` | petals | grain | trail-hearts | letter-reveal, 1600 ms | medium |
| `marigold-mandap` | petals | bokeh | trail-sparkles | bloom, 1300 ms | high |
| `mehndi-night` | fireflies | vignette | glow | particle-dissolve, 1200 ms | medium |
| `midnight-roses` | petals | vignette | trail-hearts | letter-reveal, 1400 ms | medium |
| `minimal-blush` | none | none | none | crossfade, 800 ms | low |
| `monsoon-window` | glass-rain | blur, vignette | none | crossfade, 1200 ms | medium |
| `moonlit-lake` | waves | vignette | glow | zoom-through, 1400 ms | medium |
| `nebula-dream` | nebula | bloom | trail-sparkles | portal, 1600 ms | high |
| `ocean-sunset` | waves | lightLeak | glow | camera-parallax, 1300 ms | medium |
| `paper-hearts` | hearts | grain | trail-hearts | page-turn, 1400 ms | medium |
| `rose-petal-drift` | petals | bloom | trail-sparkles | liquid-wipe, 1100 ms | medium |
| `royal-peacock` | bokeh | vignette | trail-sparkles | color-morph, 1200 ms | medium |
| `sakura-breeze` | blossoms | bloom | trail-sparkles | liquid-wipe, 1000 ms | medium |
| `starlit-portal` | starfield (with the rune ring) | bloom | trail-sparkles | portal, 1400 ms | high |
| `twilight-blend` | merged | vignette | glow | color-morph, 1200 ms | medium |
| `vintage-film` | dust | grain | none | film-burn, 1400 ms | low |
| `winter-snowfall` | snow | vignette | trail-sparkles | crossfade, 1100 ms | medium |

Of the eight added in UX round 3, `lavender-dusk` uses the drawn `lavender-field` wallpaper as its background, and
these wear a frame: `royal-peacock` (lotus-pond), `marigold-mandap` (golden-marigold), `mehndi-night` (jasmine-night),
`midnight-roses` (rose-garden), `blue-pottery` (winter-rose).

`minimal-blush` doubles as the quiet, low-power choice. No built-in has a song.

## Add a built-in theme

Add a JSON file to `backend/src/main/resources/scenes/themes/`, named after its `id` like the others. On the next
start it is copied into the database (by its `id`). `npx vitest run src/features/scenes` parses every built-in with the frontend schema and
checks its contrast; the backend tests do the same on the server.
