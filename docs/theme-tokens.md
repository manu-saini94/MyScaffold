# Theme tokens

The one colour vocabulary. There is ONE site theme with a light and a dark set, switched by the header sun/moon toggle
(OS default until the viewer toggles; `<html data-mode>`), plus the hidden Konami midnight set that overrides it while
`<html data-midnight="true">`. Source of truth: `frontend/src/themes/tokens.ts` (`TOKEN_NAMES`) and the sets in
`themes/siteTokens.ts` (`SITE_TOKENS`, `MIDNIGHT_TOKENS`); world themes in `themes/registry.ts`.
`themes/registry.test.ts` fails when the site or midnight set misses a token in light or dark;
`themes/contrast.test.ts` checks the text pairs (`TEXT_PAIRS`) at WCAG AA 4.5:1.

## World themes are wallpapers

A world theme (peacock, cosmos, philosophy, abstract, legends, monsoon, diwali, botanical, ocean; set per world by the
admin) changes only that world's background and ambience. It may set ONLY these tokens (`WALLPAPER_TOKEN_NAMES`),
each in a light and a dark variant that follows the toggle:

| Token | Why it is a wallpaper token |
|---|---|
| `--bg` | the world's page colour |
| `--bg-2` | the second page tone |
| `--bg-wash` | the atmosphere layer over `--bg` |
| `--leaf-line` | decorative line-art only (rose stems and leaves) |
| `--decor-opacity` | strength of the decoration layer |

Besides tokens a world theme brings its decoration component, particle type, click-effect map and `edgeRoses` flag.
It never sets text, text-muted, surfaces, accents, gold, paper, lines, focus, shadows, scrims, night or status tokens,
and no fonts. Enforced by the `WallpaperTokens` type (every other name is `never`), by `registry.test.ts` (missing or
forbidden token fails) and by `ThemeScope`, which writes through `applyWallpaper` (allowlist only). Because the site
text sits on a world's `--bg`/`--bg-2`, `contrast.test.ts` checks the site text pairs over every world wallpaper.
Until Phase F every world wallpaper is the site theme's own (placeholder).

Rules for components:
- Use `var(--token)` only. No hex, `rgb()`, `rgba()` or SCSS colour variables in `*.module.scss`.
- Transparency of a token: `color-mix(in srgb, var(--accent) 24%, transparent)`.
- Never add theme selectors (`[data-theme]`, `[data-palette]`, `[data-mode]`, `[data-midnight]`) in component SCSS:
  tokens already change per mode, midnight and world wallpaper. If a component truly needs a value that differs between sets, add a token here.
- Local aliases are fine (`--world-ink: var(--text)`), but they must resolve to tokens.

## Vocabulary

| Token | Intent |
|---|---|
| `--bg` | Page background. Also the ring behind focus outlines. |
| `--bg-2` | Second page tone: bands, alternating sections, input wells. |
| `--bg-wash` | Atmosphere layer (gradients, stars) painted over `--bg` on `body`. A `background-image` value, may be `none`. Use as `background: var(--bg-wash), var(--bg)` on full-screen surfaces. |
| `--surface` | Opaque raised surface: cards, panels, dialogs, buttons. |
| `--surface-glass` | Translucent surface over imagery or the wash; pair with `backdrop-filter` (`glass` mixin). |
| `--text` | Body and heading text on `--bg`, `--bg-2`, `--surface`. AA guaranteed. |
| `--text-muted` | Secondary text: captions, meta, eyebrows. AA guaranteed on `--bg` and `--surface`. |
| `--text-on-accent` | Text/icons on an `--accent` fill (primary buttons, badges). AA guaranteed. |
| `--accent` | Primary accent: primary actions, links, hearts, active state. Rose red. |
| `--accent-2` | Secondary accent: highlights, second particle tone, hover glows. Teal. |
| `--accent-3` | Tertiary accent, used sparingly: tags, chart series, decorative detail. Royal blue. |
| `--gold` | The rare gold accent (a seal, a star, one ornament). Not for text or large fills. |
| `--gold-1`..`--gold-4` | Gold gradient stops (deep, warm, highlight, antique) for existing gold-type and ornaments. |
| `--gold-glow` | Soft gold halo (`drop-shadow`, glints). |
| `--gold-gradient` | Gold text/ornament fill (`gold-text` mixin). |
| `--display-gradient` | Heading fill (`display-type` mixin). Navy/teal by day, ice/teal by night, gold in midnight. |
| `--romance-1`, `--romance-2` | Two-stop romantic gradient (hero title, hearts). |
| `--line` | Hairline borders and dividers. |
| `--line-strong` | Emphasised borders: inputs, selected outlines, swatch rings. |
| `--shadow` | Resting elevation. |
| `--shadow-lift` | Hover/raised elevation. |
| `--glow` | Coloured glow around active/hover elements (box-shadow colour). |
| `--focus` | Focus outline colour (`focus-ring` mixin). |
| `--overlay` | Light tint laid over images or surfaces (hover veils, pressed states). |
| `--scrim` | Modal/lightbox backdrop behind dialogs; dark in both modes. |
| `--scrim-strong` | Near-opaque backdrop for photo viewing (lightbox). |
| `--paper` | Physical paper: postcards, polaroid frames, letters, envelopes, notes, tape. |
| `--paper-ink` | Text and line-art on `--paper` (handwriting, stamps). AA guaranteed. |
| `--paper-line` | Ruled lines, deckle edges, faint borders on paper. |
| `--paper-ink-muted` | Secondary text on paper (notes, dates, places). |
| `--paper-shade` | Warm shaded paper: envelope pockets, folds, the underside of a card. |
| `--tape` | Washi tape base; stays light and translucent in both modes (tint it with the world accent). |
| `--night` | Night sky backdrop: Constellation, Story mode, the starfield. Dark in BOTH modes. |
| `--night-2` | Second night tone for gradients/nebula on `--night`. |
| `--night-ink` | Text and stars on `--night`. AA guaranteed. |
| `--night-gold` | Bright gold for stars, lines and titles on `--night`, in light mode too. |
| `--danger` | Errors, destructive actions. |
| `--success` | Confirmations. |
| `--leaf-line` | Rose stems and leaves in the line-art decor. |
| `--decor-opacity` | Opacity of the rose decor layer (0 hides it). A number. |
| `--font-display` | Heading font (from the site theme's `fonts.display`). |
| `--font-quote` | Quote font (from `fonts.quote`; Phase C sets the calligraphy). |

Theme-independent (`styles/_tokens.scss`): `--font-body`, `--font-heading` (Alex Brush headings, through the
`heading-face` mixin), `--radius`, `--display-weight`, `--display-tracking`, `--space-1..7`, `--ease-*`, `--dur-*`,
`--header-h`, `--z-*`.

Inside a themed chapter (`[data-theme-scope]`), the scene engine takes over the text, surface, accent, paper, night,
line and gradient tokens from the chapter theme's palette for the current mode, on the scope element only
(`features/scenes/theme/cssFromTheme.ts`, `SCENE_SITE_TOKENS`). The admin root (`[data-font-scope='plain']`) resets the
font tokens to Inter and Fraunces.

### Which surface?
- Page or full-screen layer: `--bg` (+ `--bg-wash`). A card or panel on it: `--surface`. Over photos: `--surface-glass`.
- Something that should look like a physical object (postcard, polaroid, letter, envelope, sticky note): `--paper` with
  `--paper-ink`. Paper is cream by day and a dim warm paper by night, never white in dark mode.
- A sky or a stage that is dark by design (constellation, story, film projector): `--night` with `--night-ink`. Do not
  use `--bg` there: in light mode `--bg` is ivory.
- A dark veil behind a dialog: `--scrim`. A light veil on a hovered photo: `--overlay`.

## Mapping guide (hard-coded colour -> token)

Pick by ROLE first; the colour families below are what the current SCSS uses for each role.

| Found in SCSS | Use |
|---|---|
| `#fff`, `#ffffff`, `rgba(255,255,255,.7..1)` as a card/panel fill | `--surface` |
| `rgba(255,255,255,.4..7)` frosted panel | `--surface-glass` |
| `#fff`, `#fffaf*`, `#fdf6e*`, `#f7efe*`, cream/ivory on postcards, polaroids, letters, envelopes | `--paper` |
| dark brown/sepia text on paper (`#3a2a14`, `#4a3410`, `#5a4520`, `#2b1d0e`, ...) | `--paper-ink` |
| ruled lines, tape, deckle edges on paper (`rgba(120,90,40,.1..3)`) | `--paper-line` |
| gold/brown text `#6b4e0e`, `#7a5a12`, `#8a6a14`, `#8c6d2a` (world ink) | `--text` (main) / `--text-muted` (secondary) |
| bright gold text in cinema overrides `#e6c66e`, `#f1d58a`, `#b89b55` | delete the override; the base rule's `--text` / `--text-muted` covers dark |
| gold ornaments `#c9a227`, `#f4e3a1`, `#e9cf7a`, `#a37c18` | `--gold-2`, `--gold-3`, `--gold-4`, or `--gold` for a single accent |
| hard-coded gold gradients (`linear-gradient(... #6b4e0e ... #c9a227 ...)`) | `--gold-gradient` (ornament) or `--display-gradient` (heading) |
| reds `#b3122f`, `#d6304f`, `#e50914`, `#c8102e` | `--accent` |
| pinks/corals `#e04a63`, `#ff5a4d`, `#ff7a9c` | `--accent-2` |
| red glows `rgba(179,18,47,.2..45)`, `rgba(229,9,20,...)` | `--glow` |
| near-black stage/sky `#0b0b0b`, `#111`, `#141414`, `#0c0e2a`, `#120b1e` | `--night` (dark by design) or `--bg` (follows mode) |
| second dark tone in sky gradients | `--night-2` |
| light text on a dark-by-design stage (`#fff8dc`, `#f6e3a6`, `#fff`) | `--night-ink` |
| black backdrops `rgba(0,0,0,.5..9)` behind modals/lightbox | `--scrim` |
| `rgba(0,0,0,.05..2)` / `rgba(107,78,14,.06..1)` hover veils | `--overlay` |
| borders `rgba(138,106,20,.15..3)`, `rgba(0,0,0,.08..15)`, `rgba(255,255,255,.1..2)` | `--line` (hairline) / `--line-strong` |
| box-shadows with hard-coded colours | `--shadow` / `--shadow-lift`, or `0 0 Npx var(--glow)` |
| greens for stems/leaves | `--leaf-line` |
| error reds in forms/admin | `--danger`; success greens `--success` |
| `--world-ink: #7a5a12` etc. in `World.module.scss` | `--world-ink: var(--text)`, `--world-ink-muted: var(--text-muted)`, `--world-gold-gradient: var(--display-gradient)` |
| `:global([data-theme='cinema']) .x { ... }` or `:global(:root[data-midnight='true'])` | delete the block after the base rule uses tokens |
| photo placeholder tints / `--dominant-color` from the API | keep (content colours, not theme colours) |

Content colours are exempt: the API's `themeAccent` (`--world-accent`), `dominantColor`, LQIP and photo pixels.
