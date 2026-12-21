# Plan: sign-in, search and a user menu

How to build what's in `docs/changes/multi-user/intent.md`, as `docs/spec.md` and its area files describe it. Codes such as U1 and F3 are the spec's requirement numbers, and its index says which area file each one is in. The brand is in `.claude/skills/brand/SKILL.md`.

Three things make this change risky: it rebuilds the tables of a database that already has records in it, it runs the same code on two kinds of database, and it puts the app on the web. The uncertain parts were tried outside the repo before writing this, and [Risks](#risks) says what that showed.

## Files that change

There are six parts, A to F. No file is in two parts, so each part can be built by a different agent. Part A belongs to the lead, the agent that hands out the other parts and puts their work together. It keeps the few files that more than one piece of work needs to change: the libraries, the lint settings, the colors, the documents, and the two places where one part's work goes into another's. Parts B to F each belong to one phase.

| Part | What it is | Phase |
|---|---|---|
| A | The lead's files | A little in each phase |
| B | The database and who did what | 1 |
| C | The shared app | 1 |
| D | Signing in, names and dates, in the browser | 1 |
| E | Search | 2 |
| F | The menu and the theme | 3 |

If one agent builds everything, it follows the same order, one part at a time.

### Part A: the lead's files

| File | What changes | When |
|---|---|---|
| `pyproject.toml`, `uv.lock` | psycopg, Alembic, tzdata, and PyJWT with cryptography | First, before parts B and C start |
| `frontend/package.json`, and `package-lock.json` at the top of the repo | `@supabase/auth-js` and `@date-fns/tz`, and a `build` command | First, before part D starts |
| `eslint.config.js` | Skips `frontend/dist`, which the build makes. Stops `date-fns` being used outside `lib/dates.ts`, so every date goes through the team's time zone. | The first at the start of phase 1, the second when the top bar's date moves |
| `backend/routes.py` (new) | The list of everything under `/api`, moved out of `app.py`: `/api/stages` and each part's router | Phase 1, with `people` added. Phase 2, with `search`. |
| `frontend/src/index.css` | A new color, if a part asks for one. None is expected: the new screens can use the colors there now. | When asked |
| `frontend/src/components/layout.tsx` | The top bar | Phase 1: the date comes from `lib/dates.ts`. Phase 2: `TopSearch` before the date, in a space that takes the room that's left. Phase 3: `UserMenu` in place of the dark mode button. |
| `docs/STATUS.md` | What's built and checked, and how to start each app | The end of each phase |
| `docs/TECH_STACK.md` | Both databases, the new libraries and commands, and where raw SQL is allowed | Phase 1 |
| `AGENTS.md` | `npm start` uses the live data, unit tests take under a second, and the end-to-end tests' new running time | Phase 1 |
| `.claude/agents/ui-check.md` | Signs in as Alex Rivera, and changes the theme with the menu | Phase 1, then phase 3 |
| `docs/spec.md`, `docs/specs/` | Already describe the change. They change only if a part builds something differently, and that part tells the lead. | The end of each phase |

### Part B: the database and who did what

The backend's records, who's asking, and the team's time zone, on SQLite and on Postgres.

| File | What changes |
|---|---|
| `backend/migrations/` (new) | Alembic's `env.py` and one migration, `0001_people.py` |
| `backend/tables.py` | `people`, the new columns, and a name for every rule |
| `backend/db.py` | Opens SQLite or Postgres, brings the tables up to date, and makes writers take turns |
| `backend/copies.py` (new), `commands.py` | Saving a copy moves out of `commands.py`, because starting the app needs it too |
| `backend/app.py`, `__main__.py` | The check on every request under `/api`, the 401, and `/app-settings`. `create_app` takes a database address and a way of signing in. The list of routes moves to `routes.py`. |
| `backend/teammates.py` (new) | The made-up teammates, their ids, and the local app's way of signing in |
| `backend/people.py` (new) | Who's asking, `/api/me`, and giving a name |
| `backend/names.py` (new) | Comparing and ordering names, the same on both databases |
| `backend/settings.py`, `clock.py` | The team's time zone, `Asia/Kolkata`, and every date worked out in it |
| `backend/records.py`, `organizations.py`, `contacts.py`, `deals.py`, `deal_rules.py`, `activities.py`, `timelines.py` | Who added and last changed each record, and who moved each deal |
| `backend/schemas.py` | The largest id, and a character that Postgres can't take |
| `backend/sample_data.py`, `backend/tests/large_data.py` | The teammates, and who did what |
| `backend/tests/conftest.py`, `test_app.py`, `test_restart.py`, `test_database.py`, `test_commands.py`, `test_sample_data.py`, `test_undo.py`, `test_records.py`, `test_timelines.py` | Signed in as a teammate, with the Supabase settings set to values that can't work, and the tests in [Proof](#proof) |
| `backend/tests/test_migrations.py`, `test_people.py`, `test_who.py`, `test_time_zone.py`, `before_sign_in.sql` (new) | The tests in [Proof](#proof), and an older database to upgrade |

`dashboard.py`, `figures.py` and `stages.py` stay as they are.

### Part C: the shared app

The backend of the app the team uses: Supabase's sign-in, the built pages, and Render.

| File | What changes |
|---|---|
| `backend/sign_in.py` (new) | Checks a Supabase token and turns it into a person's id |
| `backend/shared_settings.py` (new) | Reads and checks the three Supabase settings. Only `shared.py` uses it. |
| `backend/shared.py` (new) | `python -m backend.shared`, which runs the shared app, and `python -m backend.shared check` |
| `backend/pages.py` (new) | Hands out the built frontend |
| `package.json` | The `build` and `start` commands |
| `render.yaml` (new) | The web service on Render |
| `backend/tests/test_sign_in.py`, `test_shared_settings.py`, `test_shared_app.py`, `pretend_supabase.py` (new) | The tests in [Proof](#proof), and the pretend Supabase for the end-to-end tests |

### Part D: signing in, names and dates, in the browser

| File | What changes |
|---|---|
| `frontend/src/lib/app-settings.ts`, `session.ts` (new) | What the browser needs before signing in, and signing in, renewing and signing out |
| `frontend/src/components/sign-in-gate.tsx`, `pages/sign-in.tsx`, `pages/your-name.tsx` (new) | Which of the sign-in screen, the name screen and the app to show |
| `frontend/src/components/waking.tsx`, `added-by.tsx` (new) | The message in R5, and the line in P5 |
| `frontend/src/app.tsx`, `lib/api.ts`, `lib/queries.ts`, `lib/types.ts` | The gate round the app, the token on every request, and `useMe` |
| `frontend/src/lib/dates.ts`, `lib/forms.ts`, `components/activity-form.tsx` | Dates in the team's time zone, and the date for the top bar |
| `frontend/src/components/timeline.tsx`, `recent-activity.tsx`, `pages/organization.tsx`, `contact.tsx`, `deal.tsx` | Who added and changed what |
| `frontend/vite.config.ts` | Passes `/app-settings` on to the backend |
| `frontend/src/test-utils.tsx`, `test-setup.ts` | Someone signed in. Tests wait up to five seconds for something to show, where it's one now. |
| `frontend/src/components/delete-dialog.test.tsx` | Its three tests that take over a second |
| The tests beside the files above | `app.test.tsx`, `api.test.ts`, `dates.test.ts`, `activity-form.test.tsx`, `timeline.test.tsx`, `dashboard.test.tsx` and the three record pages' tests change. The others are new. |
| `e2e/playwright.config.ts`, `settings.ts` | Every test signed in as Alex Rivera, the team and the browser in different time zones, and a second server for the shared app |
| `e2e/axe.ts` (new), `accessibility.spec.ts` | The accessibility checks move into `axe.ts`, so parts E and F can use them. The sign-in screens are added. |
| `e2e/activities.spec.ts`, `dashboard.spec.ts`, `won-and-lost.spec.ts`, `privacy.spec.ts` | Dates in the team's time zone, and `/app-settings` |
| `e2e/dates.ts`, `sign-in.spec.ts`, `teammates.spec.ts`, `time-zone.spec.ts`, `shared-app.spec.ts` (new) | The new end-to-end tests |

### Part E: search

| File | What changes |
|---|---|
| `backend/search.py`, `backend/tests/test_search.py` (new) | `GET /api/search` |
| `frontend/src/components/top-search.tsx`, `top-search.test.tsx`, `lib/search.ts` (new) | The box, the list and its requests |
| `frontend/src/components/ui/popover.tsx`, `ui/command.tsx` | What the list needs from the shared pieces |
| `e2e/search.spec.ts` (new), `speed.spec.ts`, `layout.spec.ts` | F1 to F6, the half second in N1, and the top bar at 1280 pixels |

### Part F: the menu and the theme

| File | What changes |
|---|---|
| `frontend/src/components/user-menu.tsx`, `user-menu.test.tsx`, `ui/menu.tsx` (new) | The button and its menu |
| `frontend/src/lib/theme.ts`, `theme.test.ts` (new) | Light, Dark and System |
| `frontend/src/components/mode-button.tsx`, `mode-button.test.tsx` | Deleted, once the lead has put the menu in the top bar |
| `frontend/index.html` | System is read before the first draw |
| `e2e/app.ts` | `openIn` and the other theme helpers go through the menu, under the same names |
| `e2e/theme.spec.ts` (`mode.spec.ts` renamed), `user-menu.spec.ts` (new) | G7, G8, U7 and U8 |

### Where the parts meet

Each part works to these, so it can be built before the parts it meets are finished.

| What | Its shape | Made by |
|---|---|---|
| The token | `Authorization: Bearer ...` on every request under `/api`. On the local app it's the teammate's id. | B, C, D |
| The made-up teammates' ids | `made-up-alex`, `made-up-jordan`, `made-up-sam`, and `made-up-new` for the one with no name. Supabase gives out UUIDs, so it can never give one of these. | B |
| `create_app(address, sign_in)` | The address is a SQLite path or a Postgres address. `sign_in` turns a token into a person's id, or nothing, and says what `/app-settings` holds besides the time zone. `teammates.py` has the local one and `sign_in.py` the Supabase one. The shared app also gives it the built pages and its host name. | B |
| `request.state.user_id` | Set by `app.py` once the token has been checked | B |
| `people.Me` | What a route asks for to get the signed-in person's id in `people`. It refuses with a 403 if they haven't given a name. | B |
| `names.key(text)` | The same text for "CAFÉ" and "café", for matching and ordering | B |
| `router` | Each module with routes under `/api` has one, and `routes.py` lists them | A |
| `GET /app-settings`, local | `{"time_zone", "teammates": [{"user_id", "name"}]}`, with `null` for the one with no name | B |
| `GET /app-settings`, shared | `{"time_zone", "supabase": {"url", "key"}}` | C |
| `GET`, `POST /api/me` | `{"name"}`, or `null` in it | B |
| One record | Gains `created_by_name`, `updated_at` and `updated_by_name` | B |
| One timeline entry | Gains `by`, a name | B |
| `GET /api/search?q=` | `{"organizations", "contacts", "deals"}`, each `{"total", "found": [...]}` with the id, the name and what F4 shows under it | E |
| `session.ts` | `token()`, `renew()`, `signOut()`, and who's signed in | D |
| `useMe()` in `queries.ts` | The signed-in person's name | D |
| `todayInWords()` in `dates.ts` | Today's date in the team's time zone, as the top bar shows it | D |
| `TopSearch`, `UserMenu` | Components that take no props | E, F |
| `e2e/axe.ts` | `check(page, screen)` and `tabTo(page, name)` | D |
| `e2e/app.ts` | Keeps `MODES` and `openIn(page, mode)` | F |
| The pretend Supabase | `uv run python -m backend.tests.pretend_supabase`, after `npm run build`, on a port in `e2e/settings.ts` | C |

### Why each new library

The intent allows a new library only if the plan makes the case for it.

| Library | Why it's needed |
|---|---|
| psycopg | SQLAlchemy needs a driver to reach Postgres. This is the one it uses by default now. |
| Alembic | Changes the tables of a database that has records in it, in order, and remembers which changes have run. It's SQLAlchemy's own tool. |
| PyJWT, with cryptography | Checking a signature is easy to get subtly wrong, and a mistake lets anyone in. |
| `@supabase/auth-js` | Renews the sign-in on time, once, across several tabs. It's only the sign-in part of Supabase's library. |
| `@date-fns/tz` | Turns a typed date and time into a moment in another zone, including the days clocks change. It's made for the `date-fns` we have. |
| tzdata | Windows has no list of time zones for Python. Without this, `Asia/Kolkata` fails on this computer. |

The two in the browser add 26 kB to the 384 kB of code it downloads now, both compressed.

## Order of work

There are three phases, in the order the intent asks for. Each one ends with something that works, its end-to-end tests passing and `npm run check:quick` passing, so it's a good place to stop. The product owner makes the commits.

Within a phase, the parts can be built at the same time by different agents. The lead hands them out, makes its joins, and runs the phase's checks. Each part writes its tests along with its code and runs them as it goes, and uses the brand skill for every screen.

### Phase 1: sign-in and the database

Parts B, C and D. Covers U1 to U10, P5, A1, A5, H7, G9, C1 to C5, S1, S5, R1 to R5, and the team's time zone.

1. **The lead** adds the libraries and the build command, makes the lint settings skip `frontend/dist`, and makes `routes.py` from the list in `app.py`, with `people` added.
2. **Parts B, C and D start together.** B should finish first, because the other two try their work against it: C builds the shared app on B's `create_app`, and D's end-to-end tests need B's routes. Their unit tests don't need each other.
3. **The lead** puts the date from `lib/dates.ts` in the top bar, stops `date-fns` being used anywhere else, and updates the documents.

#### Part B: the database and who did what

1. **The tables.** Each rule and link gets a name, because Alembic can't keep one without it when a later change rebuilds a SQLite table.
2. **The migration.** There's one, and it copes with both kinds of start. With none of Accountable's tables it makes all six. With today's five it reads the rows, drops the tables, makes the new ones and puts the rows back, credited to Alex Rivera, with `updated_at` the same as `created_at`. It then puts back SQLite's id counters. It has its own copy of the old and new tables, so it still does the same thing after `tables.py` changes.
3. **Starting.** `Database` takes an address and opens SQLite or Postgres. Migrations and loading the sample data are one save, so a start that fails part-way leaves nothing behind. A SQLite database that has tables and needs changing is copied first (C5). If the database is from a newer version of Accountable, the app says so and doesn't start.
4. **Row-level security.** After any migration on Postgres, `env.py` turns it on for every table it finds, Alembic's own included, so a later migration can't forget.
5. **Taking turns.** On Postgres, every save starts with `pg_advisory_xact_lock`, so two copies of the backend wait for each other. Leave Postgres's isolation level as it is: a stricter one would read what was there before the wait. Each copy opens at most five connections, because Supabase's free plan allows 15. It checks each one before using it, and always asks for encryption.
6. **The four differences on Postgres** that the trial found, each with a fix and a test:

   | What | On SQLite | On Postgres | The fix |
   |---|---|---|---|
   | An id of 99999999999, in an address or a link | 404 or 422 | 500 | The largest id accepted is 2,147,483,647 |
   | A hidden character, number 0, in some text | Saved | 500 | Refused with the same message as half an emoji |
   | Names in order | A to Z by character | Its own order, which changes with the server's language | Put in order in Python with `names.key` |
   | Undoing two wins when a third deal was added straight into Won | The contact stays a customer | They go back to a lead | Say where the blank comes in `restore_status`'s order: first |

7. **Who's asking.** In `app.py`, beside the check that refuses other websites, a check before everything else answers 401 to any request under `/api` without a good token. It runs before FastAPI looks at the request, so broken JSON, a wrong method and an unknown address get the 401 too. `/app-settings` is the only other address that answers with data. On the local app it lists the teammates with the name each one has now.
8. **Who did it.** Routes ask for `people.Me` and pass it on. Two helpers in `records.py` give the columns for a new record and for a changed one. A change compares what was sent with what's there, so saving a form with nothing changed doesn't count. `sign-in.md` lists what counts.
9. **Time zone.** `clock.py` works out every date with `ZoneInfo`, and nothing calls `astimezone()` without a zone.
10. **Sample data and commands.** A sample deal's last change is its last move, so its page and its timeline agree. `clear` keeps `people`. `seed` puts the three teammates back as they were.
11. **The slow test.** `test_restart.py` starts the whole server twice. It becomes the app closed and opened again in the same process, because the end-to-end tests already start the real one.
12. Try the trial's list of requests again on a throwaway Postgres, with a script in `tmp/`, which git ignores.

#### Part C: the shared app

1. **Settings.** `shared_settings.py` checks the three, and names the wrong one without printing its value. It refuses a key that starts with `sb_secret_`, because this key goes to every browser. Only `shared.py` reads the settings, so nothing else can reach Supabase.
2. **Tokens.** `sign_in.py` accepts ES256 and RS256 only, from this project, for `authenticated`, in date, and never an anonymous user. It allows a clock that's 30 seconds out. It fetches the project's public keys once and keeps them, and fetches them again for a key name it hasn't seen, at most once every 30 seconds. If they can't be fetched, the answer is a 503.
3. **The built pages.** Files with a fingerprint in their name are kept by the browser for good, and the page itself is always asked for again. Any other address gives the page, apart from `/api` and `/app-settings`.
4. **Where it listens.** On Render: every address, on `PORT`, answering only to `RENDER_EXTERNAL_HOSTNAME`. Anywhere else: this computer only, as now.
5. **`npm start`** checks the settings, builds, then runs the shared app:

   ```
   uv run --env-file .env python -m backend.shared check
   npm run build
   uv run --env-file .env python -m backend.shared
   ```

   Only these commands name `.env`, so nothing else reads it. The check comes first because a build takes about 10 seconds. If there's no `.env`, uv says so and stops.
6. **`render.yaml`.** The Python runtime, the free plan, `autoDeployTrigger: checksPass`, and `sync: false` for the three settings. The health check is `/app-settings`, which answers only once the migrations have run and doesn't use the database, so a paused Supabase project can't make Render restart the app over and over. `region` is `singapore`, the nearest to India, until it's checked against the Supabase project.
7. **The pretend Supabase.** `pretend_supabase.py` runs the real shared app, with the real token checks and the built pages, on a SQLite file and a made-up sign-in service. Part D's `shared-app.spec.ts` uses it.
8. Go through the trial's requests once more on the throwaway Postgres, this time through `backend.shared`.

#### Part D: signing in, names and dates, in the browser

1. **The gate.** It's outside the router, so the address never changes and a link to a record still works after signing in. It shows, in order: loading, the sign-in screen, the name screen, the app.
2. **The sign-in screen.** On the local app, the list of teammates (U9). On the shared app, the email and password, with the messages in U3. Both follow the layout in `sign-in.md`.
3. **The token.** `api.ts` adds it to every request. After a 401 it renews and asks once more, then signs out. If Supabase refuses to renew, `session.ts` signs out itself, because auth-js would keep that person signed in until the token runs out. Signing out empties everything loaded and closes any message. Other tabs hear about it through local storage.
4. **Waking up (R5).** One place counts how long requests have waited, so screens and saves both show the message. Render's documents don't say what a request gets while the app wakes. If it's something other than JSON, loading keeps trying for 90 seconds. A save is never sent again by itself, because it might have worked.
5. **Names** on record pages, timelines and the dashboard.
6. **Dates.** `lib/dates.ts` keeps the team's zone, set from `/app-settings`. Every function in it uses that zone and gives times in UTC, because `forms.ts` compares them as text. The activity form names the zone only if the computer's clock shows a different time from the team's. It compares the times and never the names, because Chrome calls `Asia/Kolkata` `Asia/Calcutta`.
7. **The slow tests.** The three in `delete-dialog.test.tsx` wait for real retries, so they get a pretend clock, as `app.test.tsx` has.
8. **The end-to-end tests.** Each test starts signed in as Alex Rivera, with the browser storage that choosing Alex Rivera leaves behind, set in `playwright.config.ts`. The app runs with the team in `Pacific/Kiritimati` and the browser in `America/Los_Angeles`. Those are on different days for about 22 hours in every 24, so every existing test checks the date rules too. `shared-app.spec.ts` runs the built app against part C's pretend Supabase.

**Done when:** signed out, nothing but the sign-in screen can be reached, and signed in, every old end-to-end test passes. `shared-app.spec.ts` passes. A copy of your own `data/accountable.db` opens with everything in it, and every answer in the Postgres trial is the same as on SQLite. The shared app isn't run against the real Supabase project here: that's the product owner's step, because the first start makes the tables there.

### Phase 2: search

Part E. Covers F1 to F6, and N1's half second.

1. **The backend** reads the ids and names of all three kinds, matches and orders them with `names.key`, then reads the rest for the 15 it shows.
2. **The box** is cmdk's, with its own filtering off, in a popover that leaves the focus in the box. Its role is `combobox`, so the `searchbox` that the tests look for is still the table's own.
3. **The count** for screen readers is only on the page while the list is open, because several tests expect one `status` on the dashboard.
4. Each answer is kept under the text it was for, so a late one can't replace a newer one.
5. **The lead** adds `search` to `routes.py` and puts `TopSearch` in the top bar once the part's unit tests pass. The part then finishes its end-to-end tests.

**Done when:** `search.spec.ts` passes, and the box fits at 1280 pixels with no sideways scrolling.

### Phase 3: the user menu

Part F. Covers G7, G8, U7 and U8.

1. **`lib/theme.ts`** keeps the choice under the same name as now, `accountable-mode`, so a choice of dark still counts. It listens to the device while System is chosen.
2. **`index.html`** reads System before the first draw.
3. **The menu** is Radix's, with the three themes as a choice of one. It mustn't lock the page's scrolling, or the screen would move when it opens. Choosing a theme closes it and leaves the focus on the button. "Sign out" uses `session.ts`.
4. **The lead** puts `UserMenu` in the top bar in place of the dark mode button, once the part's unit tests pass. The part then deletes the old button and its tests, and keeps every check in `mode.spec.ts`, now through the menu.

**Done when:** `theme.spec.ts` and `user-menu.spec.ts` pass, and the accessibility checks pass in both modes on the sign-in screens, the menu and the search results.

Then the lead finishes:

1. Run `npm run check`, and send each failure to the part that owns the file.
2. Time the unit tests, and fix any that take a second.
3. Check the area files against what was built, and bring `docs/STATUS.md` up to date.

**Finished when:** `npm run check` passes, and the app is ready for the product owner's check at the end of [Proof](#proof).

## Risks

### What could go wrong

Most costly first.

| Risk | What we do about it |
|---|---|
| **Someone's own records are damaged when their database is upgraded.** | The trial's way of doing it, in one save that undoes itself. A copy is saved first, and where it is gets printed. `test_migrations.py` compares every value before and after, on a database from today's version. |
| **Someone who isn't signed in reaches the records.** | The check is in one place, in front of every route. A test goes through the app's own list of routes, so a new one is covered without anyone remembering. |
| **A secret reaches the browser or a log.** The publishable key and the secret one are easy to mix up. | The app refuses to start with a secret key. No message prints a setting's value, and a test looks for them in what's printed. |
| **Something works on SQLite and breaks on Postgres.** Nothing in `npm run check` would notice. | Four were found and fixed. Parts B and C try a real Postgres. The spec says to run `npm start` before merging a change to the tables. |
| **The local app or a test reaches Supabase.** | Only `shared.py` reads the settings. The backend's tests and the end-to-end tests run with the three set to values that can't work, so anything that used them would fail. |
| **Two parts disagree about where they meet,** because they're built at the same time. | [Where the parts meet](#where-the-parts-meet) fixes each shape before they start. Each phase ends with end-to-end tests that go through all of its parts. |
| **A join breaks the app while a part is half done.** | The lead joins a part only once its unit tests pass, and runs `npm run check:quick` after each join. |
| **The Supabase project still signs with its old shared secret.** Then every sign-in would be refused. | Before the product owner's check, they open `/auth/v1/.well-known/jwks.json` at the project's address. If its list of keys is empty, "Migrate JWT secret" and then "Rotate keys" in the dashboard fix it. |
| **Going back to `main` after an upgrade.** The old code can't add records to the new tables. | `docs/STATUS.md` says to put back the copy that was saved. |
| **Tests pass because everyone's in one time zone.** India has no daylight saving, so `Asia/Kolkata` alone would hide a lot. | The end-to-end tests run with the team and the browser on different days, and the backend's tests put the team, the server and UTC on three different days. |
| **Render's Python service may ignore the Node version we ask for.** Its documents don't say. | Its usual one is 24.24, and we need 24 or later, so either works. The first deploy's log shows which. |
| **Slower tests.** Every database now starts with a migration, and the end-to-end tests build the app. | A new database takes about 15 ms. The build adds about 10 seconds to each end-to-end run, and `AGENTS.md` gets the new time. |
| **A slow computer fails a good test.** It has happened once already. | Tests wait up to five seconds for something to show. That only changes how patient they are, and nothing they check. |
| **The secret scan stops at a made-up token or key in a test.** | Tests make them as they run, and none is written in a file. |
| **The secret scan reads the built files in `frontend/dist`.** On Windows it already reads `.venv`, which git ignores, so it may read these too, and a library's code could look like a key. | They hold no secrets, because the key reaches the browser from `/app-settings` and isn't built in. If the scan stops there, the lead asks the product owner before adding `frontend/dist` to `.gitleaks-files.toml`. |

### What this could break

- The local app asks who you are the first time you open it.
- Links, bookmarks and the choice of dark mode all still work.
- `npm run dev`, `seed` and `clear` work as they do now. The first start after this change rebuilds the tables.

### What the trials showed

Each was run on this computer, with the repo unchanged: the app's real sample data in SQLite, a throwaway Postgres 19, and a pretend Supabase.

| What was tried | What happened | What the plan does |
|---|---|---|
| Alembic's usual way of changing a SQLite table, on a copy of the sample data | **All 145 activities and 175 stage changes were deleted, and every deal lost its organization.** With foreign keys off they stayed, but the rules on values were gone and ids could be used twice. | The migration reads every row, drops the tables, makes the new ones and puts the rows back |
| That way instead | Every value, link, rule and id counter was kept, in about 35 ms. When it was made to fail at the end, nothing had changed. | |
| Today's backend on Postgres | Every screen's data, a move and its Undo were the same as on SQLite. Four other things weren't. | Each gets a fix and a test in part B |
| The publishable key's role reading a table | It read all of them until row-level security was on, then none. The app still read them. | Security goes on for every table, Alembic's own too |
| FastAPI's usual way to require a sign-in | A signed-out request with broken JSON got a 422, an unknown address a 404 and a wrong method a 405 | The token is checked before FastAPI looks at the request |
| A token issued 5 seconds ahead of this computer's clock | Refused, so a computer whose clock is a little slow couldn't sign in | Allow 30 seconds |
| Renewing for someone who's been removed | Supabase's library says no, but keeps them signed in until the token runs out | `session.ts` signs them out itself |
| Chrome's name for this computer's time zone | `Asia/Calcutta`, the old name for `Asia/Kolkata` | Compare the time, never the name |
| A typed time, turned into text | It ends in `+05:30`, where `forms.ts` compares it as text with one that ends in `Z` | `lib/dates.ts` always gives UTC |
| Linting after a build | ESLint doesn't skip `frontend/dist` | The lead adds it first |

### What we decided against

- **Empty versions of the search box and the menu, made in phase 1,** so the top bar would change only once. Two parts would then change the same file. The lead adds each one when it's ready instead.
- **Testing on Postgres in `npm run check`.** The intent keeps the tests on SQLite, and it would need Postgres on every computer.
- **Asking Supabase about every request.** Someone removed would lose access at once, but every request would wait for another one, and the app would stop whenever Supabase's sign-in did.
- **All of Supabase's library, in the browser or the backend.** We only need the sign-in. The records go through our own API.
- **Letting the database ignore capitals.** The two do it differently, and SQLite only knows A to Z.
- **Two migrations, one for today's tables and one for the new ones.** A new database would make tables only to rebuild them.
- **A test that fails when a unit test takes a second.** GitHub's computers are much slower, so it would fail there for no good reason. The lead times them at the end.

## Proof

`npm run check` runs everything here except the last two lists. A requirement counts as done when its tests pass and it has been seen working in the browser. Before trusting a new test, break what it checks and see it fail, as `AGENTS.md` says.

### Unit tests for the backend, with pytest

| File | Part | What it proves |
|---|---|---|
| `test_migrations.py` (new) | B | **An older database** (`before_sign_in.sql`, with gaps in its ids, blank fields and a win that can be undone): every old value is the same, everything is credited to Alex Rivera, ids already used aren't used again, and the win can still be undone. A copy is saved first and its place printed. If the copy or the migration fails, nothing has changed and the app doesn't start. |
| | | **A new one:** the tables match `tables.py`, rules included. Starting again changes nothing. A database from a newer version is refused, with the reason. |
| | | **Postgres:** security is turned on for every table and Alembic's own. The address is turned into one psycopg takes, with encryption. |
| `test_people.py` (new) | B | A name is asked for once, trimmed and required. A second one changes nothing. Until then every route but `/me` is a 403. |
| `test_who.py` (new) | B | Every row in the "counts" and "doesn't count" table in `sign-in.md`, with a different teammate making each change. A request that says who it's from is refused. |
| `test_time_zone.py` (new) | B | With the team, the server and UTC on three different days: what a win's close date is, what can't be in the future, the month a win falls in, and whether Undo still works just after midnight. |
| `test_app.py` | B | Signed out, every route in the app's own list is a 401, and so are broken JSON, a wrong method and an unknown address. `/app-settings` lists the teammates and the time zone. The checks on other websites and host names still hold. |
| `test_records.py`, `test_undo.py` | B | The four differences on Postgres |
| `test_database.py`, `test_commands.py`, `test_sample_data.py`, `test_timelines.py` | B | S1, S5 and C2, with `clear` keeping the teammates and `seed` putting them back, and names in timelines |
| `test_restart.py` | B | The records are still there after the app closes and opens again, in under a second |
| `test_sign_in.py` (new) | C | A good token is accepted. Refused: none, a wrong signature, another project's, one that's run out, the wrong audience, an anonymous user's, HS256, "none", a key that isn't known, and a teammate's id. A clock 20 seconds slow still works. New keys are fetched when a new name turns up, and a flood of made-up names doesn't cause a flood of requests. If the keys can't be fetched, it's a 503. |
| `test_shared_settings.py` (new) | C | Each setting missing, still an example, or of the wrong kind is named. A secret key is refused. No value is printed. |
| `test_shared_app.py` (new) | C | The page for any address, the files, a 404 for an unknown file, only its own host name, and what `/app-settings` holds. Starting the local app doesn't load `shared_settings.py`. |
| `test_search.py` (new) | E | F2 to F4: part of a name, capitals, accents, a "%", the order, 5 at most with the total, blank text, and 200 characters |

### Unit tests for the frontend, with Vitest

| File | Part | What it proves |
|---|---|---|
| `session.test.ts` (new) | D | Signing in, a wrong password, too many tries and no connection. A renewal that fails for lack of a connection keeps you signed in, and one that's refused signs you out. Signing out works offline, and in another tab. |
| `api.test.ts` | D | The token goes with every request. After a 401 it renews and asks once more, and only once. An answer that isn't JSON. |
| `sign-in.test.tsx`, `your-name.test.tsx` (new) | D | U2, U3, U6 and U9: the messages, the email that stays, the list of teammates, and the name |
| `sign-in-gate.test.tsx` (new) | D | The right screen for each state. Nothing loaded for one person is there for the next. |
| `waking.test.tsx` (new) | D | R5 for a screen and for a save, after 5 seconds, on the shared app only |
| `dates.test.ts`, `forms.test.ts` (new), `activity-form.test.tsx` | D | Every date function with the team's zone ahead of and behind the computer's. The zone is named when the time differs, and not for `Asia/Calcutta`. |
| `timeline.test.tsx`, `dashboard.test.tsx`, and the three record pages' tests | D | P5, A5 and H7, with the second half of P5 only after a change |
| `delete-dialog.test.tsx` | D | The same checks as now, each in under a second |
| `top-search.test.tsx` (new) | E | F3 to F6: one request after typing stops, a late answer ignored, nothing found, a failure and trying again |
| `user-menu.test.tsx`, `theme.test.ts` (new) | F | Initials for one, two and three words. The three themes, the device changing while System is chosen, and a browser that won't keep the choice. |

### End-to-end tests, with Playwright

| File | Part | What it proves |
|---|---|---|
| `sign-in.spec.ts` (new) | D | U1, U5, U6 and U9: signed out, all five sections, a record and an unknown address show the sign-in screen, and then the address that was opened. A refresh and a new tab stay signed in. "New teammate" is asked for a name once, and it shows on what they add. |
| `teammates.spec.ts` (new) | D | U10, P5, A5 and G9: one teammate adds a deal, another moves it, and the names are right on its page, its timeline and the dashboard |
| `time-zone.spec.ts` (new) | D | The date in the top bar, a win's close date and "Today" are the team's, with the browser on another day |
| `shared-app.spec.ts` (new) | D | The built app, against the pretend Supabase: U2 to U4, a link to a record, signing in again when the token runs out, someone removed, and refresh on any address |
| `accessibility.spec.ts` | D | Both sign-in screens, the name screen and the new names, in both modes |
| `activities.spec.ts`, `dashboard.spec.ts`, `won-and-lost.spec.ts` | D | Everything they check today, with the dates in the team's zone |
| `privacy.spec.ts` | D | Another website still can't read anything, `/app-settings` included |
| `search.spec.ts` (new) | E | F1 to F6, with an organization, a contact and a deal each opened by part of its name in the wrong capitals, and by keyboard only. The results pass the accessibility checks in both modes. |
| `layout.spec.ts`, `speed.spec.ts` | E | The top bar at 1280 pixels. Search within half a second of the last letter, with 1,500 records. |
| `theme.spec.ts` (was `mode.spec.ts`) | F | G7 and G8: everything it checks today, through the menu. System follows the device while the app is open, and opens dark on a dark device without a white flash. |
| `user-menu.spec.ts` (new) | F | U7 and U8: the menu is on every screen. Signing out reaches another tab, and Back shows nothing from before. The open menu passes the accessibility checks in both modes. |

### Where each success criterion is proved

| Criterion | Proof |
|---|---|
| 1, 8: nothing touches Supabase | The settings that can't work, in the backend's tests and the end-to-end tests. The end-to-end tests also fail on any request that leaves this computer. |
| 2: signed out, refused | `test_app`, `sign-in`, `shared-app` |
| 3: who added it | `test_who`, `teammates` |
| 4: search | `test_search`, `search` |
| 5: the theme | `theme.test`, `theme.spec` |
| 6: the built app, signed in against Supabase | `shared-app`, then the product owner's check |
| 7: asked for a name once | `test_people`, `sign-in` |
| 9: the team's midnight | `test_time_zone`, `dates`, `time-zone` |
| Unit tests under a second | Timed by the lead at the end |

### Checked by hand during the build

- The backend on a throwaway Postgres, outside the repo, in parts B and C.
- A copy of the real `data/accountable.db`, upgraded, in part B. The file itself isn't opened.
- The time each unit test takes: `uv run pytest --durations=10`, and Vitest's own report.
- The sign-in screens, the menu and the search results, in both modes, at 1280 and 1440 pixels.

### Checked by the product owner

1. Start the app with `npm run dev`. It says it saved a copy of your data. Choose Alex Rivera, and check that your records are all there.
2. Sign out and choose "New teammate". Give a name, add a contact, and look at its page.
3. Search for part of a name in the wrong capitals, and open it with the keyboard.
4. Choose System, then change your device between light and dark.
5. Run `uv run course/check_supabase.py`. It checks the three settings and that sign-ups are off.
6. Run `npm start`, open <http://localhost:8000> and sign in with the email and password you added in Supabase. This makes the tables in your real Supabase project and fills them with the sample data.
7. Go through the nine success criteria in the intent.
8. Check in Supabase's dashboard that row-level security is on for every table. Its advisor will mention that the tables have no policies. That's on purpose: it's what keeps everyone out.
9. Before the first deploy, compare `region` in `render.yaml` with your Supabase project's. It can't be changed later.
