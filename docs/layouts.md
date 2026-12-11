# Chapter layouts

How a chapter lays out its photos. There are 31 layouts. Each built-in is a JSON file in
`backend/src/main/resources/scenes/layouts/` (copied into the database on every start, read-only there). The code is
in `frontend/src/features/scenes/layouts/` (`registry.ts`, `schema.ts`, one folder per new layout) and
`frontend/src/worlds/` (the six original layouts).

## A layout's JSON

```json
{
  "id": "masonry",
  "name": "Masonry",
  "definition": {
    "layout": "masonry",
    "mobileFallback": null,
    "params": { "columns": 3, "gap": 16, "cardRadius": 10, "shadow": "soft", "captionPosition": "hidden",
                "hoverEffect": "lift", "entranceAnimation": "rise" }
  }
}
```

- `id`: kebab-case (`a-z`, `0-9`, hyphens), at most 64 characters. `name`: 1 to 80 characters.
- `definition.layout`: which of the 31 layouts draws it (the table below).
- `definition.mobileFallback` (optional): another of the 31, drawn instead on a phone. "Phone" means
  `(pointer: coarse), (max-width: 600px)` (`NARROW_QUERY`, `useNarrowViewport.ts`). The fallback draws with its own
  defaults, since the params were written for the main layout.
- `definition.params` (optional): at most 24 keys, camelCase. Values are numbers, true/false, or short plain strings
  (64 characters at most; no quotes, semicolons, braces, slashes or parentheses). A value that fails its layout's
  rules makes the whole layout fall back to its defaults.

### Shared params (every layout may use them)

| Key | Allowed |
|---|---|
| `columns` | whole number 1 to 12 |
| `gap` | 0 to 200 (px) |
| `aspectRatio` | a ratio like `4/5` (each side 1 to 99) |
| `cardRadius` | 0 to 100 (px) |
| `shadow` | `none`, `soft`, `glow` |
| `captionPosition` | `overlay`, `below`, `side`, `hidden` |
| `captionStyle` | `typewriter`, `fade`, `static` |
| `autoplay` | true / false |
| `intervalMs` | whole number 500 to 60000 |
| `entranceAnimation` | `fade`, `rise`, `scale`, `stagger`, `none` |
| `hoverEffect` | `lift`, `tilt`, `zoom`, `none` |

Not every layout reads every shared key: the "Built-in params" column shows the keys each built-in sets.

## The 31 layouts

"Own params" are the keys only that layout reads, with their limits. "Phone fallback" is the built-in's
`mobileFallback`. A copy you make can name a different one, or none.

| id | Name | Built-in params | Own params | Phone fallback |
|---|---|---|---|---|
| `polaroid-scatter` | Polaroid Scatter | shadow soft, captionPosition below, captionStyle static, hoverEffect tilt, entranceAnimation scale, perPage 6, tilt 8 | `perPage` 1 to 24, `tilt` 0 to 45 | none |
| `film-strip` | Film Strip | aspectRatio 3/2, gap 8, captionPosition below, captionStyle typewriter, entranceAnimation fade, sprockets true | `sprockets` true/false | none |
| `gallery-wall` | Gallery Wall | gap 24, shadow soft, captionPosition below, hoverEffect lift, entranceAnimation rise, frames true | `frames` true/false | `masonry` |
| `envelopes` | Envelopes | columns 3, gap 20, shadow soft, captionPosition below, entranceAnimation stagger, seal true | `seal` true/false | none |
| `constellation` | Constellation | shadow glow, captionPosition overlay, captionStyle fade, entranceAnimation fade, lines true, twinkle true | `lines`, `twinkle` true/false | `timeline` |
| `postcards` | Postcards | gap 24, shadow soft, captionPosition side, captionStyle static, hoverEffect tilt, entranceAnimation rise, stamp true, matte true | `stamp`, `matte` true/false | none |
| `netflix-rows` | Netflix Rows | cardRadius 12, gap 12, aspectRatio 2/3, captionPosition below, hoverEffect zoom, entranceAnimation stagger, peek true, groupBy month, rowSize 8 | `peek` true/false; `groupBy` `month`, `year`, `none` (one row per month or year, or rows of `rowSize`); `rowSize` 2 to 24 | none |
| `masonry` | Masonry | columns 3, gap 16, cardRadius 10, shadow soft, captionPosition hidden, hoverEffect lift, entranceAnimation rise | none (`columns` is the most on a wide screen; under 560 px wide it shows 2, under 900 px 3) | none |
| `timeline` | Timeline | gap 32, cardRadius 12, captionPosition side, entranceAnimation rise, groupBy month, side alternate | `groupBy` `month`, `year`, `none`; `side` `alternate`, `left`, `right` | none |
| `ken-burns` | Ken Burns | autoplay true, intervalMs 7000, captionPosition overlay, captionStyle fade, entranceAnimation fade, zoom 1.15 | `zoom` 1 to 1.5 | none |
| `card-stack` | Card Stack | cardRadius 16, shadow soft, captionPosition overlay, entranceAnimation scale, visible 3, swipe true, aspectRatio 4/5 | `visible` 1 to 5 (cards drawn at once); `swipe` true/false (buttons and keys always work) | none |
| `bento` | Bento | gap 12, cardRadius 18, captionPosition overlay, hoverEffect zoom, entranceAnimation stagger, pattern feature-first, columns 4 | `pattern` `feature-first` (the first favourite, else the first photo, gets a 2x2 tile) or `mosaic` | `masonry` |
| `magazine` | Magazine | columns 2, gap 24, captionPosition below, captionStyle static, entranceAnimation fade, dropCap true, perSpread 3 | `dropCap` true/false; `perSpread` 1 to 5 | none |
| `scrapbook` | Scrapbook | shadow soft, captionPosition below, captionStyle static, hoverEffect tilt, entranceAnimation stagger, tape true, tilt 6, doodles true | `tape`, `doodles` true/false; `tilt` 0 to 15 | `masonry` |
| `coverflow` | Coverflow | aspectRatio 4/5, cardRadius 8, shadow glow, captionPosition below, entranceAnimation scale, angle 45, depth 200 | `angle` 0 to 80 (degrees); `depth` 0 to 600 (px) | `netflix-rows` (a swipe row) |
| `letterbox` | Letterbox | aspectRatio 21/9, captionPosition below, captionStyle typewriter, entranceAnimation fade, autoplay true, intervalMs 6000 | none (`aspectRatio` is the picture between the bars) | none |
| `split-story` | Split Story | captionPosition side, captionStyle typewriter, entranceAnimation fade, imageSide left, ratio 0.55 | `imageSide` `left`, `right`; `ratio` 0.3 to 0.7 (the photo's share of the width) | `timeline` |
| `parallax-scroll` | Parallax Scroll | gap 48, captionPosition side, entranceAnimation rise, depth 0.3 | `depth` 0 to 1 | none |
| `heart-mosaic` | Heart Mosaic | gap 4, cardRadius 4, captionPosition hidden, hoverEffect zoom, entranceAnimation stagger, minPhotos 8 | `minPhotos` 1 to 60 | `masonry` |
| `map-journey` | Map Journey | captionPosition side, entranceAnimation fade, zoom 4, pathLine true | `pathLine` true/false; `zoom` 1 to 20 (kept for the built-in's shape, not read: the map always fits its stops) | `timeline` |
| `orbit` | Orbit | cardRadius 50, shadow glow, captionPosition hidden, hoverEffect zoom, entranceAnimation scale, rings 2, speed 0.5 | `rings` 1 or 2; `speed` 0 to 2 (turns a minute, 0 holds still) | `card-stack` |
| `photo-booth` | Photo Booth | gap 32, shadow soft, captionPosition hidden, hoverEffect lift, entranceAnimation stagger, perStrip 4, tilt 3 | `perStrip` 2 to 6 (photos in a strip); `tilt` 0 to 10 (degrees a strip leans) | none (a phone shows two strips side by side) |
| `clothesline` | Clothesline | gap 24, shadow soft, captionPosition below, captionStyle static, hoverEffect lift, entranceAnimation fade, perLine 4, swing 3 | `perLine` 2 to 8 (photos on a string; a phone hangs 2); `swing` 0 to 8 (degrees each photo sways, 0 hangs still) | none |
| `calendar` | Calendar | gap 6, cardRadius 8, captionPosition hidden, hoverEffect zoom, entranceAnimation fade, weekStart sunday | `weekStart` `sunday`, `monday` | `timeline` |
| `filmstrip-reel` | Filmstrip Reel | aspectRatio 3/2, gap 14, cardRadius 4, captionPosition below, captionStyle static, hoverEffect zoom, entranceAnimation fade, sprockets true, frameNumbers true | `sprockets`, `frameNumbers` true/false | none (a phone shows one frame, the next peeking in) |
| `hero-spotlight` | Hero Spotlight | gap 10, cardRadius 14, shadow soft, captionPosition below, hoverEffect lift, entranceAnimation fade | none (`gap` spaces the thumbnails) | none |
| `justified-rows` | Justified Rows | gap 10, cardRadius 6, shadow soft, captionPosition hidden, hoverEffect lift, entranceAnimation fade, rowHeight 240 | `rowHeight` 120 to 480 (px a row aims for) | none |
| `mosaic-quilt` | Mosaic Quilt | columns 4, gap 8, cardRadius 8, captionPosition overlay, hoverEffect lift, entranceAnimation stagger, stitches true | `stitches` true/false (`columns` is for wide screens; under 820 px it shows 2) | none |
| `flower-bloom` | Flower Bloom | cardRadius 10, shadow soft, captionPosition hidden, hoverEffect lift, entranceAnimation scale, petals 6 | `petals` 3 to 6 (most photos round a centre) | none |
| `wave-ribbon` | Wave Ribbon | gap 8, cardRadius 14, shadow soft, captionPosition below, hoverEffect tilt, entranceAnimation rise, ribbon true | `ribbon` true/false | none |
| `diary-pages` | Diary Pages | cardRadius 4, shadow soft, captionPosition below, hoverEffect none, entranceAnimation rise, perPage 2, ruled true | `perPage` 1 to 4; `ruled` true/false | none |

### Fallbacks inside a layout (any screen)
- **heart-mosaic** draws `masonry` with fewer than `minPhotos` photos or more than 120.
- **map-journey** draws `timeline` when fewer than two moments have a latitude and longitude. Moments without
  coordinates go in an "Elsewhere" strip. The map is drawn by the app; no map service is contacted.
- **orbit** on a phone uses one ring of 8 places; the photos that do not fit go below it.
- **calendar** shows only the months that have photos, in date order (whatever the story order is). Several photos on
  one day share its square, and each photo's button names its day ("Open Moment 2, February 3, 2024"). Moments with
  no date go in an "Undated" strip under the months. The calendar is one landmark; each month is a group inside it.

### A photo's day
A moment's day is its own date as written, else the day of its photo's `takenAt` on the viewer's own clock: a photo
taken at 00:30 in India is on that day, not the UTC day before (`momentDay`, through `localDay`). The calendar,
timeline, Netflix rows, magazine, parallax scroll, map journey, photo booth and film strip all use it, and so does
the date the moment editor fills in when you add a photo.

Moments saved before this fix (2026-11-11) may hold the UTC day as their own date, because the editor used to fill in
the UTC day of `takenAt`. They cannot be corrected automatically: the time zone the photo was taken in is not known.
Check the photos taken around midnight by hand, and correct their date in the moment editor.

### The four of the wallpapers plan
- **photo-booth**: vertical strips of `perStrip` photos printed on the theme's paper, each leaning a little (the same way
  every visit), the day of the strip's first dated photo under it on one short line ("3 Feb 2024"). A strip
  straightens on hover or focus.
- **clothesline**: strings across the page, `perLine` photos pegged on each, hanging where the string sags and swaying
  gently on their pegs. The only one of the four that moves by itself: it has a "Pause the swaying" button, and it
  also holds while hovered or focused, while a photo is open, and for any string scrolled off screen. Left/Right step
  through the photos, Up/Down move to the string above or below (nothing past the first or last). Only a phone-wide
  screen (600px or less) hangs two to a string; a wide touch screen keeps `perLine`.
- **calendar**: a month page per month (see above); the arrows step in date order.
- **filmstrip-reel**: one sideways reel of film with sprocket holes along both edges and the film's frame numbers (1,
  1A, 2, 2A ...), snapping frame by frame. Nothing moves by itself; it finishes when the end of the reel scrolls into
  view. On a mouse, arrow buttons at the edges wind it one frame.

Colours: the four use only theme tokens. The strips, prints and pegs are `--paper` with `--paper-ink` text; the
calendar's months are `--surface` cards with `--text`; the reel is `--night` with `--night-ink` text. Those are the
pairs the theme engine checks at AA in every theme, light and dark.

### The six of UX round 3
All six show every photo whole. A `hoverEffect` of `zoom` on them lifts instead, because a zoom inside the frame
would cut the edges. The Mosaic Quilt leaves cloth around a photo whose shape differs from its patch.

### The six original layouts
A chapter saved before scene layouts has a `layout` value instead. It maps to: `POLAROID_TABLE` → `polaroid-scatter`,
`FILM_STRIP` → `film-strip`, `MEMORY_WALL` → `gallery-wall`, `ENVELOPE` → `envelopes`, `CONSTELLATION` →
`constellation`, `POSTCARDS` → `postcards`. Such a chapter never switches to a phone fallback, so it looks exactly as
before. A chapter with neither draws `gallery-wall`.

## In the admin

- **Layouts** tab (`/admin/layouts`): a card per layout with a small live preview.
  - A built-in: **Duplicate** makes your own copy and opens it.
  - Your copy: **Edit**, **Reset** (back to the built-in it came from) and **Delete** (refused while a chapter uses it;
    the card names those chapters).
- The layout editor has "Layout", "Mobile fallback", a control for each of the layout's params, and "Advanced JSON".
  The "Layout preview" beside it shows the chapter with your library's photos ("Preview in theme" picks the theme).
- A chapter picks its layout in the chapter editor (the "Scene layout" picker). The 31 are grouped by kind (Grids &
  walls, Film & slideshow, Story, Playful, Maps & orbits), each with a one-line hint; a copy you made sits with the
  kind it copies and names it in its hint. Inside a group the order is the server's: the built-ins first, then your
  copies, each in alphabetical order of their ids. The Chapter preview beside the form draws the chosen layout. While one is
  chosen, the old Layout dropdown is locked.
- The layout editor's "Layout" and "Mobile fallback" lists show readable names ("Filmstrip reel", not
  `filmstrip-reel`).

Only the cards near the screen build their preview (within one screen above and below), so a long grid stays light;
at most 8 cards animate at once.

## Add a layout

1. Make a folder `frontend/src/features/scenes/layouts/<id>/` with `index.tsx` (default export, gets
   `SceneLayoutProps`: the world shell's props plus `params` with defaults filled in, and `paused`) and `params.ts`
   (`layoutParams({ ...own keys })` and `<ID>_DEFAULTS`). Keyboard: Tab to the photos, arrows to move, Enter opens the
   photo. Give it a reduced-motion version and lazy images with explicit sizes.
2. Register it in `ENTRIES` (`registry.ts`) with `sceneEntry(...)`, add its id to `LAYOUT_KINDS` (`schema.ts`), and give
   it a label, a hint and a group in `catalog.ts` (the admin pickers).
3. On the server: the layout enum in `com.ourstory.admin.SceneDefinitions`, `scene-vocabulary.json` in
   `backend/src/test/resources/`, and a built-in JSON in `resources/scenes/layouts/`. `builtinParams.test.ts` pins the
   built-in's params to `<ID>_DEFAULTS`.
4. `npx vitest run src/features/scenes` checks the registry, the schemas and the vocabulary against the server's.
