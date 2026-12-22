# Independent review: multi-user

The `multi-user` branch against `main`, from a3e0a9d to 9f4696e (155 files), with `docs/REVIEW.md`. Style was skipped. Nothing else was changed.

## Important

### 1. Every save on the shared app sets up another Supabase sign-in client

**Where:** `frontend/src/lib/queries.ts:77`, `frontend/src/components/board/use-moves.ts:51`, `frontend/src/lib/app-settings.ts:25`, `frontend/src/lib/session.ts:39`

**What happens:** After a save, `useSave` reloads every query, and a move on the board reloads every query with no filter at all. `/app-settings` is one of those queries. Its `staleTime: Infinity` doesn't stop a reload that's been asked for. Loading it calls `setUp`, which on the shared app makes a new `GoTrueClient` every time and never stops the old ones. Each client has its own 30 second renewal timer and its own listener for the tab coming back into view, and each one renews the token by itself.

**Tried:** I ran the built shared app against the pretend Supabase, with a database in the scratchpad, signed in as a made-up person and added two organizations. After each save the browser asked for `/app-settings` again, and auth-js printed this warning in the console: "Multiple GoTrueClient instances detected in the same browser context. It is not an error, but this should be avoided as it may produce undefined behavior when used concurrently under the same storage key". It came first for instance 1, then for instance 2. So there's one more client for every save in the day.

**Why it matters:** The plan chose auth-js because it "renews the sign-in on time, once". With one client per save, that's no longer true. In this version (2.121.0), clients don't wait for each other by default, so each running client decides on its own when to renew. When a tab comes back into view after its token has run out, every client renews with the same renewal token. After a busy day that's hundreds of timers and hundreds of renewals at once.

Supabase limits how many renewals one address can send. Its answer to too many is a 429. auth-js only retries network errors and 5xx answers, so it takes a 429 as a refusal. If the token has already run out, a refusal removes the session (`_callRefreshToken` in auth-js), which signs the person out and breaks U5. I didn't see anyone signed out, and I didn't try Supabase's limit. It also costs one extra request to the backend for every save.

**On the local app** (found by reading the code, not tried): `chooseTeammate` says that in a browser that won't keep local storage, the choice lasts until the next refresh. But the reload after the first save calls `setUp`, which reads the choice back from storage. It finds nothing there, and signs the person out.

**Why the checks didn't catch it:** The end-to-end tests fail on any console warning. But no test in `shared-app.spec.ts` saves anything. Every other end-to-end test runs the local app, where `setUp` makes no client. The unit tests call `setUp` once per test, and no test counts the requests for `/app-settings`.

**What a fix needs:** Leave `APP_SETTINGS` out of both reloads, or have `setUp` make its client only once. Add a shared-app end-to-end test that saves something, so the console warning catches it if it comes back.

## Nits

1. **A search on Postgres can fail with a 500 if a record is deleted while it runs** (`backend/search.py:36`). `best` reads the ids, then `found` reads their details in a second query. On Postgres each query sees the latest saves, so a deal deleted in between gives a `KeyError` on `shown[id]`, and the box says "The search couldn't be done". SQLite holds its read lock between the two, so the tests can't show it. The window is milliseconds, and Try again works. Found by reading the code, because there's no Postgres here.
2. **Still open from the first review: `npm start` isn't in "Using the app" in `docs/STATUS.md`.**
3. **Still open: the local sign-in list keeps "New teammate" after that teammate has given a name.** It changes after a refresh, or, because of finding 1, after any save.
4. **Still open: one kind of failed key fetch isn't caught** (`backend/sign_in.py:99`). `http.client.IncompleteRead` isn't an `OSError`, which I checked in Python. It gets past the `except`, so the answer is a plain-text 500 and `_failed` stays false. For the next 30 seconds, every token gets a 401 rather than a 503, and after a 401 the browser renews and then signs out. The keys are empty after every start, so this can only happen on the first fetch after Render wakes the app, or when the keys change.
5. **Still open: a Supabase outage with a token that's run out shows the sign-in screen,** because `setUp` takes the empty session from `getSession` as signed out. The session is still in storage, so a refresh once Supabase is back signs the person in again.

## What else I checked, with nothing to report

- **Security:**
  - The token is checked before FastAPI reads the request: ES256 and RS256 only, with issuer, audience, role, `is_anonymous`, a 30 second leeway and the required claims.
  - A key name that isn't known is fetched again at most every 30 seconds.
  - Every route under `/api` except `/me` needs a name.
  - The local app listens only on 127.0.0.1, and the shared app refuses the made-up teammates.
  - The host and Origin checks run first.
  - The built pages can't be read from outside `frontend/dist`.
  - Settings are never printed, a secret key is refused, and so is a second @.
  - Row-level security is turned on after every migration on Postgres.
  - auth-js 2.121.0 removes the local session before it sends the sign-out, so signing out offline works.
- **Render's health check:** the app on Render answers only to `RENDER_EXTERNAL_HOSTNAME`. Older forum posts say the health check sent `localhost:10000`, which would get a 403. Render's own health check page says it sends the service's onrender.com name when there's no custom domain, so `/app-settings` passes.
- **The spec:** the requirement numbers in each area file match the index in `docs/spec.md`. sign-in.md, search.md, deployment.md and architecture.md match the code I read, and so do U1 to U10, F1 to F6, R1 to R5, P5, A5 and H7. Nothing in the backend still has the database sort names.
- **The plan:** the parts, the four Postgres differences and the four places where parts meet are built as the plan describes them, along with the menu not locking scrolling and the count for screen readers showing only while the list is open.
- **The other documents:** AGENTS.md, TECH_STACK.md and STATUS.md match what I read and ran. I didn't time the checks again.

## What I couldn't try

- **Postgres:** there's none on this computer, so the search nit, the writing lock and the migration on Postgres were only read.
- **Render and the real Supabase:** nothing has been deployed, and I didn't try Supabase's limit on renewals.
- **The checks:** I didn't run `npm run check` again. The code is the same as when it last passed in full, because the commit since then changed only documents and the secret scan's settings.
- **The tests:** I read the ones that bear on the findings, not all of them.

The browser trial left its page snapshots in `.playwright-mcp/`, which git ignores. Its database is in the scratchpad.
