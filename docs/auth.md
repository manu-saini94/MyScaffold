# Sign-in with Google

Everyone signs in with Google, and only the accounts you list get in. Viewers then answer the shared question once
(you can switch that step off). This page walks you through the Google Cloud setup and the settings the app reads.

## How sign-in works

1. A visitor opens the site and lands on `/login`, which shows one "Sign in with Google" button.
2. The button goes to `/oauth2/authorization/google` (the `google` registration, scopes `openid email profile`).
3. Google sends the browser back to `/login/oauth2/code/google`. The app reads the verified email:
   - an address in `ADMIN_EMAILS` signs in as admin (and viewer) and lands on `/` (the header there has an "Admin"
     link). A sign-in started on `/admin` or `/playground` (`?from=admin`, `?from=playground`) returns to that page;
   - an address in `ALLOWED_EMAILS` signs in as a viewer and lands on `/`;
   - any other account, or one whose email Google has not verified, is signed out at once and sent to `/private`.
4. If Google fails, or the visitor cancels, the browser returns to `/login?error`.
5. While "Ask the unlock question after Google sign-in" is on (the default), a viewer sees the shared question on
   `/login` before the app opens. The admin never has to answer it.

Emails are compared trimmed and case-insensitively; an email with any non-ASCII character never matches. A
viewer's session lasts 14 days without activity, an admin's 12 hours. The session cookie is kept for 14 days
(`server.servlet.session.cookie.max-age: 14d` in `application.yml`), so closing the browser does not sign a viewer
out. Sessions live in server memory, so a restart signs everyone out; signing in again takes one click. A viewer
never keeps Google tokens: they are removed right after sign-in.

The Photos import uses a second registration, `google-picker`, with its own redirect URI. Its consent always returns
to `/admin`.

## Create the Google Cloud OAuth client

1. Open https://console.cloud.google.com and create a project (or pick the one you use for the Photos import).
2. Go to **APIs & Services > Library** and enable the **Google Photos Picker API** (needed only for the import).
3. Go to **Google Auth Platform > Branding** and fill in the app name, the support email and the developer contact.
4. Go to **Google Auth Platform > Audience**, choose **External**, and leave the publishing status on **Testing**.
5. Go to **Google Auth Platform > Data access** and add the scopes `openid`, `.../auth/userinfo.email`,
   `.../auth/userinfo.profile`, and (for the import) `https://www.googleapis.com/auth/photospicker.mediaitems.readonly`.
6. Go to **Google Auth Platform > Clients > Create client** and choose **Web application**.
7. Under **Authorized JavaScript origins**, add:
   - `http://localhost:5173` (the Vite dev server);
   - `http://localhost:8080` (the Spring Boot app; the port is `server.port` in `backend/src/main/resources/application.yml`).
8. Under **Authorized redirect URIs**, add (exact match, scheme, host, port and path):
   - `http://localhost:8080/login/oauth2/code/google`
   - `http://localhost:8080/login/oauth2/code/google-picker`
   - `http://localhost:5173/login/oauth2/code/google` and `http://localhost:5173/login/oauth2/code/google-picker`,
     if you sign in through the Vite dev server. The app builds the redirect URI from the address the browser used,
     and Vite forwards `/oauth2` and `/login/oauth2` to `:8080` without changing it.
9. Copy the client ID and secret into `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in your git-ignored `.env`.

If Google shows `redirect_uri_mismatch`, its error page prints the URI the app sent. Add exactly that one.

## Keep the consent screen in Testing

Leave the publishing status on **Testing**. Only the test users you list can sign in at all; Google itself rejects
everyone else before the app sees them. That is a second lock on the door, on top of the app's own list.

Go to **Google Auth Platform > Audience > Test users** and add every account that should get in: yours and every
viewer's. **A viewer who is not a test user is rejected by Google**, even when the app's `ALLOWED_EMAILS` lists them.

One side effect of Testing mode: Google lets refresh tokens expire after 7 days. Sign-in does not use them, but the
Photos import does, so about once a week the admin page asks you to reconnect Google Photos.

## Tell the app who may sign in

Set these in `.env` (comma-separated, no quotes; see `.env.example`):

| Variable | Who it lets in |
|---|---|
| `ALLOWED_EMAILS` | Viewers: the app, never `/admin` |
| `ADMIN_EMAILS` | Admins: `/admin`, plus the app without the question. Admins are viewers too |
| `ADMIN_EMAIL` | Older single-admin form, used only when `ADMIN_EMAILS` is empty |

For example:

```properties
ALLOWED_EMAILS=viewer@example.com
ADMIN_EMAILS=you@example.com
```

With `GOOGLE_CLIENT_ID` set, the app refuses to start when `ALLOWED_EMAILS` and `ADMIN_EMAILS` are both blank, and when
there is no admin at all. Both lists are empty by default, so nobody gets in until you add someone. Never put real
addresses in a tracked file: the repository is public, and `.env` is git-ignored for that reason.

## Turn the question step on or off

Open `/admin`, go to **Settings**, and use **Ask the unlock question after Google sign-in**. It is on by default. While
it is on, a signed-in viewer who has not answered gets `403` from `/api/experience`, `/api/worlds/**` and
`/api/media/**`. With no question or answers configured, nobody is asked. Changing the question or the answers, or
**Sign out everyone**, ends every viewer session (even with the question off); they sign in with Google again.

## Try another account

`/private` links to `/login?switch`. From there the button goes to `/oauth2/authorization/google?switch`, which asks
Google to show its account chooser (`prompt=select_account`) instead of reusing the account the browser is signed in
with. Plain sign-in, and the Photos (`google-picker`) consent, never send it.

## Go to production

In production the jar serves the app and the API from one origin, so there is no Vite proxy. In the same OAuth client:

- add the JavaScript origin `https://YOUR-DOMAIN`;
- add the redirect URIs `https://YOUR-DOMAIN/login/oauth2/code/google` and
  `https://YOUR-DOMAIN/login/oauth2/code/google-picker`.

Google accepts plain `http` only for `localhost`; production must use `https`. Set `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAILS` and `ADMIN_EMAILS` in the server's environment, and keep each viewer listed as a
test user while the consent screen stays in Testing.
