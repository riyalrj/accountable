# Plan: building the Accountable MVP

This plan turns `docs/intent.md` and `docs/spec.md` into a build that a fresh session can follow from start to finish. The spec says what the app does. This plan says which files to write, in what order, what could go wrong and which tests prove it works. If the two disagree, the spec wins, and whichever document is wrong gets fixed.

Rules for the build:

- Work through the phases in order. A phase is finished when its own tests pass and `npm test` passes as a whole.
- Leave the commits to the student. The end of each phase is a good point for them to commit.
- If part of the spec doesn't work as written, change as little as possible, update `docs/spec.md` in the same phase and note it in `docs/STATUS.md`.
- Business rules live only in `backend/accountable/rules.py`. The frontend shows what the API returns.
- Add Python packages with `uv add` and run Python with `uv run`. No emojis in code, output or logs. Labels and messages follow the tone section of the spec.
- The mockups are for reference only. The app doesn't import `docs/mockups/mockup-kit.js` or `mockup-base.css`. It copies their measurements and colors into its own theme.

## Files that change

Nothing is built yet, so almost every file is new. Nothing that already works can break. The real danger is the build drifting away from the agreed spec, which is why the rules above say to update the spec when the build has to differ.

### Root

| File | What it holds |
|---|---|
| `package.json` | npm workspaces (`frontend`), the scripts below, and the dev dependencies for the end-to-end tests: `@playwright/test` and `@axe-core/playwright` |
| `package-lock.json` | Written by npm |
| `pyproject.toml` | The Python project `accountable`, built with hatchling from `backend/accountable` so that `uv sync` installs it and `accountable.*` imports work from the repo root. Dependencies: `fastapi`, `uvicorn[standard]`, `sqlalchemy`, `faker`. Dev group: `pytest`, `httpx`. pytest settings: `testpaths = ["backend/tests"]`. |
| `uv.lock` | Written by uv |
| `.python-version` | `3.12`, so uv fetches and uses Python 3.12 |
| `playwright.config.ts` | `testDir: "e2e"`, Google Chrome (`channel: "chrome"`), one worker, and the two test servers |
| `scripts/dev.mjs` | The one command, `npm run dev` (Phase 1) |

| npm script | Runs |
|---|---|
| `dev` | `node scripts/dev.mjs` |
| `seed` | `uv run python -m accountable.seed` (`npm run seed -- --yes` passes `--yes` through) |
| `test` | `npm run test:backend && npm run test:frontend && npm run test:e2e` |
| `test:backend` | `uv run pytest` |
| `test:frontend` | `npm --workspace frontend run test`, which type-checks and then runs `vitest run` |
| `test:e2e` | `playwright test` |

### Ports, paths and settings

| | The app | The tests |
|---|---|---|
| Backend | `127.0.0.1:8000` | `127.0.0.1:8100`, and `8101` for the restart test |
| Frontend | `127.0.0.1:5173` | `127.0.0.1:5180` |
| Database | `backend/data/accountable.db` (the folder is created if missing) | `tmp/e2e.db` and `tmp/restart.db` for Playwright, and a new file in pytest's temp folder for each pytest test |

Two environment variables, each read in one place: `ACCOUNTABLE_DB` (the database file, read in `settings.py`) and `ACCOUNTABLE_API_URL` (where Vite sends `/api`, read in `vite.config.ts`, default `http://127.0.0.1:8000`). Servers listen on `127.0.0.1` rather than `localhost`: on Windows, Node can resolve `localhost` to the IPv6 address while uvicorn only listens on IPv4.

### Backend: `backend/accountable/`

| File | What it holds |
|---|---|
| `__init__.py` | Empty |
| `main.py` | The FastAPI app: every router under `/api`, the error handlers, and a startup step that creates the tables and fills them with the sample data when the database is new |
| `settings.py` | The database path |
| `clock.py` | `today()` and `now()` in local time, plus `set_today()` for tests. Nothing else calls `date.today()` or `datetime.now()`. |
| `db.py` | The engine. Every connection gets `foreign_keys=ON`, `journal_mode=WAL` and `busy_timeout=5000`. A `connection()` dependency opens one transaction for each request. |
| `tables.py` | The five tables from the spec's data model, with CHECK constraints (stage, status and type values, value 0 or more, probability 0 to 100, exactly one of `contact_id` and `deal_id`) and the spec's indexes |
| `rules.py` | Every business rule, as plain functions that need no database: the stages, their order and usual probabilities, open, closed and late, what a deal edit changes (probability, close date, stage-change entry, contact status), the main-contact check, and where a new card goes |
| `schemas.py` | Pydantic models for every request and response |
| `errors.py` | `FieldError`, and the handlers that turn it and FastAPI's own check errors into `422 {"errors": {"field": "message"}}` with plain messages such as "Enter a name", plus `404 {"detail": "Not found"}` |
| `listing.py` | Search, sort and paging shared by the three lists: case-insensitive `contains` with `%` and `_` escaped, a map of the columns each list may sort by, `id` as the tie-breaker, nulls last, stage and status sorted in their own order rather than alphabetically, and `page_size` capped at 100 |
| `organizations.py` | Routes and queries for organizations, their delete preview and the industry suggestions |
| `contacts.py` | Routes and queries for contacts, including concern 4: a changed or removed organization clears the contact from the deals at the old one |
| `deals.py` | Routes and queries for deals, including `move` |
| `activities.py` | Routes for activities |
| `timeline.py` | Deal and contact timelines: activities and stage changes merged with `union_all`, newest first, 50 at a time |
| `pipeline.py` | The board |
| `dashboard.py` | Every dashboard figure, series and list, worked out in SQL |
| `seed.py` | The sample data and the speed test data (Faker and `random.Random` with a fixed seed, dates counted from `clock.today()`), the reset in one transaction, and the command line: the "Type yes" question, `--yes`, and `--speed-test-data` for the tests |

`backend/tests/` holds `conftest.py` and the test files listed under Proof.

Two endpoints that the spec's API table doesn't list are needed. Add them to the table in Phase 3:

- `GET /api/meta` returns `{today, stages: [{key, name, probability, open}]}`. The deal form fills in probabilities and dates from it, and the pipeline uses it to work out totals straight away, so the frontend never keeps its own copy of the rules.
- `GET /api/organizations/industries` returns the industries already in use, for the suggestions in the organization form.

### Frontend: `frontend/`

It starts from Vite's `react-ts` template. Libraries, at the latest stable version when the build starts:

- `react`, `react-dom` and `react-router`
- `@tanstack/react-query` and `@tanstack/react-table`
- `@dnd-kit/core`, `@dnd-kit/sortable` and `@dnd-kit/utilities`
- `recharts`, `radix-ui` and `downshift`
- `react-hook-form`, `zod` and `@hookform/resolvers`
- `date-fns` and `lucide-react`
- `tailwindcss` and `@tailwindcss/vite`
- `@fontsource/instrument-sans`, `@fontsource/instrument-serif` and `@fontsource/jetbrains-mono`

Dev dependencies: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event` and `@testing-library/jest-dom`.

| File | What it holds |
|---|---|
| `package.json` | Scripts `dev`, `build` and `test` (`tsc -b && vitest run`) |
| `vite.config.ts` | React and Tailwind plugins, host `127.0.0.1`, port 5173 with `strictPort` (the tests pass `--port 5180`), the `/api` proxy to `ACCOUNTABLE_API_URL`, and the Vitest settings: jsdom, the setup file, and `TZ=America/Los_Angeles` so that dates landing a day early show up in tests |
| `index.html` | Title "Accountable" |
| `src/main.tsx` | The fonts, the styles, the QueryClient and the router |
| `src/App.tsx` | Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id` and `/pipeline`, plus a page for unknown addresses |
| `src/styles/index.css` | The Tailwind import and an `@theme` block holding the spec's tokens: colors, text shades, tints, fonts, sizes and corner radii. Also the focus ring and the alternate row shading. |
| `src/lib/api.ts` | A `fetch` wrapper with JSON in and out, and an `ApiError` that carries `status` and `fieldErrors` |
| `src/lib/queries.ts` | TanStack Query keys and hooks for every endpoint, and the queries each change refreshes |
| `src/lib/format.ts` | `money`, `moneyShort`, `percent`, `formatDate`, `formatTime` and `dueText`. Dates are parsed only with `parseISO`. |
| `src/lib/useTableParams.ts` | Keeps search, sort, order, page and filters in the address. Search is written 250 ms after typing stops. Typing replaces the history entry, while sorting, filtering and paging add one. A new search or filter goes back to page 1. |
| `src/lib/deleteMessage.ts` | Builds the confirm text from a delete preview and leaves out any part that is zero |
| `src/lib/stageStyle.ts` | Maps each stage and status to its fill, tint and text shade. This is look, not rules: stage names and probabilities come from `/api/meta`. |
| `src/components/` | See the list below |
| `src/features/organizations/` | `OrganizationsPage`, `OrganizationPage` and `OrganizationForm` |
| `src/features/contacts/` | `ContactsPage`, `ContactPage`, and `ContactForm` with the concern 4 warning |
| `src/features/deals/` | `DealsPage`, `DealPage`, `DealForm`, and `dealFormLogic.ts`, which decides what the form fills in when the stage or organization changes |
| `src/features/activities/` | `Timeline`, `TimelineEntry` and `ActivityForm` |
| `src/features/pipeline/` | `PipelinePage`, `SummaryBar`, `Board`, `Column`, `DealCard`, `keyboard.ts` (how the arrow keys move a card), and `movePlan.ts` (works out `before_id`, the board as it looks straight after a drop, and the screen reader messages) |
| `src/features/dashboard/` | `DashboardPage`, `Hero`, `RevenueChart`, `OpenPipelinePanel`, `FunnelChart`, `WonLostChart`, `FollowUpsPanel` and `RecentActivity` |
| `src/test/setup.ts` | Loads jest-dom |
| `*.test.ts` and `*.test.tsx` | Kept beside the code they test, and listed under Proof |

The shared components in `src/components/`:

- **Frame:** `Layout` (the skip link, sidebar and main area), `Sidebar`, `PageHeader` and `Panel`
- **Basics:** `Button` and `Badge` (stage, status, Late and Overdue)
- **Tables:** `DataTable`, `SearchBox` and `Pagination`
- **Dialogs and forms:** `FormDialog` (Ctrl+Enter or Cmd+Enter saves), `ConfirmDelete`, `Combobox` (Downshift, searching the API as you type) and the form fields
- **Messages and states:** `Toaster`, `NotFound` and `EmptyState`

### End-to-end tests: `e2e/`

| File | What it holds |
|---|---|
| `fixtures.ts` | Extends Playwright's `test` with three things. A watcher fails the test on any console error or uncaught page error. `reseed()` runs `uv run python -m accountable.seed --yes` against `tmp/e2e.db`, with an optional `--speed-test-data`. And an `api` request context checks data directly. |
| `*.spec.ts` | Listed under Proof |

The two test servers are started by `playwright.config.ts`:

- **Backend:** `uv run python -m accountable.seed --yes && uv run uvicorn accountable.main:app --host 127.0.0.1 --port 8100`, with `ACCOUNTABLE_DB=tmp/e2e.db`. Every run starts from fresh sample data.
- **Frontend:** `npm --workspace frontend run dev -- --port 5180`, with `ACCOUNTABLE_API_URL=http://127.0.0.1:8100`.

`reuseExistingServer` is false, so the tests never use the app you're running.

### Docs

- `docs/plan.md`: this file.
- `docs/STATUS.md`: updated at the end of each phase. By the end it says what to install, how to run, reset and test the app, and that the first run needs the internet once.
- `docs/spec.md`: gets the two API additions in Phase 3, the Downshift note in Phase 5, and any other difference the build runs into.

### Not changed

`README.md` (the course's own guide), `docs/intent.md`, `docs/TECH_STACK.md`, `docs/mockups/`, and `.gitignore`, which already ignores `*.db` and its WAL files, `tmp/`, `node_modules/` and Playwright's output.

## Order of work

There are nine phases. The backend comes first, so the rules are proven before any screen depends on them. Then come the screens: the tables and record pages first, because the pipeline and dashboard link to them and reuse their forms. Then the pipeline, the riskiest screen, then the dashboard. The last phase is the full checks.

### Phase 1: The skeleton and the one command

1. Root `package.json` with the workspace and scripts. Then `pyproject.toml`, `.python-version`, `uv add fastapi "uvicorn[standard]" sqlalchemy faker` and `uv add --dev pytest httpx`.
2. Backend: `main.py`, `settings.py`, `clock.py`, the stage table in `rules.py`, and `GET /api/meta`.
3. Frontend: the Vite template, the Tailwind theme with every token from the spec, the three Fontsource fonts, `Layout` and `Sidebar` as in mockup C (a white floating panel, with the current link as a Midnight pill), and a placeholder page header for each of the five sections.
4. `scripts/dev.mjs`, using only Node's own modules, because nothing else is installed when it first runs:
   1. Checks for Node 24 or later and for `uv`, and says plainly what to install if either is missing.
   2. Runs `npm install` if `node_modules/.package-lock.json` is missing, and always runs `uv sync`.
   3. Starts the backend (`uv run uvicorn accountable.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend/accountable`) and the frontend (`npm --workspace frontend run dev`). Each line of their output is prefixed with `api` or `web`.
   4. Waits until both answer, then prints: "Accountable is running. Open http://localhost:5173 in Google Chrome. Press Ctrl+C to stop."
   5. Stops both on Ctrl+C, or when either one exits. On Windows that's `taskkill /pid <pid> /T /F`, and on Mac and Linux the process group. If a port is already taken, it says which one.
5. Test setup: `playwright.config.ts`, `e2e/fixtures.ts` and `frontend/src/test/setup.ts`, with one smoke test in each suite.

Done when:

- On a clean clone, `npm run dev` installs everything, starts both servers and prints the address.
- Ctrl+C stops both servers and frees ports 8000 and 5173. Check this on the student's Windows machine.
- `npm test` runs all three suites and passes, including while `npm run dev` is running.

### Phase 2: Database, rules and sample data

1. `tables.py` and `db.py`. On startup, `main.py` creates the tables, and fills them with the sample data if they didn't exist yet.
2. `rules.py` in full. The main function takes the deal as it is, the fields being changed and today's date. It returns the fields to write, the stage-change entry if there is one, and whether the main contact becomes a customer. It also provides `is_late`, the usual probabilities and the top-of-column position.
3. `seed.py`, following "Sample data" in the spec:
   - 15 organizations in six industries, about 50 contacts, about 45 deals with 4 late, and about 150 activities with 5 follow-ups overdue and 6 coming up.
   - Every deal gets a stage history ending at its current stage.
   - Won and lost deals are spread over the past 12 months, including some closed more than 90 days ago.
   - Every won deal's main contact is a customer.
   - The speed test data has the sizes from concern 7.
   - The reset deletes every row in an order that respects the foreign keys, then refills the tables, all in one transaction.

Done when `test_rules.py`, `test_db.py` and `test_seed.py` pass, and `npm run seed` cancels on anything but `yes`.

### Phase 3: The records API

1. `errors.py`, `schemas.py` and `listing.py`.
2. Organizations, contacts, deals, activities, both timelines and the three delete previews, as in the spec's API table, plus `/api/organizations/industries`. Add `/api/meta` and the industries endpoint to the spec's API table.
3. Deal edits: `PATCH` passes only the fields that were sent to `rules.py`. The deal, its stage-change entry and the contact's new status are written in the same transaction.
4. A deal's organization and main contact:
   - If the organization changes and the main contact doesn't work at the new one, the main contact is cleared.
   - A main contact set by hand who doesn't work at the deal's organization gets a 422 on `contact_id`.
5. Card order:
   - `move` takes `{stage, before_id}`, puts the deal just above `before_id` (or at the bottom when it's null), and renumbers the target column `0, 1, 2 ...` in one transaction.
   - A stage change through `move` follows the same rules as one through `PATCH`. A move to the same place changes nothing and adds no entry.
   - A `before_id` from another stage gets a 422.
   - A new deal, or a deal whose stage changes through `PATCH`, goes to one less than its column's top position.
6. Timelines return `{items, has_more}` and take `offset`. Each item has `kind` (`activity` or `stage_change`) and `at`, plus the activity fields or `from_stage` and `to_stage`. On a contact's timeline, items that come from a deal also have `deal: {id, name}`.

Done when `test_errors.py`, `test_listing.py`, `test_organizations.py`, `test_contacts.py`, `test_deals.py`, `test_move.py`, `test_activities.py`, `test_timeline.py` and `test_deletes.py` pass.

### Phase 4: The pipeline and dashboard API, and the speed check

1. `GET /api/pipeline` returns `{open_value, open_expected, open_count, late_count, columns}`.
   - Each column has `{stage, count, value, expected, closed_window_days, deals}`. `closed_window_days` is 90 for Won and Lost and null for the rest.
   - Each card has `{id, name, organization: {id, name}, contact: {id, name} or null, value, probability, close_date, late}`, ordered by position.
2. `GET /api/dashboard` returns:
   - **Hero figures:** `revenue_this_month`, `revenue_last_month`, `change_pct` (null when last month is 0), `won_this_month`, `open_value`, `open_count`, `expected` and `win_rate` (null when nothing closed), plus the `won_12m` and `lost_12m` counts behind it.
   - **Chart series:** `months` (12 entries, oldest first, each `{month, revenue, won, lost}`, with empty months as zeros), `pipeline` (each open stage `{stage, count, value, expected}`) and `funnel` (New to Won, each `{stage, value, share_of_previous}`).
   - **Lists:** `follow_ups: {overdue, coming_up}`, where each item is `{activity_id, type, description, follow_up_date, due_in_days, record: {kind, id, name}}`, and `recent` (10 entries shaped like timeline items, each with its `record`).
3. The decisions under Risks settle the cases the spec leaves open.
4. Run `test_speed.py` against the speed test data. Check the slowest queries with `EXPLAIN QUERY PLAN`, and add or change indexes until every call is under 200 ms.

Done when `test_pipeline.py`, `test_dashboard.py` and `test_speed.py` pass.

### Phase 5: Frontend foundation

1. `api.ts`, `queries.ts`, `format.ts`, `useTableParams.ts`, `deleteMessage.ts` and `stageStyle.ts`.
2. The shared components:
   - `DataTable` uses TanStack Table with sorting and paging done by the server, and sets `aria-sort` on the headings.
   - `FormDialog` and `ConfirmDelete` use Radix Dialog and AlertDialog, with Cancel focused first in `ConfirmDelete`.
   - `Toaster` uses Radix Toast.
   - `Combobox` uses Downshift, because Radix has no combobox. Note this in the spec's libraries table.
3. Server field errors from a 422 appear beside their fields through React Hook Form's `setError`.

Done when the Vitest tests for `format`, `useTableParams`, `deleteMessage`, `DataTable`, `Pagination`, `ConfirmDelete` and `FormDialog` pass.

### Phase 6: Organizations, contacts, deals and timelines

1. The three table pages: the columns, default sorts and filters from the spec, the "New ..." buttons, and Edit and Delete on each row.
2. The three record pages, the forms and the delete dialogs. Each change shows a short message such as "Deal saved", and an address for a record that's gone shows `NotFound`.
3. Timelines and the activity form on contacts and deals: Edit, Delete, the Done checkbox and "Show more".
4. The contact form's concern 4 warning, which counts the deals with `GET /api/deals?contact_id=`.

Done when:

- The Vitest tests for `dealFormLogic`, `DealForm`, `ContactForm` and `Timeline` pass.
- These end-to-end files pass: `organizations.spec.ts`, `contacts.spec.ts` and `deals.spec.ts`, the record-page parts of `timeline.spec.ts`, `persistence.spec.ts` and `reset.spec.ts`.

### Phase 7: Pipeline

Start with the keyboard move and its end-to-end test. Get that working before anything else here, because it's the riskiest step in the plan.

1. `Board` with a single `DndContext`:
   - a `PointerSensor` with a 5 px activation distance, so that a click still opens the deal;
   - a `KeyboardSensor` using `keyboard.ts`. Left and right move to the same place in the next column, clamped to its length. Up and down move one place. It returns the target slot's position on screen, as dnd-kit's multiple-containers example does.
2. One `SortableContext` per column, with `verticalListSortingStrategy`. Each column is also a droppable, so an empty column still takes a drop. A `DragOverlay` shows the card being dragged.
3. Screen reader messages come from `movePlan.ts`, in plain words: "Picked up Halden renewal", "Moved to Negotiation, place 2 of 5", "Dropped in Negotiation, place 2 of 5" and "Move cancelled". Esc puts the card back without a call to the server.
4. Instant moves:
   - The move is a `useMutation` with `scope: {id: "pipeline"}`, so moves save one at a time, in order.
   - `onMutate` cancels the board query, keeps a copy of the board, and writes the board from `movePlan.ts`: the moved card, plus the new totals, worked out with the probabilities from `/api/meta`.
   - `onError` puts the copy back and shows "The move wasn't saved. Try again."
   - `onSettled` refreshes the pipeline, deals and dashboard queries. The server's answer always replaces the instant version.
5. `SummaryBar` (open pipeline, expected revenue, late count and "New deal") and the six tinted columns as in mockup C. Each column header shows its count, total and expected revenue, or "Closed in the last 90 days" for Won and Lost, with an "Add deal" button that opens `DealForm` at that stage. The board fills the window height, each column scrolls on its own, and columns keep a minimum width, so the board scrolls sideways at 1280 px if it has to.

Done when the Vitest tests for `movePlan` and `keyboard` pass, and so do `pipeline.spec.ts` and the pipeline part of `keyboard.spec.ts`.

### Phase 8: Dashboard

1. The layout from mockup C:
   - the header with the date in Instrument Serif;
   - the Midnight hero;
   - a row with Open pipeline, Sales funnel, and Deals won and lost;
   - a row with Follow-ups and Recent activity.
2. The charts:
   - **Hero line chart:** Recharts, with a Sea Mist line and a Sea Green dot and value for this month.
   - **Deals won and lost:** Recharts paired bars, Won in Midnight and Lost in grey, with a legend.
   - **Sales funnel:** Recharts stepped bars, each with its value on top and its share of the stage before underneath.
   - **Open pipeline stage bar:** plain sized blocks, each with its stage name.
   - All chart text uses the theme's ink colors, and each chart shows tooltips on hover.
3. Each chart has a heading and a visually hidden summary, such as "Revenue won by month, from $40K in Dec 2025 to $92K in Nov 2026."
4. Follow-ups: Overdue and Coming up, each item with its Done checkbox, its type, the words "Overdue" or "Due in 3 days", and a link to its record. Marking one done takes it off the list at once.

Done when the Vitest tests for `FollowUpsPanel` and the chart summaries pass, and so do `dashboard.spec.ts` and the dashboard part of `timeline.spec.ts`.

### Phase 9: Accessibility, offline, speed, look and the full run

1. Write `a11y.spec.ts`, `offline.spec.ts` and `speed.spec.ts`, and finish `keyboard.spec.ts`. Fix whatever they find.
2. Take screenshots of the dashboard and pipeline at 1440 x 900 and 1280 x 800. Compare them with `docs/mockups/mockup-c-midnight-hero.png` and fix the differences in layout, color, type and spacing.
3. Do the manual walk-through under Proof.
4. Update `docs/STATUS.md` with:
   - what to install: Node.js 24 or later, uv and Google Chrome;
   - that the first run needs the internet once, to fetch packages and Python 3.12;
   - `npm run dev`, `npm run seed` and `npm test`;
   - what's done.

Done when `npm test` passes in full twice in a row, the walk-through is done with no console errors, and `docs/STATUS.md` is up to date.

## Risks

Riskiest first.

| Risk | Why it matters | What we do about it |
|---|---|---|
| **Keyboard moves on the pipeline** | dnd-kit's built-in arrow keys move by position on screen. Across columns of different lengths, and inside scrolling columns, that jumps about. The intent makes keyboard moves a success criterion. | `keyboard.ts` moves by column and place, as in dnd-kit's multiple-containers example. The end-to-end test is written first, in Phase 7. If dnd-kit still isn't reliable after that, the fallback is a keyboard mode of our own: Space picks up, the arrows move a placeholder on screen, and Space saves with the same `move` call. That change would go into the spec. |
| **Instant moves going wrong** | Two quick moves can race, a card can jump when the reply arrives, and a failed save can leave the totals wrong. | Moves save one at a time (mutation scope). The board query is cancelled during a move, and a failed save restores the saved copy. The end-to-end tests hold the move call back to check the totals change first, and make it fail to check the card goes back. |
| **`npm run dev` on Windows** | Ctrl+C can leave uvicorn running, so port 8000 stays taken. `npm` is `npm.cmd` there, and Vite's reload starts child processes. | `dev.mjs` starts its children through the shell on Windows and stops whole process trees with `taskkill /T /F`. It says which port is taken. Test it on the student's Windows machine in Phase 1. |
| **Dates a day out** | `new Date("2026-11-29")` is midnight UTC, which is Nov 28 in the Americas. | The API sends dates as `YYYY-MM-DD` and times without a timezone. The frontend parses only with `parseISO`. Vitest runs in a US timezone, so the mistake would show up in tests. |
| **The database locked during a reset** | The intent says the reset works while the app is running, and SQLite allows one writer at a time. | WAL mode, a 5-second busy timeout, and the reset in one transaction. pytest resets while a second connection is open, and `reset.spec.ts` resets while the test servers run. |
| **Rules creeping into the frontend** | The deal form fills in probabilities, and the board works out expected revenue straight after a drop. A copy of the probabilities in the frontend would drift. | Probabilities come from `/api/meta`, and the server's answer always replaces the instant version. |
| **Too slow with the speed test data** | The counts and sums on each organization row, and the contact timeline's merged query, could each take more than 200 ms. | Grouped subqueries joined once rather than run for each row, the spec's indexes, and `test_speed.py` in Phase 4 rather than at the end. |
| **Contrast failures** | Recharts' default grey text, and the muted ink on the darker tints, fail AA. | Every chart and text color comes from the theme tokens, text on a tint is Midnight, and axe checks every page and dialog. |
| **Flaky end-to-end tests** | The tests share one database and change it. Timing checks vary from machine to machine. | One worker, each file reseeds in `beforeAll`, tests within a file run in order, elements are found by role and name, and there are no fixed waits. Speed checks take the median of 5 runs after a warm-up. |
| **First run needs the internet** | The intent says no internet is needed to use the app, but npm, uv and Python 3.12 have to be downloaded once. | `docs/STATUS.md` says so. `offline.spec.ts` proves the app itself never calls out. |
| **Radix UI has no combobox** | The spec lists Radix for comboboxes, but Radix doesn't have one. | Downshift's `useCombobox` for the organization and main contact fields, Radix for everything else, and a note in the spec. |
| **Six columns at 1280 px** | Six columns side by side are narrow on the smallest supported screen. | Columns keep a minimum width and the board scrolls sideways if needed. Checked at 1280 x 800 in Phase 9. |
| **Gaps in the spec** | Some edge cases are only found while building. | The decisions below. Anything else gets the simplest reading that fits the spec, and goes into the spec. |

### Decisions on what the spec leaves open

- **Funnel:** a deal's furthest stage is the furthest open stage in its stage history. It counts at Won only if it is Won now, so the funnel's Won matches revenue won. Values are each deal's current value, and shares are by value.
- **Expected revenue** is the sum of value times probability divided by 100, rounded to whole dollars at the end.
- **Empty figures:**
  - When last month had no revenue, the hero says "No revenue last month" instead of a percentage.
  - When nothing has closed in 12 months, the win rate says "No closed deals yet".
- **Order of entries:**
  - Timelines and recent activity order activities by when they happened, and stage changes by when they happened. Ties go to the newest id.
  - Recent activity leaves out activities dated in the future.
- **Card positions** are whole numbers, and smaller is higher. A move renumbers its target column. With at most a few hundred cards in a column, that takes milliseconds.
- **Times** are stored as local time without a timezone, since one computer runs everything. Moving to Supabase later will mean switching to UTC.
- **Schema changes during the build:** no migrations in the MVP. The tables are created when the database is new. If a table changes during the build, delete `backend/data/accountable.db` and start again.

### Decided against

- **Alembic migrations:** there is no data to carry over yet. Week 2 brings migrations in.
- **A reset endpoint for the tests:** the tests run the real seed command instead. That also proves the reset works while the app runs, and it keeps any way of wiping data out of the browser.
- **`concurrently` or a similar package for `npm run dev`:** it would have to be installed before the command that installs things can run.
- **Fractional or text positions for card order:** they drift and are harder to test, and renumbering a column is fast at this size.
- **Returning the whole board from `move`:** the call stays small, and the board refreshes afterwards.
- **A frontend copy of the stage probabilities:** it would be a second copy of the rules.
- **Recharts for the stage bar:** a row of sized blocks does the job with less code. Recharts draws the three real charts.
- **Paging the board:** ruled out by concern 7.

## Proof

`npm test` runs pytest, then the type check and Vitest, then Playwright. It stops at the first suite that fails and exits with an error. None of the tests touch `backend/data/accountable.db`.

### Backend unit tests (pytest)

`conftest.py` gives each test a new database file through `ACCOUNTABLE_DB`, a FastAPI `TestClient`, today fixed at Nov 29, 2026 with `clock.set_today`, and small helpers that add organizations, contacts, deals and activities through the API.

**`test_rules.py`**, the pure rule functions:
- Each stage gives its usual probability: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0.
- A stage change sets the new stage's probability. A probability set in the same edit is kept. A probability changed without a stage change is kept.
- Moving to Won or Lost sets the close date to today, unless the same edit sets it.
- Moving from Won or Lost back to an open stage sets that stage's probability and leaves the close date and the contact's status alone.
- Winning moves a lead or qualified main contact to customer. It leaves a customer alone, and works with no main contact.
- Late means open with a close date before today. A deal closing today isn't late, and Won and Lost deals are never late.
- A stage change gives the entry "Moved from Proposal to Negotiation". A new deal gives "Created at Qualified". No stage change gives no entry.

**`test_db.py`**:
- Foreign keys are on for every connection.
- The five tables and the spec's indexes exist.
- A missing database file is created and filled with the sample data on start.
- A second start keeps the changes made since.
- `ACCOUNTABLE_DB` picks the file.

**`test_seed.py`**:
- The counts are within the spec's ranges: 15 organizations in six industries, about 50 contacts at every status with a few leads with no organization, about 45 deals at every stage with 4 late, and about 150 activities with 5 follow-ups overdue and 6 due in the next 7 days.
- Two resets give the same names and values.
- Seeding with two different "today"s still gives 4 late deals and the same follow-up counts.
- Every won deal's main contact is a customer, every main contact works at the deal's organization, and every deal's stage history ends at its current stage.
- Some won and lost deals closed more than 90 days ago.
- Every email address uses an example domain.
- The question: `yes` resets, while `no`, `y` and an empty answer cancel and change nothing. `--yes` skips the question.
- A reset while another connection holds the database open succeeds.

**`test_errors.py`**:
- A failed check returns 422 with `{"errors": {field: message}}` in plain words.
- A missing record returns 404 on every read, change and delete route.

**`test_listing.py`**, run against all three lists:
- Search ignores case and matches each field the spec lists, such as a contact's organization name.
- `%` and `_` are matched as plain characters.
- Every allowed column sorts both ways. Stage sorts in stage order and status in status order, empty values go last, and an unknown column gets a 422.
- `total`, `page` and `page_size` are right, and `page_size` stops at 100.
- With many equal values, no row appears on two pages.

**`test_organizations.py`**:
- Add, read, change and delete. The name is required.
- The list's contact count, open deal count and open value count open deals only.
- The organization page's value won is right.
- The industry suggestions list each industry in use once.

**`test_contacts.py`**:
- Add with and without an organization, and new contacts start as Lead.
- A bad email gets a 422.
- Status can be changed by hand in any direction.
- The status and organization filters work.
- Changing or removing a contact's organization clears them from their deals at the old organization only.

**`test_deals.py`**:
- A new deal defaults to stage New, 10% and a close date of Dec 29, 2026. It gets a "Created at New" entry and goes to the top of its column.
- Name, organization, stage, value and close date are required. Value must be a whole number, 0 or more. Probability must be 0 to 100.
- A main contact from another organization gets a 422. A changed organization clears a main contact who doesn't work there.
- A `PATCH` stage change follows every rule in `test_rules.py` end to end: probability, close date, contact status, the timeline entry, and the top of the new column.
- The stage, organization, contact and late filters work.

**`test_move.py`**:
- A move to another stage lands just above `before_id`, and with `before_id` null it lands at the bottom.
- A move within a column, both up and down, keeps the exact order when read back.
- A move to Won applies the Won rules.
- A move to the same place changes nothing and adds no entry.
- A `before_id` from another stage gets a 422, and a missing deal gets a 404.

**`test_activities.py`**:
- An activity on both a contact and a deal, or on neither, gets a 422.
- Type must be note, call or email, and the description is required.
- "When it happened" defaults to now.
- The follow-up date and Done can be changed.
- An activity can't be moved to another record.

**`test_timeline.py`**:
- A deal's timeline merges its activities and stage changes, newest first.
- A contact's timeline adds the activities and stage changes of the deals where they are the main contact, each with the deal's id and name.
- When a deal's main contact changes, its history moves to the new contact (concern 5), and the old contact's own activities stay.
- 50 entries come back at a time, with `has_more`, and `offset` gets the next ones with nothing missed or repeated.

**`test_deletes.py`**:
- Deleting an organization removes its contacts, deals, activities and stage changes, and its preview counts match what went.
- Deleting a contact removes their activities, and their deals stay with no main contact. The preview counts both.
- Deleting a deal removes its activities and stage changes. Deleting an activity removes only that activity.

**`test_pipeline.py`**:
- Six columns come back in stage order, each with the right count, value and expected revenue.
- The board totals cover open deals only, and the late count is right.
- Won and Lost hold only deals closed in the last 90 days, measured from today: a deal closed on day 90 is in, and one closed on day 91 is out. Their totals cover the deals shown.
- Cards come in position order with every field.

**`test_dashboard.py`**, against a small hand-built data set with known answers rather than the seed:
- Revenue this month, last month and the change between them, with `change_pct` null when last month is 0.
- The open value, open count and expected revenue, rounded as decided.
- The win rate over 12 months, and null with nothing closed.
- Twelve months oldest first, with empty months as zeros and the right labels across a new year. Won and lost counts go in the month of their close date.
- The funnel:
  - A deal created at Qualified counts at New.
  - A lost deal counts up to the stage before it was lost.
  - A deal moved out of Won doesn't count at Won.
  - Deals created more than 12 months ago are left out.
  - Shares are by value.
- The follow-up boundaries: yesterday is overdue; today and 7 days from now are coming up; 8 days from now is left out; done ones are left out. `due_in_days` is right.
- Recent activity is the 10 newest activities and stage changes mixed, with future-dated activities left out.

**`test_speed.py`**, with the speed test data:
- Each list with a search, a sort and page 3, the pipeline, the dashboard, and the busiest contact and deal timelines.
- Each call takes under 200 ms, as the median of 5 runs after a warm-up.

### Frontend unit tests (Vitest)

- **`lib/format.test.ts`:**
  - `$48,000`, `$0`, `$48K`, `$1.2M`, `$950` and `50%`.
  - `2026-11-29` shows as `Nov 29, 2026` in a US timezone.
  - `2:30 PM`.
  - "Due today", "Due tomorrow", "Due in 3 days", "1 day overdue" and "3 days overdue".
- **`lib/useTableParams.test.ts`:**
  - Reads and writes search, sort, order, page and filters in the address.
  - Search is written after a 250 ms pause, tested with fake timers.
  - A new search or filter goes back to page 1.
  - Typing replaces the history entry, while paging adds one.
- **`lib/deleteMessage.test.ts`:** each message in the spec's delete table, with zero counts left out and singular and plural ("1 activity", "6 activities").
- **`components/DataTable.test.tsx`:**
  - Clicking a heading asks for that sort, and a second click reverses it. `aria-sort` follows.
  - The empty message shows the search, as in "No deals match 'acme'."
- **`components/Pagination.test.tsx`:** "1-25 of 340", with Previous disabled on the first page and Next disabled on the last.
- **`components/ConfirmDelete.test.tsx`:** the dialog names the record, Cancel has focus first, and Esc cancels.
- **`components/FormDialog.test.tsx`:**
  - Ctrl+Enter saves, and focus stays inside the dialog.
  - Esc closes and returns focus to the button that opened it.
  - A 422 shows each message beside its field and keeps the dialog open.
- **`features/deals/dealFormLogic.test.ts`:**
  - Choosing a stage fills in its probability, and a probability typed afterwards is kept.
  - Choosing Won or Lost fills in today, and moving back to an open stage leaves the date.
  - A new deal defaults to New, 10% and 30 days from today.
  - Changing the organization clears a main contact who isn't there.
- **`features/deals/DealForm.test.tsx`:** the main contact field is disabled until an organization is chosen, and then only offers that organization's contacts.
- **`features/contacts/ContactForm.test.tsx`:** changing the organization of a contact who is main contact on 2 deals shows "Maya Chen is the main contact on 2 deals at Halden Foods. Saving removes them from those deals." before it saves.
- **`features/activities/Timeline.test.tsx`:**
  - Each type shows its icon and label, and stage changes read "Moved from Proposal to Negotiation".
  - Deal entries on a contact's timeline show the deal's name as a link.
  - "Show more" asks for the next 50.
- **`features/pipeline/movePlan.test.ts`:**
  - Works out `before_id` for a drop at the top, the middle, the bottom and in an empty column.
  - The board straight after a move has the right column counts, totals and expected revenue, using the probabilities from `/api/meta` (Won counts at 100%).
  - The screen reader messages read as in Phase 7.
- **`features/pipeline/keyboard.test.ts`:** right and left keep the place, clamped to the next column's length. Up and down stop at the ends.
- **`features/dashboard/FollowUpsPanel.test.tsx`:**
  - Overdue and Coming up are separate groups.
  - Each item shows "Overdue" or "Due in ..." as words.
  - Ticking Done calls the API and takes the item off the list.
- **`features/dashboard/summaries.test.ts`:** each chart's hidden summary is built correctly from the data.

### End-to-end tests (Playwright Test, in Google Chrome)

Every test fails on any console error or uncaught page error, through `fixtures.ts`. Each file reseeds before it starts.

**`start.spec.ts`** (criterion 1):
- Opening the app lands on the Dashboard, with revenue this month, the open pipeline and follow-ups filled in.
- Organizations, Contacts, Deals and Pipeline each show sample records.
- The sidebar marks the current section.

**`organizations.spec.ts`** (criteria 2 and 3):
- Add an organization. Find it by searching part of its name in a different case. Open it, change its industry by picking a suggestion, and see the change after a refresh.
- Sort by Open value both ways, and the heading shows the direction.
- Refresh and Back keep the search, sort and page.
- Next and Previous move through the pages, and the count reads "1-25 of N".
- The organization page lists its contacts and deals.
- Deleting an organization:
  - The dialog gives its counts of contacts, deals and activities. Cancel has focus and changes nothing.
  - Delete removes the organization and its contacts and deals from their tables.
  - Its old address then shows "This record no longer exists".

**`contacts.spec.ts`** (criteria 2 and 3):
- A lead with no organization saves, and shows under the Lead filter.
- Each status filter shows only its rows.
- A bad email shows a message beside the field, and the form stays open.
- Changing the organization of a contact who is the main contact on deals: the warning gives the count, and after saving those deals have no main contact.
- Deleting a contact: the dialog counts their activities and the deals that stay. Afterwards their deals are still listed, with no main contact.

**`deals.spec.ts`** (criteria 2, 3 and 4):
- Saving without an organization shows a message beside the field.
- The main contact field is disabled until an organization is chosen, then only offers its contacts.
- Choosing a stage in the form fills in its probability, and the table shows the new stage and probability.
- Marking a deal won in the form sets today's close date, and the contact's page shows Customer.
- Late deals show a "Late" badge, and "Late only" shows only them.
- A deal can be edited and deleted.

**`pipeline.spec.ts`** (criterion 4):
- **Dragging between columns:** drag a card from Qualified to Proposal while the test holds back the move call. Both column headers and the board totals change before the call is let through. Afterwards the Deals table shows Proposal and 50%.
- **Exact drop place:** drag a card between two cards in another column, then higher and lower in its own column. The order is the same after a refresh.
- **Adding in a column:** "Add deal" in Negotiation adds a deal at the top of that column, at Negotiation and 75%.
- **Late and closed deals:**
  - A late card shows "Late".
  - The Won and Lost headers say "Closed in the last 90 days".
  - A deal won more than 90 days ago isn't on the board, but is in the Deals table.
- **Failed save:** when the move call returns an error, the card and totals go back and a message says the move wasn't saved.
- Clicking a card opens the deal.

**`timeline.spec.ts`** (criterion 5):
- Log a call with a follow-up on a deal, and it appears at the top of the deal's timeline. Move the deal on the pipeline, and "Moved from Qualified to Proposal" appears above it.
- The contact's timeline shows their own activities, and their deals' activities and stage changes labelled with the deal's name, newest first. The deal name links to the deal.
- An activity can be edited and deleted.
- A follow-up due in 3 days shows under Coming up on the dashboard, and one dated yesterday under Overdue. Marking one done removes it, and it's still gone after a refresh.
- A timeline with more than 50 entries shows "Show more", which loads the rest.

**`dashboard.spec.ts`** (criteria 6 and 7):
- The figures shown match `/api/dashboard`. The open pipeline also matches the sum of open deals from `/api/deals`.
- Dragging a deal to Won raises revenue this month by its value, adds it to this month's won bar, and makes its contact a customer.
- A new follow-up appears without a restart.
- The line chart, bar chart, stage bar and funnel are all there, each with its heading and summary.
- The newest stage change is at the top of Recent activity.

**`keyboard.spec.ts`** (criterion 8):
- The first Tab reaches "Skip to content", and Enter moves focus to the main content.
- A contact can be added from the keyboard alone: "New contact", the fields, then Ctrl+Enter. The "Contact saved" message shows.
- A dialog keeps focus inside while Tab cycles. Esc closes it and returns focus to the button that opened it.
- On the pipeline: Tab to a card, then Space, ArrowRight, ArrowDown and Space.
  - The deal is in the next stage at place 2.
  - The live region said "Moved to ..., place 2 of N".
  - It stays there after a refresh.
- Esc during a keyboard move puts the card back with no move call. Enter on a card opens the deal.
- A delete can be confirmed from the keyboard, and Cancel has focus first.

**`persistence.spec.ts`** (criterion 2):
- A change made in the app is still there after a refresh.
- A change survives a restart. The test starts its own backend on port 8101 with `tmp/restart.db`, adds a record, stops the backend, starts it again and finds the record.
- A missing database file is created with the sample data on first start.

**`reset.spec.ts`** (criterion 2), run while the test servers are running:
- `npm run seed` answered with "no" changes nothing.
- Answered with "yes", it removes a record added by the test and brings back the sample data, and a refresh shows it.
- `--yes` resets without asking.

**`a11y.spec.ts`** (criterion 8):
- axe, with the WCAG 2 A and AA rules, finds nothing on any of these: the dashboard, the three tables, the three record pages, the pipeline, an open deal form and an open delete dialog.
- Late and overdue items say so in words.

**`offline.spec.ts`** (the no-internet constraint):
- With every request outside `127.0.0.1` blocked, every page loads, and `document.fonts.check` confirms all three fonts are loaded.
- No outside request was attempted.

**`speed.spec.ts`** (criterion 9), with the speed test data, reseeding the sample data afterwards:
- The dashboard, each table, a record page and the pipeline each show their data within 1 second of opening.
- A search updates its table within 1 second of the 250 ms pause ending.

### Success criteria and their tests

| Criterion in `docs/intent.md` | Tests |
|---|---|
| 1. Start with one command, land on the dashboard with sample data | Phase 1's checks on `npm run dev`, `start.spec.ts`, `test_db.py`, `test_seed.py` |
| 2. Add, find, sort, edit and delete; changes kept; deletes explained; reset | `organizations`, `contacts`, `deals`, `persistence` and `reset` specs; `test_listing.py`, `test_deletes.py`, `test_seed.py` |
| 3. Status filter, linked records, contact without organization, deal needs one | `contacts` and `deals` specs; `test_contacts.py`, `test_deals.py` |
| 4. Pipeline moves, exact places, instant totals, add in a column, late, 90 days | `pipeline.spec.ts`; `test_move.py`, `test_pipeline.py`, `movePlan.test.ts` |
| 5. Timelines, stage-change entries, contact history, follow-ups | `timeline.spec.ts`; `test_timeline.py`, `Timeline.test.tsx`, `FollowUpsPanel.test.tsx` |
| 6. Dashboard figures match and update | `dashboard.spec.ts`; `test_dashboard.py` |
| 7. Sharp, on brand, three kinds of chart | `dashboard.spec.ts`, the mockup comparison in Phase 9, and the manual walk-through |
| 8. Keyboard and contrast | `keyboard.spec.ts`, `a11y.spec.ts`, `keyboard.test.ts`, `FormDialog.test.tsx` |
| 9. Under a second with a few thousand records | `speed.spec.ts`, `test_speed.py` |
| 10. Used end to end in Chrome with no console errors | The console watcher in every end-to-end test, and the walk-through below |

### The manual walk-through (criterion 10)

Tests passing is necessary but not enough. Before the MVP is called done, someone uses it in Google Chrome at 1440 x 900 with the developer tools' console open, starting from `npm run seed -- --yes` then `npm run dev`:

1. Land on the dashboard and check each figure, chart and list by eye against mockup C.
2. Add an organization, a lead without an organization, and a deal for the new organization with the lead as main contact.
3. Search, sort and page each table, then refresh and press Back.
4. Log a call with a follow-up due tomorrow on the deal, and see it under Coming up on the dashboard.
5. Drag the deal across the pipeline to Won with the mouse. Move another deal with the keyboard only.
6. Check the dashboard's revenue, bars and recent activity, and that the lead is now a customer.
7. Mark the follow-up done. Edit and delete an activity.
8. Move the lead to another organization and read the warning.
9. Delete the deal, the contact and the organization, reading each message.
10. Stop the app with Ctrl+C, start it again and check the changes are still there. Then run `npm run seed`, answer `yes`, and check the sample data is back.
11. Resize to 1280 x 800 and look over every screen again.

The console should show no errors at any point. Note anything that looks off in `docs/STATUS.md`.
