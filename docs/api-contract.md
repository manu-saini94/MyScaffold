# Our Story - HTTP API contract

Contract between the Spring Boot backend and the frontend. Everything here was checked against the code
(controllers, DTO records, `SecurityConfig`), not written from memory. All JSON is UTF-8. Instants are ISO-8601
UTC strings (`2027-02-13T18:30:00Z`), dates are `YYYY-MM-DD`.

The browser talks to ONE origin (the Vite dev server proxies `/api`, `/oauth2`, `/login` to the backend), so there
is no CORS configuration and cookies are same-site.

## 1. Conventions

### 1.1 Roles and access

| Caller | How they get it | Roles |
|---|---|---|
| Anonymous | no cookie | none |
| Viewer ("Anvi") | correct unlock answer sets the `os_viewer` cookie | `ROLE_VIEWER` |
| Admin ("Manu") | Google login (`/oauth2/authorization/google`), verified email equals `ADMIN_EMAIL` | `ROLE_ADMIN` (session cookie `JSESSIONID`) |

| Path | Anonymous | Viewer | Admin |
|---|---|---|---|
| `GET /api/auth/question`, `GET /api/auth/status`, `POST /api/auth/unlock`, `POST /api/auth/lock` | allowed | allowed | allowed |
| `/api/experience`, `/api/worlds/**`, `/api/media/**` | 401 | allowed | allowed |
| `/api/admin/**` | 401 | 403 | allowed |
| `GET`/`HEAD` `/playground`, `/playground/**` (the admin's transition playground, in any letter case; its data is `/api/admin/**`) | 401 | 403 | `200 index.html` |
| `/actuator/health`, `/oauth2/**`, `/login/**`, `/error`, static assets | allowed | allowed | allowed |
| `GET`/`HEAD` of an SPA route: extension-less path whose first segment is not `api`, `oauth2`, `login`, `logout`, `actuator`, `assets` or `error` (`/unlock`, `/who`, `/admin/**`, `/world/**`, `/story`, ...) | `200 index.html` (`no-cache`) | same | same |
| anything else | 401 (anonymous) / 403 | 403 | 403 |

An anonymous call to a protected path is a plain `401` (no redirect, no login page). Anything not listed is denied
by default. The SPA rule only serves the app shell: data still comes from `/api/**` under the rules above, and any
other method on an SPA route is denied.

### 1.2 CSRF (applies to EVERY POST, PUT, PATCH, DELETE on every path, no exemptions)

1. Make any GET first (the SPA calls `GET /api/auth/question`). The response sets the cookie `XSRF-TOKEN`
   (not HttpOnly, `SameSite=Lax`, `Path=/`).
2. Send every mutating request with the header `X-XSRF-TOKEN: <value of the XSRF-TOKEN cookie>` AND the
   cookie itself (browsers do this automatically).
3. Missing or wrong token: `403` (empty or generic body). Read the cookie again after a 403 and retry once.

### 1.3 Error format

Errors are RFC 7807 `application/problem+json`:

```json
{
  "type": "urn:ourstory:problem:not-found",
  "title": "Not Found",
  "status": 404,
  "detail": "World not found",
  "instance": "/api/worlds/nope"
}
```

`type` is `urn:ourstory:problem:<code>`; `detail` is safe to show. Bodies never contain stack traces, SQL, Google
response bodies or rejected input values. Extra members by case:

| Case | Status | Extra members |
|---|---|---|
| ANY validation failure: bean validation, malformed or mistyped JSON, settings, blank unlock answer | 400 `validation-failed` | `errors: [{"field":"slug","message":"must be kebab-case (a-z, 0-9, hyphens)"}]` (always an ARRAY; `field` is a JSON path such as `moments[0].caption`, or `body` when the whole body is unreadable; rejected values are never echoed) |
| Destructive call not confirmed (`DELETE /api/admin/worlds/{id}` without `?confirm=true`) | 400 `confirmation-required` | `momentCount` |
| Request body too large (auth 4096 bytes, admin 1 MiB, counted as read, chunked included) | 413 `payload-too-large` | none |
| Malformed id or slug in a path, bad query | 400 `invalid-request` | none |
| Unknown or hidden resource | 404 `not-found` | none |
| Duplicate world slug | 409 `slug-conflict` | none |
| Google must be (re)connected | 409 `google-reconnect-required` | `authorizeUrl` |
| Semantic problems (bad order list, unknown media, duplicate media, too many moments, unknown letter world, unreadable theme palette) | 422 `invalid-order`, `unknown-media`, `duplicate-media`, `too-many-moments`, `unknown-world`, `unreadable-palette` | moments: `missingMediaIds` for `unknown-media` |
| The world or photos changed while saving moments | 409 `moments-conflict` | none |
| Unlock wrong answer | 401 `unlock-failed` | `attemptsRemaining` |
| Unlock rate limited | 429 `too-many-attempts` | `retryAfterSeconds` (and `Retry-After` header) |
| Unlock not configured | 503 `unlock-not-configured` | none |
| Google upstream failure | 502 `google-api-error` | none |
| Anything unexpected | 500 | none |

There is exactly one shape of `errors` (the array); settings used to return an object, that is gone.

### 1.4 Ids and caching

- Ids (worlds, moments, letters, media, jobs) are 26 character ULIDs. A malformed id in the path is `400`.
- World slugs are kebab-case: `^[a-z0-9]+(-[a-z0-9]+)*$`, max 64 characters.
- `/api/experience` and `/api/worlds/{slug}` answer `Cache-Control: private, no-store`. Never cache them: they hold
  `serverTime` and time-based locks. Media bytes are immutable and cached for a year (section 3.3).

---

## 2. Auth (public)

### 2.1 `GET /api/auth/question`
`200 {"question":"What is the name of ...?"}`. Also issues the `XSRF-TOKEN` cookie.
`503` (`unlock-not-configured`) when no question/answers are configured.

### 2.2 `GET /api/auth/status`
`200 {"unlocked": true|false}`. `true` for a valid viewer cookie or an admin session. Never errors on a bad,
expired or revoked cookie (just `false`).

### 2.3 `POST /api/auth/unlock`
Requires CSRF. Body `{"answer":"Sample"}` (1 to 100 characters; whole body at most 4 KiB).

| Status | Meaning |
|---|---|
| `204` | Correct. `Set-Cookie: os_viewer=...` |
| `401` | Wrong. `{"type":"urn:ourstory:problem:unlock-failed",...,"attemptsRemaining":3}`. The answer is never echoed |
| `400` | Validation problem with `errors:[{field,message}]` (blank answer, over 100 characters, malformed body) |
| `403` | Missing CSRF token |
| `413` | Body over 4096 bytes actually read (chunked uploads included); `application/problem+json` |
| `429` | Rate limited. `Retry-After: <seconds>` and `retryAfterSeconds` |
| `503` | Unlock not configured |

Answers are compared after normalisation (Unicode NFKC, lower-case, all whitespace removed): ` sAmPlE ` equals `Sample`.

Rate limiting (in memory): 5 FAILED attempts per client (IPv4 exact, IPv6 per `/64`) within a sliding 10 minutes and
30 failed attempts overall within a sliding HOUR, then `429` with `Retry-After`. Successful unlocks are not counted.
Limits are checked before any hashing. The global cap fails closed: while it is reached nobody can unlock until the
window slides or the admin calls `POST /api/admin/auth/reset-rate-limits` (section 4.7). Answers shorter than 4
characters can never be stored, but any 1 to 100 character attempt is accepted for comparison.

### 2.3.1 The `os_viewer` cookie
`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (except in the `dev` profile so plain `http://localhost` works),
7 days (`Max-Age` equals the signed expiry). Opaque to the client. It stops working immediately when the admin
changes the question/answers to different values or uses "sign out everyone". The client never reads it; use
`GET /api/auth/status` instead.

### 2.4 `POST /api/auth/lock`
Requires CSRF. `204` and the browser's cookie is cleared (`Max-Age=0`). This only clears THIS browser: the cookie
itself is not revoked server-side (a copy would still work until it expires or the admin signs everyone out).

---

## 3. Viewer API (viewer or admin; anonymous 401)

### 3.1 `GET /api/experience`

One call that paints the whole home screen.

```json
{
  "serverTime": "2026-10-01T00:00:00Z",
  "appTitle": "Anvi ❤ Manu",
  "tagline": "Love you till eternity and back",
  "specialDate": "2027-02-14",
  "easterEggNicknames": ["anvi"],
  "sounds": { "hover": "fairy-sparkle", "click": "music-box", "volume": 40 },
  "profiles": [
    {"id": "her", "name": "Anvi", "role": "viewer"},
    {"id": "me",  "name": "Manu", "role": "decoy"}
  ],
  "hero": [
    {"mediaId": "01K...", "width": 4000, "height": 3000, "lqip": "data:image/jpeg;base64,...", "dominantColor": "#a1b2c3"}
  ],
  "worlds": [
    {
      "slug": "where-it-all-began", "title": "Where It All Began", "subtitle": "...", "tagline": "...",
      "layout": "POLAROID_TABLE", "themeAccent": "#d6304f", "sortOrder": 1, "locked": false,
      "momentCount": 12,
      "cover": {"mediaId": "01K...", "width": 4000, "height": 3000, "lqip": "data:...", "dominantColor": "#a1b2c3"},
      "previewMediaIds": ["01K...", "01K...", "01K..."]
    },
    {
      "slug": "our-forever", "title": "Our Forever", "subtitle": "...", "layout": "CONSTELLATION",
      "themeAccent": "#e0455a", "sortOrder": 6, "locked": true, "unlockAt": "2027-02-13T18:30:00Z"
    }
  ]
}
```

Exact field sets (a test fails if anything else appears):

- top level: `serverTime, appTitle, tagline, specialDate, easterEggNicknames, sounds, profiles, hero, worlds`,
  plus `adminPreview` (always `true`, only for admins).
- unlocked world: `slug, title, subtitle, tagline, layout, themeAccent, sortOrder, locked (false), momentCount, cover, previewMediaIds`.
  `cover` is `null` when the world has none. `previewMediaIds` holds at most 3 ids (first moments in display order).
- LOCKED world (teaser only): `slug, title, subtitle, layout, themeAccent, sortOrder, locked (true), unlockAt`.
  There is NO cover, count, preview, tagline or text for a locked world, not even `null` placeholders.
- `hero` / `cover` item: `mediaId, width, height, lqip, dominantColor` (`lqip` is a tiny `data:` URI placeholder;
  width/height/lqip/dominantColor may be `null`).
- `layout` is one of `POLAROID_TABLE, FILM_STRIP, POSTCARDS, MEMORY_WALL, ENVELOPE, CONSTELLATION`.
- `subtitle`, `tagline`, `themeAccent` may be `null`.
- There is no theme or palette field: the site has one colour scheme, and light/dark is never server-driven (it
  follows the device until the viewer toggles it). V8 removed `defaultPalette` (2026-10-15).

Rules:

- Only PUBLISHED worlds, ordered by `sortOrder`. A world is LOCKED while `serverTime < unlockAt`. At exactly
  `unlockAt` it is open. Use `serverTime` (not the device clock) for countdowns.
- `hero` = the admin's `heroMediaIds` setting, keeping only media that exist and that the caller may see. When that
  is empty it falls back to the covers of unlocked worlds, then the first moment photo of each unlocked world,
  at most 8 items. Stale ids (deleted photos) are dropped silently.
- `profiles`: `her` (role `viewer`) is the real viewer; `me` (role `decoy`) is the other profile on the chooser.
- ADMIN callers see locked worlds as open (`locked:false`, full data), unpublished worlds too, and
  `"adminPreview": true`. A viewer never does.
- Headers: `Cache-Control: private, no-store`.

### 3.2 `GET /api/worlds/{slug}`

`slug` must match the kebab-case pattern, else `400 invalid-request`.

- Unknown slug, and (for viewers) an unpublished world: `404` with an IDENTICAL body (no existence leak).
- LOCKED world (viewers): `200`, teaser only:
  `{"slug","title","subtitle","layout","themeAccent","locked":true,"unlockAt","serverTime","sceneTheme","transitionIn","transitionMs","transitionEasing","wallpaper","frame"}`.
  Field set (locked): `slug, title, subtitle, layout, themeAccent, locked, unlockAt, serverTime, sceneTheme,
  transitionIn, transitionMs, transitionEasing, wallpaper`. `sceneTheme` is the LOOK of the chapter's theme only
  (`{"definition": {...}}`: no id, name, song or photo background; a `live` background of drawn wallpapers stays, it
  is the app's own drawing, while a `live` background with an uploaded video in either mode becomes `solid` in the
  palette's `bg` of each mode), or `null` when the chapter has none. A drawn `wallpaper` shows on the teaser too, for
  the same reason; an uploaded video (`video:<id>`) is sent as `null`. A locked teaser never carries `sceneLayout` or
  `videos`.
- Open world: `200`

```json
{
  "slug": "where-it-all-began", "title": "...", "subtitle": "...", "tagline": "...",
  "layout": "POLAROID_TABLE", "themeAccent": "#d6304f", "locked": false,
  "introText": "...", "outroText": "...", "musicUrl": "https://example.com/theme.mp3",
  "nextSlug": "our-firsts",
  "serverTime": "2026-10-01T00:00:00Z",
  "moments": [
    {
      "id": "01K...", "sortOrder": 1, "caption": "First coffee", "note": "back of the polaroid",
      "happenedOn": "2019-03-02", "place": "Pune", "favourite": true,
      "media": {"mediaId": "01K...", "mimeType": "image/jpeg", "width": 4000, "height": 3000,
                "lqip": "data:image/jpeg;base64,...", "dominantColor": "#a1b2c3", "takenAt": "2019-03-02T10:15:00Z"},
      "lat": 18.52, "lng": 73.86
    }
  ],
  "letters": [
    {"id": "01K...", "title": "For you", "body": "# raw **markdown**", "revealTrigger": "WORLD_OUTRO"}
  ],
  "sceneTheme": {"id": "twilight-blend", "name": "Twilight Blend", "definition": {}},
  "sceneLayout": {"id": "masonry", "name": "Masonry", "definition": {"layout": "masonry"}},
  "transitionIn": "shutter", "transitionMs": 1800, "transitionEasing": "back-out",
  "wallpaper": "lotus-pond"
}
```

Field set (open): `slug, title, subtitle, tagline, layout, themeAccent, locked, introText, outroText, musicUrl, nextSlug, serverTime, moments, letters, sceneTheme, sceneLayout, transitionIn, transitionMs, transitionEasing, wallpaper, frame, videoParticles, videos` (+ `adminPreview` for admins only when the world is locked or unpublished).

- `sceneTheme` / `sceneLayout`: the chapter's RESOLVED scene theme and layout (`{id, name, definition}`), each `null`
  when the chapter has none (then `layout` applies, and the chapter looks as before).
- `transitionIn` (a transition id), `transitionMs` (100..6000) and `transitionEasing` (an easing id): the chapter's OWN
  entrance settings, each `null` when unset, on the open AND the locked shape. They are UNRESOLVED: the client falls
  back to the theme's `defaultTransition` / `defaultTransitionMs`, then the effect's own length and easing; with no id
  anywhere it plays the crossfade (`docs/transitions.md`).
- `wallpaper`: the chapter's live wallpaper (one of the 15 ids in `docs/wallpapers.md`, or `video:<id>` for an
  uploaded video), `null` when unset. It is UNRESOLVED like the transition: the client draws the theme with its
  background replaced by the wallpaper in both modes, or, with no theme, the plain look over the wallpaper.
- `frame`: the chapter's own 4-edge frame (one of the 15 wallpaper ids, meaning that wallpaper's border, or `"none"`
  to take the theme's frame off), or `null` to wear the theme's. It overrides `sceneTheme.definition.frame`. Sent for a
  locked chapter too (the app's own drawing).
- `videoParticles`: `true`/`false` when the chapter says whether particles fall over a video wallpaper, `null` to follow
  `sceneTheme.definition.videoParticles` (absent there means no). Open chapters only: a locked one never gets a video.
- `videos`: the uploaded videos the chapter shows (its own wallpaper and its theme's live background), each
  `{"id","width","height","tones":["#rrggbb","#rrggbb","#rrggbb"]}` (top, centre and bottom of the first frame, which
  the client counts in the contrast check through the veil). Empty when there are none.

- `moments` and `letters` are ordered by `sortOrder`. `letters` are those of this world only.
- A moment's `lat` and `lng` (the map layout) are both `null` when it has no coordinates. **For a viewer they are
  rounded to 2 decimals** (about 1.1 km), so a precise spot such as a home never leaves the server; the admin's
  preview here, and the admin moments API, return the precise values.
- `nextSlug` is the next PUBLISHED world in display order (it may be locked; show it as a teaser) or `null` for the last.
- `revealTrigger`: `WORLD_OUTRO` (reveal after the outro) or `SEALED_ICON` (reveal by opening a sealed icon).
- **Letter bodies are RAW markdown.** The server never renders HTML. The client MUST render it with a safe renderer
  (no raw HTML, no `innerHTML`/`dangerouslySetInnerHTML` with unsanitised output).
- `musicUrl` is an `https` URL, a same-origin bundled song path (`/assets/music/<name>.mp3`, see 4.4), or `null`. Nullable fields: `subtitle, tagline, themeAccent, introText, outroText, musicUrl, nextSlug, caption, note, happenedOn, place, takenAt, lat, lng, sceneTheme, sceneLayout, transitionIn, transitionMs, transitionEasing, wallpaper, frame, videoParticles`.
- ADMIN: locked or unpublished worlds come back in the open shape with `"adminPreview": true`; `locked` is `false`.

### 3.3 `GET /api/media/{id}/{size}`

`size` is `thumb`, `medium` or `full`. Returns the JPEG bytes.

- `200` with `Content-Type: image/jpeg`, strong `ETag`, `Cache-Control: max-age=31536000, private, immutable`.
- `304` when `If-None-Match` matches the ETag.
- `404` for: unknown id, unknown size, AND media the caller may not see. A hidden image is indistinguishable
  from a missing one (never 403).
- Who may read what: ADMIN any media. VIEWER only media that is used by a moment of, or is the cover of, a
  PUBLISHED world that is NOT locked right now. The hero setting grants nothing by itself. The check runs on
  every request against the server clock, so a photo of "Our Forever" becomes readable at the unlock instant
  (re-request images after the unlock instant; do not remember an earlier 404).

Use `<img src="/api/media/{id}/thumb">` (cookie authenticated). Use `lqip` as the blur placeholder.

---

### 3.5 Video chapters

A chapter has a `kind`, `PHOTO` or `VIDEO`, on both experience cards and both world details. An open card of a video
chapter also has `videoCount` (ready videos) and `previewClipIds` (up to 3 with a poster). An open world detail has
`clips`: `[{id, caption, width, height, durationMs, hasAudio, hasPoster, effects}]` (`effects` as in 4.10), ready videos only, in display order. A
locked chapter sends neither.

`GET /api/media/clips/{id}/video` (single byte ranges) and `GET /api/media/clips/{id}/poster`. A viewer gets them only
while the clip's chapter is published and open; otherwise 404, as for an unknown id.

## 4. Admin API (`/api/admin/**`: admin session; viewers get 403, anonymous 401; mutating calls need CSRF)

### 3.4 `GET /api/media/{id}/video` and `GET /api/media/{id}/poster`

An uploaded video wallpaper and its poster (`docs/wallpapers.md`, "Your own videos").
- Who: an admin always; a viewer only while a PUBLISHED chapter that is open now shows the video (as its own
  wallpaper, or through its theme's `live` background when the chapter has no wallpaper of its own). Anything else, a locked chapter included, is `404` exactly
  like an unknown id. Anonymous: `401`.
- `/video`: `Content-Type: video/mp4` (fixed by the server), `X-Content-Type-Options: nosniff`, `Accept-Ranges: bytes`,
  `Cache-Control: private, max-age=31536000, immutable`. One byte range (`bytes=a-b`, `bytes=a-`, `bytes=-n`): `206`
  with `Content-Range`, the end clamped to the file. A range starting at or past the end, or `bytes=-0`: `416` with
  `Content-Range: bytes */<size>`. Several ranges, another unit or a malformed header: the whole file, `200`.
- `/poster`: the stored JPEG or PNG (its checked type), `nosniff`, `Cache-Control: private, max-age=300`.

### 4.1 Session
- `GET /api/admin/me` -> `{"email","name","admin":true,"pickerConnected":false}`
- Login: browser navigation to `/oauth2/authorization/google` (lands on `/`; `?from=admin` or `?from=playground` lands
  on that page instead). Non-admin Google accounts are signed out at once (403 page).
- Logout: `POST /logout` (CSRF) -> `200`, also removes stored Google tokens.

### 4.2 Picker and imports (Google Photos; Google is never called in tests)
- `POST /api/admin/picker/sessions` body optional `{"maxItemCount": 1..2000}` ->
  `{"sessionId","pickerUri","pollingConfig":{"pollIntervalMs","timeoutMs"},"expireTime"}`. `pickerUri` ends with `/autoclose`.
- `GET /api/admin/picker/sessions/{id}` -> `{"mediaItemsSet":false,"pollingConfig":{...}|null,"expireTime"}`.
- `POST /api/admin/picker/sessions/{id}/import` -> `202 {"jobId"}`; `409` when another import runs or Google must be reconnected.
- `GET /api/admin/imports/{jobId}` -> `{"jobId","status":"RUNNING|COMPLETED|FAILED","total","done","failed","skipped","error","startedAt","finishedAt","failures":[{"filename","outcome","reason"}]}`.
- `409 google-reconnect-required` carries `authorizeUrl` (`/oauth2/authorization/google-picker`): send the browser there. Other Google failures are `502 google-api-error`.

### 4.3 Media
- `GET /api/admin/media?page=0&size=50` (`size` 1..100, else 400) ->
  `{"items":[{"id","filename","mimeType","width","height","takenAt","lqip","dominantColor","importedAt"}],"page","size","total"}`, newest first. (`unassigned=true` is accepted but ignored.)
- `DELETE /api/admin/media/{id}` -> `204` (row and files; its moments go with it; a cover is cleared; the id is also removed from the `heroMediaIds` setting). `404` unknown.

### 4.4 Worlds
World object (`WorldResponse`): `id, slug, title, subtitle, tagline, layout, coverMediaId, themeAccent, sortOrder, unlockAt, introText, outroText, musicUrl, published, momentCount, createdAt, updatedAt, themeId, layoutId, transitionIn, transitionMs, transitionEasing, wallpaper, frame, videoParticles` (the scene settings are `null` when unset).

- `GET /api/admin/worlds` -> list (all worlds, published or not, by sort order).
- `GET /api/admin/worlds/{id}` -> one. `404` unknown.
- `POST /api/admin/worlds` -> `201` + `Location`, appended last. Body (`WorldRequest`):
  `{"slug","title","subtitle","tagline","layout","coverMediaId","themeAccent","unlockAt","introText","outroText","musicUrl","published"}`.
  Required: `slug` (kebab, <=64), `title` (<=120), `layout`. `subtitle/tagline` <=200, `introText/outroText` <=2000,
  `themeAccent` `#rrggbb`, `musicUrl` <=500, EITHER https (no userinfo `user@`, spaces, quotes, `<`, `>`, backslashes or
  control characters; not GitHub: `github.com`, `githubusercontent.com` or a subdomain, any case, is refused because a
  `/blob/` link is an HTML page and raw links leave the origin) OR a bundled song path matching exactly
  `^/assets/music/[a-z0-9][a-z0-9-]*\.(mp3|m4a|ogg|opus)$` (no `..`, `//`, query or fragment; the source files live in
  `frontend/mp3/` under their own names and the build serves them as `/assets/music/<slug>`, see
  `frontend/plugins/bundledSongs.ts`; V12 rewrote stored GitHub links), `unlockAt` ISO instant or `null` (open), `published` defaults to true on create.
  `409` duplicate slug; `422 unknown-media` for a missing cover.
- `PUT /api/admin/worlds/{id}` -> update (same body; sort order unchanged). Presence matters for two fields:

  | Field | Omitted | Explicit `null` | Value |
  |---|---|---|---|
  | `published` | keeps the stored value | same as omitted (keeps) | sets it |
  | `unlockAt` | keeps the stored value | CLEARS it (always open) | sets it |
  | `themeId`, `layoutId`, `transitionIn`, `transitionMs`, `transitionEasing`, `wallpaper`, `frame`, `videoParticles` | keeps the stored value | CLEARS it | sets it |

  Every other field is replaced by what is sent (omitted = cleared). The scene settings are accepted on `POST` too.
  `wallpaper` is one of the 15 wallpaper ids (`docs/wallpapers.md`), by its exact name, or `video:<id>` with an
  upper-case ULID; anything else (another string, an ordinal such as `0` or `"14"`, the constant name, padding or
  stray characters) is `400 validation-failed` with `field: "wallpaper"` (the database CHECK, V14, says the same). A
  video that is not uploaded here, or has no poster yet, is `422 unknown-video` with `errors: [{"field":
  "wallpaper", ...}]`. A chapter whose theme cannot be read on its wallpaper's wash (a video: its tones through the
  veil), not even in black or white, is refused: `422 unreadable-palette` with `modes` and
  `errors: [{"field": "wallpaper", ...}]`. `404` when the world does not exist.
  `frame` is one of the 15 wallpaper ids by its exact name (never a video) or `"none"`; anything else is
  `400 validation-failed` with `field: "frame"` (the CHECK, V16, says the same). A theme's optional `definition.frame`
  takes the 15 ids only (it has no frame by leaving the field out). A frame is not counted in the contrast check.
  `videoParticles` is a boolean (V16); a theme's optional `definition.videoParticles` is too.
- `DELETE /api/admin/worlds/{id}?confirm=true` -> `204`. Removes the world and its moments; its letters are KEPT with
  `worldId: null` (and are not shown to viewers). Without `confirm=true`: `400 confirmation-required`
  (`momentCount`, and a `detail` saying moments will be removed and letters kept). Unknown id `404`.
- `PUT /api/admin/worlds/reorder` body `{"orderedIds":[...]}`: elements must be non-blank ULIDs (null, blank or
  malformed -> `400` validation problem), every world id exactly once (else `422 invalid-order`) -> new list.
  (Declared before `/{id}` so `reorder` is never read as an id.)

### 4.5 Moments
- `GET /api/admin/worlds/{id}/moments` -> `[{id, mediaId, caption, note, happenedOn, place, sortOrder, favourite, mimeType, width, height, lqip, dominantColor, takenAt}]`.
- `PUT /api/admin/worlds/{id}/moments` body `{"moments":[{"mediaId","caption","note","happenedOn","place","favourite"}]}`:
  atomic replace; array order is the display order. At most 500; no duplicate `mediaId` (`422 duplicate-media`);
  every media must exist (`422 unknown-media` + `missingMediaIds`); caption <=500, note <=2000, place <=200.

### 4.6 Letters
Letter: `{id, worldId (nullable), title (<=160), body (<=20000, raw markdown), revealTrigger, sortOrder, createdAt}`.
- `GET /api/admin/letters?worldId=<id>` (filter optional), `POST` (`201` + `Location`), `PUT /{id}`, `DELETE /{id}` (`204`).
  Request body: `{"worldId","title","body","revealTrigger","sortOrder"}` (`worldId` and `sortOrder` optional; unknown world `422 unknown-world`; `PUT` of an unknown letter `404`).
  Letters without a `worldId` exist in the admin API but are not returned by the viewer API.

### 4.7 Settings
- `GET /api/admin/settings` -> `{"appTitle","tagline","specialDate","herName","myName","easterEggNicknames":[],"heroMediaIds":[],"unlockQuestion","unlockAnswersConfigured":2,"requireQuestionAfterLogin":true,"hoverSound":"fairy-sparkle","clickSound":"music-box","soundVolume":40}`. Answers and hashes are never returned.
- `PUT /api/admin/settings` partial update of any of `appTitle, tagline, specialDate (YYYY-MM-DD), herName, myName, easterEggNicknames (<=10), heroMediaIds (<=10 ULIDs), unlockQuestion, requireQuestionAfterLogin (boolean), hoverSound, clickSound, soundVolume (whole number 0 to 100)`, plus write-only `unlockAnswers` (1 to 10 strings; replaces all). Returns the same view as GET. Changing the question or answers to DIFFERENT values signs every viewer out; sending the same ones again changes nothing. `unlockAnswers` entries need at least 4 characters once case and spaces are ignored (max 100). `heroMediaIds` must be unique ids of existing photos. Unknown keys (including the removed `defaultTheme` and `defaultPalette`) and invalid values: `400` with the `errors` array (`field` is the setting name).
- Sounds: `hoverSound` and `clickSound` are one of `fairy-sparkle, wind-chime, music-box, heartbeat, soft-kiss, off` (defaults `fairy-sparkle`, `music-box`; volume 40). They are synthesised in the browser (no audio files) and delivered to viewers as `sounds {hover, click, volume}` in `GET /api/experience` (3.1).
- `POST /api/admin/settings/sign-out-everyone` -> `204`; every viewer cookie stops working (this is the revoke).
- `POST /api/admin/auth/reset-rate-limits` -> `204`. Clears the per-client and global unlock failure counters (use after a lockout; otherwise it clears when the window slides).

### 4.8 Themes and layouts (`/api/admin/themes`, `/api/admin/layouts`)
Scene object: `{id, name, builtIn, basedOn, definition, usedBy, createdAt, updatedAt}` plus, for THEMES only,
`contrastWarnings: [{mode, role, change, own, used}]` (`role`: `text`, `muted`, `link`, `button`, `heading1`,
`heading2`; `change`: `nudged` or `replaced`): the text colours the engine adjusts so they read (WCAG AA). Layout
responses have no `contrastWarnings` member.

- `GET` list / `GET /{id}`; `POST /{id}/duplicate` (body optional `{id, name}`) -> `201` + `Location`;
  `PUT /{id}` `{name, definition}` (custom only, else `409 built-in-read-only`); `DELETE /{id}` -> `204`
  (custom only; `409 scene-in-use` with `usedBy` while a chapter uses it); `POST /{id}/reset` (a copy back to its
  built-in; `409 no-preset` when it has none).
- Definitions are parsed strictly (`400 validation-failed`, full paths such as `definition.palette.dark.accent`).
- A theme background is `solid`, `gradient`, `image` or `live`. `live`: `{"type":"live","value":{"light":"<id>",
  "dark":"<id>"}}`, each one of the 15 wallpaper ids (`docs/wallpapers.md`) or `video:<id>`, never animated; its wash
  counts as background tones in the contrast check (tone names `wallpaper 1..3`; a video's three sampled tones at 45%
  over `bg`, as the veil shows them). A video that is not uploaded here, or has no poster yet, is `400
  validation-failed` at `definition.background.value.<mode>`.
- Theme audio `src` is a bundled song only: exactly `^/assets/music/[a-z0-9][a-z0-9-]*\.(mp3|m4a|ogg|opus)$`. Unlike
  a chapter's `musicUrl`, an https URL is refused (no viewer request may reach a third party). V11 dropped such songs
  from themes stored before the rule.
- A theme whose body text reads on every tone in neither colour, not even black or white, in some mode is refused:
  `422 unreadable-palette` with `modes: ["dark"]`. So is a theme save or reset that would leave a chapter on it
  unreadable over that chapter's own wallpaper: `422 unreadable-palette` with `modes` and `usedBy` (the chapters'
  slugs). Everything else the engine fixes is a warning, never a refusal.
  `POST /api/admin/config/import` refuses the same palettes as `400 validation-failed` at
  `themes[i].definition.palette.<mode>`.
- Config export/import (`/api/admin/config/export`, `/api/admin/config/import`): each `chapters[]` entry carries
  `slug, themeId, layoutId, transitionIn, transitionMs, transitionEasing, wallpaper, frame, videoParticles` (a file
  without `frame` or `videoParticles` clears it on every chapter it lists); an import refuses a chapter whose
  theme (from the file or stored) cannot be read on its wallpaper at `chapters[i].wallpaper`, and an imported theme
  that would leave a stored chapter (one the file does not list) unreadable over its wallpaper at
  `themes[i].definition`. A file exported before wallpapers has no `wallpaper` key: importing it clears the
  wallpaper of every chapter it lists. Videos are files and are NOT in the export: a `video:<id>` travels as that
  reference only, and an import refuses one this server does not have (`chapters[i].wallpaper`,
  `themes[i].definition.background.value.<mode>`). A video chapter's look travels the same way; the file carries neither a chapter's
  `kind` nor its videos.

### 4.9 Video wallpapers (`/api/admin/videos`)

- `GET /api/admin/videos` -> the videos, newest first: `{"id","name","width","height","durationMs","hasAudio",
  "sizeBytes","ready","tones","createdAt","usedBy":{"themes":[...],"chapters":[...]}}`. `ready`: the poster and tones
  are set, so it can be chosen.
- `POST /api/admin/videos?name=<label>` with the raw MP4 (or iPhone QuickTime .MOV, brand `qt  `) as the body
  (`Content-Type: video/mp4`; anything else `415`) -> `201` and the video. This route alone takes up to 50 MiB (counted while the body is read: `413` past it,
  and nothing is kept); every other admin route keeps 1 MiB. The file is checked and cleaned before it is kept
  (`docs/wallpapers.md`); a file that is not kept is `422 unsupported-video` with `reason`: `not-mp4`, `malformed`,
  `fragmented`, `hevc` (the detail says to set the iPhone camera, or export, to "Most Compatible"), `codec` (also a sound format other than AAC or PCM), `tracks` (no
  picture track, or two), `too-long` (over 60 s),
  `too-large` (over 1920x1080) or `metadata`. `name`: 1 to 80 characters, no control characters (`400` otherwise); it
  is only a label, the file is stored under the server's id. `507 disk-full` when the data volume is nearly full;
  `409 upload-in-progress` while another upload runs (one at a time).
- `POST /api/admin/videos/{id}/poster?top=#rrggbb&centre=#rrggbb&bottom=#rrggbb` with a raw JPEG or PNG
  (`Content-Type: image/jpeg|image/png`, at most 1 MiB, no larger than the video) -> `200` and the video, now
  `ready`. The type is read from the bytes; the image is stripped of its metadata like a photo. `400` for tones that
  are not lower-case `#rrggbb` or an image that is not a JPEG or PNG; `404` for an unknown video.
- `PATCH /api/admin/videos/{id}` `{"name"}` -> `200`.
- `DELETE /api/admin/videos/{id}` -> `204`, the files go too. `409 video-in-use` with
  `usedBy: {"themes": [...], "chapters": [...]}` while a theme or a chapter shows it; `404` when unknown.

---

### 4.10 Video memories

`POST /api/admin/worlds` takes `kind` (`PHOTO` when omitted); it cannot change later (422 `kind-fixed`). World
responses carry `kind` and `videoCount`. Moments on a video chapter, or videos on a photo chapter: 422
`wrong-chapter-kind`.

| Request | Body | Answer |
|---|---|---|
| `GET /clips/capabilities` | | `{conversion, maxBytes, maxSeconds, maxPerChapter}` |
| `GET /worlds/{id}/videos` | | list of clips |
| `POST /worlds/{id}/videos?caption=` | raw file, `video/*` or `application/octet-stream`, at most 500 MiB | 201 clip |
| `PUT /worlds/{id}/videos/order` | `{orderedIds}` | list of clips |
| `PATCH /clips/{id}` | `{caption}` (at most 200) | clip |
| `PUT /clips/{id}/effects` | `{filter, transition, trimStartMs, trimEndMs}`: filter `NONE WARM COOL MONO SEPIA VIVID DREAM`, transition (into the next video) `CUT FADE SLIDE ZOOM WIPE`, end `null` = to the end, at least 1 s left. Applied by the browser; the file is unchanged. READY only (`409 video-not-ready`) | clip |
| `POST /clips/{id}/poster` | JPEG or PNG | clip |
| `DELETE /clips/{id}` | | 204 |

A clip is `{id, caption, status, failure, width, height, durationMs, hasAudio, sizeBytes, hasPoster, sortOrder,
createdAt}`. `status` is `PROCESSING`, `READY` or `FAILED` (`failure` says why); poll the list while any is
`PROCESSING`. With ffmpeg the upload (MP4, MOV, MKV, WebM or AVI, at most 10 minutes) is converted to 720p H.264/AAC
and only that copy is kept. Without it (`conversion: false`) only H.264 MP4 is accepted, kept as it is, `READY` at
once and without a poster. Errors: 422 `unsupported-video` with `reason`, 422 `too-many-videos`, 409
`upload-in-progress`, 413, 507 `disk-full`.

## 5. Frontend flow cheat sheet

1. Boot: `GET /api/auth/status`. `unlocked:false` -> `GET /api/auth/question`, show it, `POST /api/auth/unlock` with `X-XSRF-TOKEN`.
2. `204` -> `GET /api/experience` and render the chooser (`profiles`), hero and world cards.
3. Open a world -> `GET /api/worlds/{slug}`; if `locked:true` show the countdown from `unlockAt - serverTime`.
4. Any `401` from a viewer endpoint -> back to the lock screen.
5. Images: `/api/media/{mediaId}/{thumb|medium|full}`, with `lqip` as placeholder.

## 6. Health
`GET /actuator/health` -> `{"status":"UP"}` (public; the only actuator endpoint).
