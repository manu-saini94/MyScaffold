# Moving to production

How your site keeps its data, what the config export carries, and the two ways to set up the real server.
Every name and path below is taken from the code (`application.yml`, `OurStoryProperties`, `FileSystemMediaStorage`,
`ConfigTransferService`, `compose.yaml`, `Dockerfile`).

## Where your data lives

Everything you make in the admin lives in ONE folder: the data folder. The server finds it through the environment
variable `OURSTORY_DATA_DIR`.

- Not set: `./data`, next to wherever the server was started. On your computer that is `backend/data/`.
- Docker (`Dockerfile`, `compose.yaml`): `/data` inside the container, kept in the named volume `our-story-data`.

Inside it there are three things:

| Path | What it is |
|---|---|
| `<data folder>/db/` | The database: one H2 file, `ourstory.mv.db` (the address is `jdbc:h2:file:${OURSTORY_DATA_DIR}/db/ourstory`). |
| `<data folder>/media/` | The photo files: one folder per photo, `media/<photo id>/thumb.jpg`, `medium.jpg` and `full.jpg`. |
| `<data folder>/videos/` | Your uploaded video wallpapers: `videos/<video id>.mp4` and its poster, `<video id>.poster.jpg` (or `.png`). Created with the first upload. |

The database holds:
- the chapters (worlds);
- the moments: captions, dates, places, favourites, and which photo each one shows;
- the letters;
- the photo records (size, date taken, placeholder colours; the pictures themselves are in `media/`);
- the video wallpaper records (name, size, length, tones; the videos themselves are in `videos/`);
- your settings: the site title, tagline, names, special date, the nicknames, the home photos, and the question
  switch;
- the unlock question and the answers, stored hashed;
- your own themes and layouts;
- the import history.

The database, `media/` and `videos/` belong together. A moment points at a photo by its id, so a database without its
`media/` folder shows empty frames, and photos without the database are just files. The same goes for a theme or
chapter whose wallpaper is one of your videos: without `videos/` it shows the plain page colour. Unlike photos, a
video cannot be fetched again from Google: the copy in `videos/` is the only one on the server.

### Not in the data folder

- The built-in themes and layouts ship inside the app. They are written into the database again on every start, so
  they always match the app version.
- The bundled songs ship inside the app too.
- Your secrets live in the environment variables (`.env` or the server's settings), never in the data folder:
  - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`;
  - `ALLOWED_EMAILS` and `ADMIN_EMAILS`;
  - `VIEWER_COOKIE_SECRET`;
  - the first-start `OURSTORY_UNLOCK_QUESTION` and `OURSTORY_UNLOCK_ANSWERS`.
- Sign-ins are kept in the server's memory. After a restart everyone signs in again, and the Google Photos connection
  is made again from the admin. Nothing is lost by that.

## What the config export carries, and what it does not

The server has two admin-only addresses for it:
- `GET /api/admin/config/export` downloads `ourstory-config.json`. Signed in as the admin, you can open
  `https://YOUR-DOMAIN/api/admin/config/export` in the browser.
- `POST /api/admin/config/import` reads one back (add `?dryRun=true` to check a file without writing anything).

There is no button for either in the admin screens yet. The import cannot be done from the browser's address bar:
it needs the admin's sign-in and its CSRF token, which a button would send.

**It carries** (`ConfigTransferDtos.ConfigBundle`):
- your own themes (not the built-ins);
- your own layouts (not the built-ins);
- for every chapter, its six look settings, matched by the chapter's slug (its web address name): theme, layout,
  transition, transition length, transition easing and wallpaper. A wallpaper that is one of your videos travels only
  as its reference (`video:<id>`); importing it on a server that does not have that video is refused.

**It does not carry:**
- photo files;
- video wallpaper files (they are files like photos: copy the data folder to move them);
- moments (captions, dates, places);
- letters;
- the chapters themselves: their titles, texts, music, order, cover, unlock date and published state;
- your settings (site title, names, special date, nicknames, home photos);
- the unlock question and answers;
- the built-in themes and layouts (they come with the app).

Import only ever adds or updates. It never deletes, and it never changes a built-in. It checks the whole file first
and refuses ALL of it, with every problem listed, when any of these is true (`ConfigTransferService`,
`ConfigTransferDtos`):
- the file is not an `ourstory-config` file of version 1, or a list is missing or too long (at most 200 themes, 200
  layouts, 500 chapters);
- an id, name or slug is malformed (ids and slugs are kebab-case: `a-z`, `0-9`, hyphens), or a transition, its length
  or its easing is not one the app knows;
- the same theme id, layout id or chapter slug appears twice in the file;
- a theme or layout uses a built-in's id (built-ins cannot be imported);
- a `basedOn` names something that is not a built-in;
- a theme or layout definition breaks the scene rules (an unknown layout, a bad colour, a param out of bounds, an
  unknown field, and so on);
- a theme is unreadable: in light or dark mode no text colour reaches the AA contrast on every one of its backgrounds;
- a theme's background names a photo that is not in the target's library;
- a chapter's slug does not exist on the target;
- a chapter names a theme or layout that is neither in the file nor on the target.

What an import does to the chapters it lists:
- it sets all five look settings from the file, so an empty one clears it: `"themeId": null` removes the chapter's
  theme, `"layoutId": null` its scene layout, and so on;
- it also sets each chapter's older "Layout" setting (the one locked in the chapter editor while a scene layout is
  chosen) to match its scene layout, when that layout is one of the six original kinds. Every chapter already on an
  imported layout gets the same treatment. With any other kind, or no scene layout, that setting stays as it was.

So the config file is for moving your *look* between two sites that already hold the same chapters and photos. It is
not a way to move the content.

## Two ways to set up production

### Way 1: copy the whole data folder once

Best when you have already built everything on your computer.

1. Stop the server on your computer, so the database file is complete. A copy taken while it runs can be broken.
2. Copy the whole data folder (`backend/data/`, with `db/`, `media/` and `videos/`) to the production server. With
   Docker, put it into the `our-story-data` volume, so it ends up as `/data/db`, `/data/media` and `/data/videos`.
3. On production, set the environment variables. Use the SAME `VIEWER_COOKIE_SECRET` as on your computer. The unlock
   answers are stored mixed with that secret, so with a different secret nobody can answer the question. If you do
   change it, start once with `OURSTORY_UNLOCK_FORCE_RESET=true` together with the question and answers (or set them
   again in the admin settings), then remove the flag.
4. Start the server. It upgrades the database to the app's version by itself (Flyway) and refreshes the built-ins.
5. In the admin, connect Google Photos again (only needed for new imports; the copied photos already work).

Use the same app version or a newer one on production. Never run an older app on a database a newer one has opened.

### Way 2: set it up directly on production

Best when there is little on your computer worth keeping.

1. Start production with an empty data folder and its environment variables. The first start creates the database,
   the built-ins, and the unlock question from `OURSTORY_UNLOCK_QUESTION` / `OURSTORY_UNLOCK_ANSWERS`.
2. In the production admin, import your photos from Google Photos, then make the chapters, moments and letters.
3. Optional: if you designed your own themes and layouts on your computer, export the config there and import it on
   production (see above: the import has no admin button yet). Do it once the chapters exist on production with the
   same slugs, and once any photo a theme background uses is in production's library. Video wallpapers are uploaded
   again in the production admin (they get new ids there), then chosen again. Until then, making the few themes and
   layouts again in the production admin is the plain way.

## It is a one-time job

Whichever way you choose, you do it once per server. After that the data folder is the site:
- a restart keeps everything;
- a new app version keeps everything (the database is upgraded in place on start);
- a new Docker image keeps everything, as long as the same `our-story-data` volume (or the same `OURSTORY_DATA_DIR`
  folder) is attached.

The only way to lose it is to delete or replace that folder or volume. Do not run `docker compose down -v`: the `-v`
deletes the volume.

## Backups

Back up the whole data folder, with the server stopped:

```bash
docker compose stop
docker run --rm -v our-story-data:/data -v "$PWD":/backup alpine tar czf /backup/our-story-data.tgz -C /data .
docker compose start
```

Without Docker: stop the server, then copy or zip the data folder (`db/`, `media/` and `videos/` together).

- Keep a few dated copies, and at least one away from the server.
- To restore: stop the server, put the archive's contents back into the data folder (or the volume), start it again.
- The database matters most. Photos can be imported again from Google Photos; your captions, dates, letters and
  chapters exist only in the database, and your uploaded videos only in `videos/`.
- A reverse proxy in front of the server must let the video upload through: it is up to 50 MB (for nginx,
  `client_max_body_size 51m;` on the site). Every other request stays small.
- The config export is a small extra, not a backup: it holds the look of your chapters, not their content.
- Keep a copy of your environment variables somewhere safe as well, above all `VIEWER_COOKIE_SECRET` (see Way 1,
  step 3).
