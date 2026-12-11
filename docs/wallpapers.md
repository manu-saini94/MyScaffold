# Live wallpapers

A live wallpaper is a moving background the app draws itself, behind a chapter's photos and words (or a short video
the admin uploads: see "Your own videos"). A drawn one has three parts:

- a **wash**: three colours per mode (top, centre and bottom of the page);
- a **border frame** on all four edges: hand-drawn flowers, leaves and keepsakes in the corners, a trail along each
  edge, small sprays from the sides and pieces hanging from the top;
- a **falling layer**: petals, snow, lanterns, bubbles or motes drifting across.

The middle of the page stays clear for the gallery: the side sprays and the hanging pieces show only on screens 1100
px and wider, and the falling layer fades to a faint trace over the content column. Nothing is loaded from anywhere: the art is drawn in code, the
colours are fixed in the app, and each wallpaper is its own small download (500 B to 1 KB gzipped, plus a shared
3 KB kit), fetched only when a chapter shows it.

## The 15

| id | Name | Border | Falling |
|---|---|---|---|
| `rose-garden` | Rose garden | red roses and leaves, as on the landing page; bouquets rise at the bottom | curled rose petals |
| `blush-peony` | Blush peony | peonies | pink petals |
| `sakura-spring` | Sakura spring | cherry branches in blossom | sakura petals and blossoms |
| `lavender-field` | Lavender field | lavender sprigs and tied bunches | lilac florets |
| `golden-marigold` | Golden marigold | marigold garlands (toran) | marigold petals |
| `jasmine-night` | Jasmine night | jasmine vine and gajra strings | small white flowers and fireflies |
| `autumn-maple` | Autumn maple | maple branches | turning leaves |
| `winter-rose` | Winter rose | frosted roses | snow |
| `starry-vines` | Starry vines | dark ivy with star flowers | twinkling stars |
| `lantern-festival` | Lantern festival | hanging paper lanterns and plum blossom | sky lanterns |
| `ocean-bloom` | Ocean bloom | coral, seaweed, shells and starfish | bubbles |
| `love-letters` | Love letters | ribbons, sealed letters and wax seals | small hearts |
| `sunflower-meadow` | Sunflower meadow | sunflowers | pollen motes |
| `lotus-pond` | Lotus pond | lotus flowers and pads, willow fronds | ripples and petals |
| `moonlit-lilies` | Moonlit lilies | white lilies | glowing dust |

Each has a light and a dark look. The site's own text colours read on every wash at WCAG AA (4.5:1), and a test keeps
it that way (`features/scenes/wallpapers/catalog.test.ts`).

## Where a wallpaper can go

- **On a theme:** the "Live wallpaper" background type in the theme editor, with one wallpaper per mode (a picker with
  small moving previews). In JSON: `"background": {"type": "live", "value": {"light": "rose-garden", "dark":
  "jasmine-night"}}`. A live background replaces the theme's ambient layer (the wallpaper has its own falling layer).
- **On a chapter:** the "Wallpaper" choice in the chapter editor. It overrides the chapter's theme background in both
  modes. Without a theme, the chapter keeps the plain site look and the wallpaper is drawn behind it.

The contrast check counts the wallpaper's wash as background tones (`docs/themes.md`); the frame and the falling
layer are not checked, which is why they keep to the edges and fade over the words. A chapter whose theme cannot be
read on its wallpaper, not even in black or white, cannot be saved (`422 unreadable-palette`), and neither can a
change to a theme (or an import) that would make one of its wallpapered chapters unreadable.

Viewers see the wallpaper on an open chapter and on a locked chapter's teaser alike: it is the app's own drawing and
shows nothing private. The chapter's `wallpaper` field travels in config export and import. A file exported before
wallpapers existed has no `wallpaper` key, and importing it clears the wallpaper of every chapter it lists (as any
missing chapter setting is cleared).

## Frames

A theme or a chapter may also pick a **frame**: the 4-edge border of any of the 15, on its own, over whatever is
behind (a video, another wallpaper, a gradient, a photo, the plain look) and under the words. The chapter's frame
wins over the theme's, and a chapter may choose **No frame** to take the theme's off (leaving its frame unset keeps
the theme's). Over a drawn wallpaper a frame takes the place of that wallpaper's own border; the falling layer stays.
"No frame" does not strip a drawn wallpaper's own border: that is part of the wallpaper. A frame brings nothing that
falls. It holds still under reduced motion and on a phone or slow device.

## Particles over a video

Off by default. A theme has the switch ("Let particles fall over a video wallpaper"), and a chapter may follow it, or
turn it on or off for itself. What falls is the theme's own particle layer, in its colours and amount; where the theme's
layer is not particles (aurora, clouds, none) or the chapter has no theme, rose petals. It is drawn like a wallpaper's
falling layer: faint across the content column, held during a transition. Nothing falls under "reduce motion", on a
phone, tablet, 4-core or data-saver device, or over a drawn wallpaper (which has its own).

## Your own videos

Besides the 15 drawn wallpapers, the admin can upload a short MP4 and use it the same way, on a theme or on a chapter
("Your videos" in both pickers, with "Upload or manage your videos" under them).

**What is accepted.** An MP4, or the QuickTime .MOV an iPhone records, with H.264 video, at most 60 seconds, 1920x1080
(either way round) and 50 MB. Both get the same checks and the same clean-up, and both are served as `video/mp4`.
iPhones record HEVC (H.265) by default, which not every browser plays: such a file is refused with the hint to set
Settings > Camera > Formats to "Most Compatible" (then film again), or to export it as "Most Compatible". Fragmented
files, files without a picture track or with two picture tracks are refused too. The `qt  ` brand (iPhone .MOV files)
is accepted. The kept sound formats are AAC (`mp4a`) and the plain PCM forms QuickTime writes (`lpcm`, `sowt`, `twos`).
At most one picture track and two sound tracks are kept, and the tracks together (kept and wiped) may declare at most
2,000,000 samples; a file over either limit is refused.

**iPhone metadata tracks.** iPhone clips usually carry one or more timed-metadata tracks (`mebx`) next to the picture,
sometimes with the location in them. Such a clip is accepted: every track that is neither picture nor sound is wiped.
Its samples are zeroed where they lie in the picture data (each one checked to lie inside it and clear of the picture
and sound samples; a file where they do not is refused), and the track itself becomes a zeroed `free` box.

**Sound.** A sound track is allowed, but it stays inside the file: the video always plays muted and the sound is never
played, only downloaded with the rest. Exporting without sound makes the file smaller.

**Privacy.** Phones write where and when a video was filmed into the file. Before a video is kept, the server keeps
only what is needed to play it, by allowlist: at the top `ftyp`, `moov` and `mdat`; in the movie its headers, edit
list, track references, media handler and sample tables; in each sample entry its codec boxes. Every other box (the
`udta` with its `©xyz` location, `meta` with the Apple location keys, `uuid` XMP, `loci`, and the `free`, `skip` and
`wide` padding that may still hold old metadata) is renamed `free` and filled with zeros at the same size, so nothing
else in the file moves. The creation and modification times are zeroed. Then the server reads the file again and
refuses it if anything of that is left, or a location key name anywhere outside the picture data. The file is never
re-encoded. Its name on disk is the server's own id, never the uploaded file's name. The poster is stripped like a
photo.

One limit: the picture and sound samples in `mdat` are never changed (only a metadata track's samples are zeroed).
Phones keep location in the boxes above and in metadata tracks, not in the picture stream, but some camcorders and
dash cams print or embed location inside the picture stream itself; such a file keeps it. Export those through a phone
or an editor first.

More known limits: bytes in `mdat` that no wiped track points to, and SEI user-data inside the H.264 samples, are not
scrubbed. QuickTime `wave` boxes inside a sound entry are kept. A browser may keep a private cached copy of a video for
up to a year, so a copy already fetched can outlive the moment its chapter is locked. The in-use check and the row
delete when removing a video are not atomic; with a single admin that race is accepted.

**Poster and tones.** Right after the upload, the admin's browser plays the first frame from the server, draws it on a
canvas, samples the colour of its top, middle and bottom thirds, and sends the frame (JPEG) with those three tones. Only
then can the video be chosen. If that step fails, "Make the poster again" in the list repeats it.

**Readable text.** A soft veil of the page colour always lies behind the content column. For a chapter with a theme,
the video shows through it at 45%, and the contrast check counts the video's tones at that strength (the engine picks
text colours that read on them; a theme that cannot be read even in black or white is refused, as with a drawn
wallpaper). For a chapter without a theme the veil is denser (the video shows at 18%), because the site's own text
colours are fixed; at that strength they read on any video, black or white (pinned by `videos.test.ts`). Beside the
column the video shows in full.

**Playing.** `<video muted autoplay loop playsinline preload="metadata">` from our own origin (no blob: URLs, no
MediaSource). It pauses in a hidden tab and while the chapter is leaving in a transition, never while the page scrolls.
Under "reduce motion", on phones, tablets, 4-core devices and with the data saver on, only the poster shows (the video
is never downloaded there).

**Who sees it.** Viewers get the video and its poster only while a published chapter that is open shows it (its own
wallpaper, or its theme's live background when the chapter has no wallpaper of its own, which would replace it). A locked chapter never does: its teaser shows the palette colour instead
of a theme's video, and a video chosen as the chapter's own wallpaper is not sent at all.

**One at a time.** One upload runs at a time (a second one is told to wait, `409`), so the free-space check before an
upload cannot be overshot; temporary files a stopped server left behind are deleted at the next start.

**Deleting.** A video in use by a theme or a chapter cannot be deleted (409, naming them); choose another wallpaper
there first.

**Files, export, backups.** Videos are files in `{OURSTORY_DATA_DIR}/videos/` (the video and its poster), with a row
in the database. Like photos, they are not part of the config export: an export carries only the reference
(`video:<id>`), and an import refuses a reference to a video this server does not have. Moving to another server means
copying the data folder (`docs/moving-to-production.md`).

## Speed and calm

A wallpaper is light by design. The knobs, all on by default:

| What | Why |
|---|---|
| Each piece of the frame is drawn once and shown as an image (inline SVG data, no request) | Thousands of SVG nodes no longer repaint with every frame. |
| Only the four corner clusters sway; the trails, sprays and hangs hold still | Fewer moving layers. |
| The falling layer paints at most 30 frames a second, at a pixel ratio of 1 at most | Slow drift looks the same and costs half. |
| Its particles are drawn in batches: one path per colour and opacity step | A frame costs a handful of canvas calls, however many particles. |
| The corner sway and the falling layer hold where they are while the chapter is leaving in a transition and in a hidden tab; scrolling does not hold them | Transitions get the whole frame. |
| On a phone, tablet, 4-core or data-saver device there is no falling layer at all | The frame and the wash carry the wallpaper there. |
| Under "reduce motion", and in an admin preview waiting for a live slot, the corners do not sway and the falling layer is one still frame (checked in a browser, not only in tests) | As the rest of the site. |

Measured on the built preview (`features/scenes/wallpapers/dev/preview.html`) with the CPU slowed 4x: every wallpaper
at 60 frames a second at 1440 px and at 390 px, the same as the page without a wallpaper.

## For developers

- The list and colours: `frontend/src/features/scenes/wallpapers/catalog.ts` (`WALLPAPER_IDS`, `WALLPAPERS`,
  `wallpaperTones`). The server keeps its own copy of the ids and washes (`SceneDefinitions.WallpaperId`), pinned to
  the frontend by `scene-vocabulary.json` and `contrast-parity.json`.
- The drawing: `<LiveWallpaper id mode still? />`, `<WallpaperScope>` (a plain chapter), `art/<id>.tsx` per
  wallpaper, `art/kit/*` for the shared motifs, the particle kinds in `ambient/wallpaperSprites.ts`.
- Adding a wallpaper: a new id in the catalogue, an art module, the registry entry, the Java enum, a new Flyway
  migration widening the `ck_world_wallpaper` CHECK, and the fixtures (the parity tests fail until all agree).
- Videos: `video:<ULID>` is a wallpaper reference wherever a drawn id may go (`WallpaperRef` in Java,
  `features/scenes/wallpapers/videos.ts` in TypeScript). Server: `com.ourstory.video` (`Mp4Inspector` the check and
  clean-up, `VideoStorage`, `VideoService`, `AdminVideoController`, `VideoMediaController` with byte ranges,
  `VideoAccessPolicy`), table `wallpaper_video` (V14). Client: `VideoWallpaper.tsx`, the admin's
  `VideoWallpapers.tsx`, `videoUpload.ts` (the upload with progress) and `posterCapture.ts`. Test clips are written by
  `Mp4Builder` (backend tests; a real H.264 file without an encoder), and `video/tiny-h264.mp4` is the one the browser
  test plays.
- The dev preview: run Vite and open `/src/features/scenes/wallpapers/dev/preview.html?id=rose-garden&mode=dark`.
