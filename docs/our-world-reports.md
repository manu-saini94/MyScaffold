# Our World: phase reports

The newest report is at the end. Nothing in these phases is committed: every change sits uncommitted in the working
tree on top of 7656db1. No real email address appears anywhere (a `git grep` over tracked and untracked files is
clean).

## Phase 3b: fonts by area, themed text colours, admin pickers (2026-10-25)

**What you see**
- Admin: back to Inter (text) and Fraunces (headings), at the sizes the admin had before the script.
- Sign-in and the site: running text in Great Vibes, headings in the bolder Alex Brush.
- Inside a chapter, the text follows the chapter's theme in light and in dark. That covers body text, muted text,
  headings, links, buttons, cards, and the letter dialog and photo viewer opened from the chapter.
- Every one of the 20 built-in themes passes WCAG AA in both modes, for body, muted, link, button and heading text.
  No palette was changed. Where a theme's own accent was too faint for text (mostly light mode), the engine darkens
  that one colour only as far as it needs. Dark-mode headings keep the exact theme colours.
- The chapter editor has pickers for:
  - the theme (with light and dark swatches, plus "None");
  - the layout (the ones not built yet are greyed out as "coming soon");
  - the transition, its duration and its easing.
- While a scene layout is chosen, the old Layout dropdown is locked, so the two can never disagree.

**Checks:** 1156 frontend tests pass, and tsc and eslint are clean. 591 backend tests pass (1 skipped). Legolas
reviewed it twice; the first review's findings are all fixed, and the second review approved it.

**Screenshots:** `frontend/screenshots/our-world-p3b/` (git-ignored).

**Your call later**
- In a few light themes (Golden Hour, Paper Hearts, Ocean Sunset) the darkened headings lean brown. They could be
  darkened toward black instead, which keeps more of the hue. Say if you prefer that.

**Not verified**
- Safari and Firefox.
- Real phones.
- The login button still wraps onto two lines at 390px wide.

## Phase 4: layouts (2026-10-28)

**What you see**
- All 21 layouts can be picked in the chapter editor, and none says "coming soon" any more.
  - The 15 new ones: netflix-rows, masonry, timeline, ken-burns, card-stack, bento, magazine, scrapbook,
    coverflow, letterbox, split-story, parallax-scroll, heart-mosaic, map-journey and orbit.
  - The 6 existing ones are unchanged.
- A chapter draws the layout chosen in its "Scene layout" picker. Chapters that never had one look exactly as
  before.
- On phones, a layout that names a phone fallback uses it, for example coverflow becomes a swipe row.
- Every layout works from the keyboard: Tab to the photos, arrows to move, Enter to open the photo.
- Every layout has a reduced-motion version.
- Anything that moves by itself has a pause button and stops while a photo is open: ken-burns, letterbox, orbit.
- **map-journey:** draws the trip from each moment's latitude and longitude on a map drawn inside the app. No map
  service is contacted. Moments without coordinates go in an "Elsewhere" strip. A chapter with fewer than 2 places
  shows the timeline instead.
- **heart-mosaic:** needs at least 8 photos; with fewer it shows masonry.

**Privacy changes**
- Viewers receive photo locations rounded to about 1 km. You, in the admin, keep the exact values.
- New photo imports are stripped of hidden photo metadata (GPS/EXIF, XMP and IPTC) before they are saved. Until now
  that relied on Google removing location itself.
- Photos already imported are not touched. To clean them, start the backend once with
  `OURSTORY_MEDIA_STRIP_EXISTING_ON_STARTUP=true` and read the log line, then turn it off again. It only rewrites a
  file when the cleaned copy decodes to the same picture size. It has never been run on your real photos.
- The place field in the moment editor now says "Shown to viewers as written: avoid exact addresses".
- The startup log no longer claims the site is closed when no unlock question is set. It now says truthfully that
  any allowlisted Google viewer can read the site.

**Behind the scenes**
- Migration V10 brings each chapter's old layout setting in line with its scene layout. The server keeps them in
  step from now on.

**Checks**
- Frontend: 1367 tests pass, and tsc and eslint are clean.
- Backend: 611 tests pass (1 skipped).
- Legolas reviewed four rounds and every finding was fixed. Boromir audited where locations could leak and how far an
  anonymous visitor gets: no one who is not signed in reaches any content, with the question gate on or off.

**Screenshots:** `frontend/screenshots/our-world-p4a/`, `p4b/` and `p4c/`.

**Accepted as is**
- The browser keeps a photo it has seen for up to a year, even after its chapter is re-locked.

**Not verified**
- Real phones (swipe and drag), Safari and Firefox, and a screen reader.
- The cleaner has only been tested on generated files, not real camera photos (including Ultra HDR and Motion
  Photos, whose extra image data is dropped on purpose).

## Phase 5: chapter-to-chapter transitions (2026-10-29)

**What you see**
- Going to the next chapter plays a transition instead of reloading the page, and the theme's colours change in step
  with it.
- **11 transitions** are available in the chapter editor:
  - from before: crossfade, color-morph, portal, typewriter;
  - new: match-cut, letter-reveal, zoom-through, shutter, liquid-wipe, bloom, film-burn.
- **Coming in Phase 7:** five more show as "coming soon" and play a crossfade for now (particle-dissolve,
  camera-parallax, svg-morph, page-turn, magnetic-cursor).
- **Which transition plays:**
  - The chapter's own choice is used first, then its theme's default, then a crossfade. The same order applies to
    length and easing.
  - With "reduce motion" switched on, it is always a short crossfade.
- **Loading:** the next chapter's first five photos load before the transition starts, waiting at most 2.5 s.
- **Back and forward:** the browser buttons work. Clicking again mid-transition settles cleanly on the newest chapter.
- **Closing:** shrinks back into the circle of the chapter you are on, not the one you entered from.
- **After a transition:**
  - keyboard focus lands on the new chapter's title;
  - screen readers hear the title once;
  - the old chapter's slideshow or orbit stops moving while it is being replaced.
- **Lighter on low-end devices:** zoom-through skips its blur on phones, low-power devices and data-saver mode.

**Checks**
- Frontend: 1504 tests pass (I re-ran these myself), and tsc and eslint are clean.
- Backend: 612 tests pass (1 skipped).
- Legolas reviewed twice; every finding is fixed. Two small items are left for Phase 6: a test for the scroll hold
  during a transition, and a cleanup edge case if a transition fails to start.

**Screenshots:** `frontend/screenshots/our-world-p5/`, one frame from the middle of each transition.

**Not verified**
- Smoothness on a real Android phone. Letter-reveal and zoom-through are the heaviest.
- Safari and Firefox.
- What a screen reader actually announces.

## Phase 6: the admin for themes, layouts and previews (2026-10-29)

**What you see**
- The admin tab "Worlds" is now **Chapters**. Only the label changed: the addresses stay the same.
- **Themes**: a card for every theme, each showing a small live chapter in light and in dark.
  - Every card shows its theme's text, buttons and cards in light and dark. Only the cards on screen animate their
    ambient effects, at most eight cards at once; the rest wait, still.
  - On a built-in theme: **Duplicate** (makes your own copy and opens it).
  - On your own theme: **Edit**, **Reset** (back to the built-in it came from) and **Delete**.
  - Reset and Delete ask first. Delete is refused while a chapter uses the theme, and the card names those chapters.
- **Theme editor**:
  - colour pickers for the light and dark palettes;
  - the background (solid, gradient with stops, or a photo from your library);
  - the ambient layer with density, speed, colour and its own knobs;
  - each overlay effect with its strength;
  - heading font and weight, cursor, motion and the default transition;
  - the theme song;
  - "Advanced JSON", which stays in step with the form. Mistakes are listed under it, and the form waits until they
    are fixed.
- **Contrast check**: for both modes, every text colour (text, muted text, link, button text, both heading colours)
  against every background it sits on, with the ratio. Right beside each colour it says whether the engine kept it,
  nudged it or replaced it. Before a save that includes adjusted colours, you see the list and choose "Save anyway"
  or "Keep editing". The server runs the same check.
  - One hard rule: a palette where no text colour can be read in some mode cannot be saved. The editor disables
    Save, and the server refuses it, in an import too.
- A colour with transparency keeps it when you pick a new colour, and the field says so.
- **Layouts**: the same cards and actions. The editor offers each layout's own settings with sliders, lists and
  switches, plus the phone layout and the Advanced JSON.
- **Preview**: a chapter drawn with your own library photos, light and dark side by side (or one of them), with
  **Play transition**. Without a theme, the light and dark panes show the site's own light and dark look. It is in
  the theme editor, the layout editor and, as "Preview this chapter", the chapter editor.
- **/playground** (admin only, also linked in the admin bar): any transition from any theme and layout to any other.
  It replaces the old developer page; the old address sends you here.

**Privacy**
- A theme's song can only be one of the app's own songs. Typed-in web links are no longer possible for themes, so
  playing a theme can never contact another site. Chapter music is unchanged.
- No song is bundled yet, so the song list shows "No song".
- Theme songs saved earlier as web links are removed by a database update (V11).
- The playground and its data are open to your admin account only, on the server as well as in the app, however
  the address is capitalised (/Playground included).

**Fixed on the way**
- A rare colour format (`rgba` written without its last number) could break the colour maths. It now reads correctly.
- From Phase 5: the page could stay frozen if a transition failed to start; one shared photo request could be cut
  off; a check for older browsers was added.

**Checks**
- Legolas and Boromir reviewed it (approved with concerns); every point they raised is fixed.
- Frontend: 1581 tests pass (1504 before), and tsc and eslint are clean.
- Backend: 638 tests pass, 1 skipped (612 before).

**Screenshots:** `frontend/screenshots/our-world-p6/`.

**Your call**
- A chapter's own music may still be a web link (https), so playing that chapter contacts the site the song is on
  (the security policy allows audio from https sites for this reason). Themes can no longer do this. Keep it for
  chapters, or limit chapter music to the app's own songs too?

**Not verified**
- Real phones, Safari and Firefox, and a screen reader.
- Smoothness with eight animated cards on a mid-range Android phone.

## Music fix: the songs play again (2026-10-30)

**What was wrong**
- Since the songs went back to `frontend/mp3/`, the app served no song at all: the song list was empty and nothing
  answered at `/assets/music/`.
- The links pasted into chapters were `github.com/.../blob/...` addresses. Those open a GitHub web page, not the
  song, so the player had nothing it could play and stayed silent.

**What you see now**
- Your songs stay in `frontend/mp3/` with their own names. The app plays them from its own address
  (`/assets/music/<name>.mp3`) while you develop and in the finished app.
  Bundled songs never contact an outside site.
- Admin, chapter: the Music field is a list of the songs. "Another link (https)" still lets you paste a link to an
  audio file. A GitHub link is refused, with a note that a GitHub page is not an audio file.
- Admin, theme: the Song list now shows the songs.
- If a song cannot be loaded, the ♪ button says "Song unavailable" instead of disappearing. When the browser blocks
  sound until you tap, "Tap for music ♪" still shows, and a tap starts the song.
- To add a song, put the mp3 in `frontend/mp3/` and restart the app. Its address is the file name in lower case,
  with spaces and signs turned into hyphens.

**The songs**
| Song in the list | Address |
| --- | --- |
| Ed Patrick - Eyes On YOu | `/assets/music/ed-patrick-eyes-on-you.mp3` |
| Ed Sheeran - Tenerife Sea | `/assets/music/ed-sheeran-tenerife-sea.mp3` |
| kadhalar dhinam bgm | `/assets/music/kadhalar-dhinam-bgm.mp3` |
| kadhalar dhinam theme | `/assets/music/kadhalar-dhinam-theme.mp3` |
| Lord Huron - The Night We Met | `/assets/music/lord-huron-the-night-we-met.mp3` |
| Tori Harper - After Dark | `/assets/music/tori-harper-after-dark.mp3` |

`kadhalar_dhinam_bgm (1).mp3` is an exact copy of `kadhalar_dhinam_bgm.mp3`, so it is listed once. The file itself is
untouched.

**Your old GitHub links**
- A database update (V12) runs once on the next start. A chapter whose music was a GitHub link (a `blob` page or a
  `raw.githubusercontent.com` file) to one of these songs now plays the app's own copy of that song. A link to the
  copy `(1)` plays `kadhalar dhinam bgm`.
- Any other GitHub link is cleared, because it never played. That chapter then plays its theme's song, if the theme
  has one. Pick a song again in the admin if you want one.
- Other https links are left as they were.

**Legal note (for you to decide)**
- The repository is public and holds commercial songs (Ed Sheeran, Lord Huron and others) in `frontend/mp3/`. Anyone
  can download them from GitHub. The finished app also plays them to anyone who knows the address, because
  `/assets/` needs no sign-in. Consider making the repository private, or keeping the songs out of git and adding
  them only on the machine that builds the app. Nothing about git was changed in this fix.

**Checks**
- Frontend: all tests pass, and tsc and eslint are clean (counts in the build report).
- Backend: all tests pass, including new checks that the finished app serves songs as audio with seeking support.
- Tested in a browser: a chapter with a bundled song loaded it from the app (`206 audio/mpeg`), played it, and made
  no outside request. A missing song showed "Song unavailable".

**Not verified**
- Real phones, Safari and Firefox.

## Phase 7: the last five transitions, a speed check and the guides (2026-10-30)

**What you see**
- **All 16 transitions** can be picked in the chapter editor, in a theme's "Default transition" and in /playground.
  None says "coming soon" any more. The five new ones:
  - **particle-dissolve**: the photo you were looking at crumbles into small pieces, nearest the card you clicked
    first, while the next chapter fades in beneath.
  - **camera-parallax**: a camera move down; the next chapter rises from below, and its background lags behind the
    photos, so the two chapters read as one long scene.
  - **svg-morph**: the next chapter shows through a heart that turns into a star, then a moon, as it grows to fill the
    screen.
  - **page-turn**: the screen turns over like a book page down the middle.
  - **magnetic-cursor**: the next chapter grows out of a point that follows your mouse like a magnet. On a phone or
    tablet it grows from the photo you tapped, without following.
- These five load only the first time they are about to play (each is a small separate file, under 2 KB). The app
  waits for that file once, at most 2.5 s, before the next chapter appears. If it cannot be loaded by then, the
  crossfade plays at once, and the next transition tries the file again.
- The admin's transition lists now show names ("Page turn", "SVG morph") instead of ids, in the chapter editor, the
  theme editor and the playground.
- With "reduce motion" on, every transition is a short crossfade (240 ms), as before.
- On phones and slower devices the new ones do less: fewer pieces in the particle dissolve (1,200 instead of
  2,800), no shadows on the page turn, no depth layers in the camera move, no dimming or ring in the others.
- **Admin, Themes and Layouts tabs**: only the cards near the screen build their small preview now. A layouts page with
  42 cards went from 5,132 page elements and 364 images to 2,692 and 169, and it no longer grows with more cards.
- **New guides** in `docs/`:
  - `themes.md`: every field of a theme, the contrast rules, the theme songs, and how to duplicate and edit a theme;
  - `layouts.md`: all 21 layouts with their settings and phone layouts;
  - `transitions.md`: all 16 transitions, which one plays when, reduced motion, and how to add one.

**Performance numbers**
No real Android phone was available. I measured in Edge with the processor slowed down four times, which is roughly a
mid-range phone. Each figure is frames per second while the transition runs; 60 is perfect. The machine was shared
with another job, so single runs vary; the ranking held across runs.

| Transition | Desktop (1440) | Phone size (390, touch) |
|---|---|---|
| crossfade (for comparison) | 49 to 53 | 54 to 56 |
| letter-reveal | 31 to 40 | 33 to 43 |
| zoom-through | 42 | 48 to 51 |
| particle-dissolve | 40 to 55 | 52 to 54 |
| svg-morph | 43 to 49 | 53 to 56 |
| page-turn | 51 to 55 | 48 to 56 |
| camera-parallax | 55 | 55 |
| magnetic-cursor | 47 to 55 | 44 to 52 |

- Every transition has one slow frame at its start (about 70 to 380 ms), the crossfade too: that is the next chapter being
  drawn for the first time.
- **letter-reveal is the heaviest.** The title's letters are blown up to fill the screen, and redrawing them each
  frame is the cost. A smaller final size did not measurably help, so I left it as it is. If it stutters on her
  phone, pick another transition for that chapter.
- **Moving backgrounds**, with nothing else happening: monsoon-window, firefly-forest and aurora-night 49 to 60;
  starlit-portal 38 to 60; festival-of-lights 36 to 60 (the heaviest one).
- Every moving background stops drawing while the tab is hidden or the chapter is off screen. It also draws fewer
  pieces on phones, small screens and devices with 4 cores or fewer (checked: the canvases are drawn at a lower
  resolution on the phone profile).
- One thing I found and left alone: the gold glow that pulses on chapter titles makes the browser redo extra work on
  every frame. It did not drop frames in these tests, and removing it would change the look.
- **Download size** (compressed): first visit 169.6 KiB of script; a chapter page 221.9 KiB; the admin 291.9 KiB,
  8 KiB under the 300 KiB budget, so the admin has little room left.

**Fixed after review (Legolas, 2026-10-31)**
- A transition whose file was slow could wait twice (up to 5 s) and blink the next chapter before the crossfade. It
  now waits once, then plays at once.
- **page-turn**: the turning page now changes colour together with the chapter beneath it.
- **particle-dissolve** gives its drawing memory back as soon as it ends (iPhones limit it).
- The admin cards find their scroll box correctly when a row inside them scrolls sideways.

**How two effects were built (a change from the plan)**
- **camera-parallax** and **svg-morph** run on the browser's own animation clock (Web Animations), and svg-morph
  redraws its shape every frame from that clock, instead of the plan's motion library scroll hooks and shape
  animation. That keeps every effect on one clock, lets a click mid-transition stop it cleanly, lets the
  screenshots freeze it, and works in Safari, which cannot animate a shape's outline in CSS.

**Checks**
- Frontend: 1,733 of 1,733 tests pass in 148 files (re-run by Gandalf and by Legolas after the review fixes). tsc
  and eslint are clean. The easter-egg test that used to fail now and then on a busy machine was given more time
  and no longer does.
- Backend: not changed in this phase. A full run after all the work, music fix included: 644 pass, 1 skipped.
- Legolas reviewed it twice: the first review asked for changes, and the second approved them.
- Broken on purpose to prove the tests catch it: 34 of 34 deliberate faults were caught (19 by the first builder, 3
  for the card change, 12 for the review fixes), and every file was put back exactly as it was.
- After the review fixes: 936 tests in the transitions, scenes, admin pickers and playground pass; tsc and eslint are
  clean. The full run is left to the final check.
- No real email address appears anywhere in the project.

**Screenshots:** `frontend/screenshots/our-world-p7/` (git-ignored). One frame from the middle of each new transition,
the chapter editor's transition list and the playground, at 390 and 1440 wide, light and dark (28 pictures).

**Not verified**
- A real Android phone or iPhone; Safari and Firefox.
- What a screen reader says during and after the new transitions.
- The particle dissolve on a real camera photo: the tests used generated pictures.

## All phases done

Every phase of the plan is built. These choices are still yours:
- **Light-mode headings lean brown** in a few themes (Golden Hour, Paper Hearts, Ocean Sunset). They can be darkened
  toward black instead, which keeps less of the brown. Say which you prefer.
- **Chapter music**: keep allowing https links for a chapter's own song, or allow only the app's bundled songs (as
  themes already do), so playing a chapter never contacts another site.
- **Hidden photo data**: keep `OURSTORY_MEDIA_STRIP_EXISTING_ON_STARTUP` off unless you decide to clean the photos
  already imported. Before deciding, run `exiftool` on a few stored files to see what they still carry. New imports
  are cleaned either way.
- **Testing on real devices**: her phone, Safari, Firefox and a screen reader have not been tried. Those are the checks
  only you can do.

## Live wallpapers, more layouts, text alignment and your own videos (2026-11-14)

This round adds live wallpapers, four more chapter layouts, cleaner text alignment, and the option to use your own
videos as a background.

**Layouts.** There are now 25 chapter layouts, up from 21. The chapter editor's layout picker groups them by kind. Each
layout has a label and a small preview, so you can see it before you choose.

**Live wallpapers.** There are 15 of them. They are drawn in code, so nothing loads from outside the site:
- rose-garden, blush-peony, sakura-spring, lavender-field, golden-marigold
- jasmine-night, autumn-maple, winter-rose, starry-vines, lantern-festival
- ocean-bloom, love-letters, sunflower-meadow, lotus-pond, moonlit-lilies

A theme can use "Live wallpaper" as its background. A chapter can replace the theme's background with its own wallpaper.

Text stays readable. The server refuses a wallpaper and theme combination when the text on it would be hard to read.
This check also runs when a theme is edited, reset or imported. Wallpaper motion stops for anyone who has asked their
device for reduced motion.

**Speed.** Each wallpaper was measured with the processor slowed to a quarter of its speed, which imitates a slower
phone. At 1440 and 1024 pixels wide, every wallpaper held 60 frames per second (median). These measurements ran in
headless Chrome, a browser run by a test tool, without a real graphics card. A real phone may behave differently, so
check the feel on your own phone.

**Text alignment.**
- Titles and signatures are centred.
- Letter bodies are left-aligned at a comfortable line length.
- Captions sit centred under photos.
- Headings wrap in balanced lines.

**Your own videos.** The admin can upload an MP4 file to use as a live wallpaper.
- The video always plays muted and repeats in a loop.
- Only H.264 MP4 files are accepted. Videos recorded in HEVC on an iPhone are refused, and the message says to export
  the video as "Most Compatible" instead.
- The server removes location data (GPS) and device data from the file. It does this without re-encoding the video.
- Each video gets a still image, called a poster. Reduced motion, data saver and the readability check use the still
  image instead of the video.
- A locked chapter never shows or serves its video or poster.
- A video that is in use cannot be deleted. The message names the places that use it.
- Limits: a file size of 50 MB, a length of 60 seconds, a resolution of 1920x1080, and at most 2 sound tracks.

**Known limits.** These are also written in `docs/wallpapers.md`, under "Your own videos".
- Some unusual video encoders can hide data inside the picture itself, and the server does not clean that. Location
  data from a stock iPhone video is removed.
- A browser may keep a private copy of a video for up to a year after its chapter is locked.
- Deleting a video and checking that nothing uses it are two separate steps. With a single admin the gap cannot
  realistically be hit, so this was accepted.

**Reviews and fixes.**
- Legolas (code review) approved the work with concerns.
- Boromir (security review) found one real problem. A specially crafted video could have used up the server's memory.
  It is fixed with limits on sound tracks and on the total number of samples, and tests cover those limits exactly.
- Also fixed: a check that was too strict and could refuse some phone videos, a temporary file that was not removed, and
  a rename that ignored a video that was missing.
- New tests cover streaming a video to the browser in parts, and the theme reset check.

**Tests.** Frontend: 171 test files and 2031 tests pass. Backend: 748 tests pass, with 1 skipped.

**Owner decisions (2026-11-14).** These stay as they are now:
- The MP3 songs stay in the repository.
- Chapter music links stay as they are.
- Letters have no separate sign-off field. The sign-off is still found from the text, so a closing stanza without end
  punctuation may be centred.

**Not committed.** Nothing from this round is committed yet. You commit when you are ready.
