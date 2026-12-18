# Plan: the Accountable MVP

How to build what's in `docs/spec.md`. Codes such as B4 are the spec's requirement numbers. The stack is in `docs/TECH_STACK.md`, the brand is in `.claude/skills/brand/SKILL.md`, and the look is mockup 2 in `docs/mockups/`.

The riskiest step is the pipeline board, so its drag and drop gets a trial in phase 1, before anything depends on it.

## Files that change

There's no app code yet, so almost everything is new.

### Repo root

| File | What it's for |
|---|---|
| `package.json`, `package-lock.json` | The commands below, with `frontend/` as a workspace |
| `pyproject.toml`, `uv.lock`, `.python-version` | Python 3.12, the backend's libraries and the pytest settings |
| `data/` | Made by the app: `accountable.db` and `backups/`. Git ignores the whole folder. |

| Command | What it runs |
|---|---|
| `npm install` | Installs the Node packages, then `uv sync` as a `postinstall` step |
| `npm run dev` | `concurrently`, with `uv run python -m backend` and Vite. If one stops, both stop. |
| `npm test` | `test:backend`, `test:frontend` and `test:e2e`, one after another through `concurrently --max-processes 1`. All three run even if one fails, and any failure fails the command. |
| `npm run seed`, `npm run clear` | `uv run python -m backend.commands seed`, or `clear` |

### Backend, in `backend/`

| File | What it's for |
|---|---|
| `__main__.py` | Starts the server on 127.0.0.1, with the port from the settings |
| `settings.py` | Reads `ACCOUNTABLE_DB` (normally `data/accountable.db`) and `ACCOUNTABLE_BACKEND_PORT` (normally 8000). Paths are worked out from the repo root, so the folder a command runs in doesn't matter. |
| `app.py` | `create_app(db_path)`: connects the routes, turns errors into JSON, and prepares the database at the start |
| `clock.py` | `now()` and `today()`, the only places that read the computer's clock |
| `db.py` | The connection settings, one write at a time, and the first start |
| `tables.py` | The five tables, their links, checks and indexes |
| `stages.py` | The six stages, their order and usual probabilities |
| `schemas.py` | What each request accepts, and the message for each wrong value |
| `organizations.py`, `contacts.py`, `activities.py` | Routes and queries for each kind of record |
| `deals.py` | Routes for deals, moves and Undo |
| `deal_rules.py` | D1 to D3, positions, moves and Undo, with no web code in it |
| `timelines.py` | Timelines, and the dashboard's recent activity |
| `figures.py` | Expected revenue, months and the funnel, as plain functions |
| `dashboard.py` | Everything for `GET /dashboard` |
| `sample_data.py` | The sample records |
| `commands.py` | Reset and clear, with the copy made first |
| `tests/` | The pytest files listed in [Proof](#proof), `figures_cases.json` (also read by the frontend's tests) and `large_data.py` (500 of each record and 3,000 activities) |

### Frontend, in `frontend/`

| File | What it's for |
|---|---|
| `package.json`, `index.html`, `tsconfig.json`, `components.json` | Project and shadcn/ui settings |
| `vite.config.ts` | Port, the `/api` proxy, Tailwind and Vitest |
| `src/main.tsx`, `src/app.tsx` | The start of the app and its addresses |
| `src/index.css` | Fonts, and the brand's colors and shapes as Tailwind theme values, taken from `docs/mockups/shared.css` |
| `src/lib/` | `api.ts` (requests and errors), `queries.ts` (loading and saving), `types.ts`, `format.ts` (money, counts), `dates.ts` (today, late, overdue), `figures.ts` (totals), `board.ts` (applies a move to a list of deals), `table-state.ts` (search, sort, filter and page in the address) |
| `src/components/ui/` | The shadcn/ui pieces in use, restyled to the brand |
| `src/components/` | Shared pieces: layout and navigation, `record-table`, the four forms, `delete-dialog`, `timeline`, stage and status badges, `filled-shape`, empty, loading and error states, `undo-message` |
| `src/components/board/` | `board`, `board-column`, `board-card` |
| `src/components/charts/` | `pipeline-blocks`, `revenue-line`, `deals-won-bars`, `funnel` |
| `src/pages/` | `dashboard`, `organizations`, `organization`, `contacts`, `contact`, `deals`, `deal`, `pipeline`, `not-found` |

Unit tests sit beside the file they test, as `*.test.ts` or `*.test.tsx`.

### End-to-end tests, in `e2e/`

| File | What it's for |
|---|---|
| `playwright.config.ts` | Uses the installed Chrome, one test at a time. Starts the real `npm run dev` with its own database and ports. |
| `app.ts` | Set-up shared by every test: loads fresh sample data, and fails the test on a console error or a request that leaves the computer |
| `*.spec.ts` | The tests listed in [Proof](#proof) |

### Files already here

- `docs/STATUS.md` changes at the end of every phase. By the end it says how to install, run, test, reset and clear the app, and how to go back to a copy of the data.
- `AGENTS.md` isn't touched by the build. The course's Test stage adds `npm test` to it.
- `README.md`, `docs/changes/mvp/intent.md`, `docs/TECH_STACK.md`, `docs/mockups/` and `course/` stay as they are. `.gitignore` gets one line, for `data/`.

## Order of work

There are seven phases. Each one ends with something that works, `npm test` passing and `docs/STATUS.md` updated, so it's a good place to commit. The product owner makes the commits. Write each phase's tests along with its code.

### Rules for the whole build

- **The rules live in the backend.** The board, the form and the deal's page all go through `deal_rules.py`, so D1 to D3 are written once.
- **After any save, reload whatever is on screen.** Every save marks all loaded data as out of date, which keeps every figure right without tracking which screens a change affects. The board is the one exception (phase 5).
- **Times** are stored in UTC and sent with a `Z` on the end, so the browser doesn't read them as local time. Close and follow-up dates are plain `YYYY-MM-DD` text, and are never turned into a time.
- **Errors** have one shape: `{"message": "...", "fields": {"value": "Enter a whole number of dollars, 0 or more."}}`. The form shows each message beside its field.
- **Wording, colors and spacing** come from the brand skill and the chosen mockup. Use the brand skill in every phase with a screen in it.

### Details the spec leaves open

- **Position** starts at 0, and means the card's place in its column after it has been taken out of its old place. A position past the end means the end.
- **Undo and the contact's status:** Undo puts the status back only if the move changed it and it's still customer. If it was changed by hand since, it's left alone. If another deal has been won with them since, they stay a customer, and the old status is passed on to that deal's own Undo.
- **The move's answer** also says who became a customer, if anyone did, because the message names them. This is one addition to the spec's API.
- **The delete message** gets its counts from `GET /{kind}/{id}` when the dialog opens, so they're up to date.
- **After saving:** adding or editing closes the form, stays on the same screen and shows a short message. Deleting a record from its own page goes back to its table.
- **Limits:** names up to 200 characters, notes and descriptions up to 5,000, and deal values up to $999,999,999.
- **Search** matches what the table shows, so "Dec 22" and "Proposal" work. For values, both "48,000" and "48000" work.
- **Ids are never used twice** (`sqlite_autoincrement=True` on each table), even after the newest record is deleted, so an old bookmark or Undo can't land on a different record.

### Phase 1: something that runs

Covers G1, G2 (addresses), N2 and N3.

1. Set up the repo root, `backend/` and `frontend/`, with the commands above.
2. Backend: `GET /api/stages`, and a JSON 404 for unknown `/api` addresses. Accept requests only for `localhost` and `127.0.0.1`, and refuse any sent from another website (its `Origin` header gives it away).
3. Frontend: the brand's theme and fonts, the navigation from mockup 2, five empty sections and the page for an unknown address. Vite uses port 5173 or stops with a message. It never moves to another port by itself.
4. Set up pytest, Vitest and Playwright with one real test each. Type errors fail `npm test` too.
5. **Trial of the drag and drop library, to be deleted afterwards.** Six columns that scroll by themselves, with 500 plain cards, run through `npm run dev`. Check:
   - Dragging works with the mouse and the keyboard, including into empty space and an empty column.
   - The whole card can be one link that is also the drag handle: a click or Enter opens it, Space picks it up, and a drag doesn't open it.
   - The totals change within 0.1 seconds of letting go. The library reports a drop only after its landing animation, which takes 0.33 to 0.55 seconds, so cut that animation to almost nothing.

**Done when:** `npm install` and `npm run dev` work from a fresh copy of the repo and show the branded shell. `npm test` runs all three kinds of test, and breaking one test of each kind on purpose makes it fail. The trial's results are in `docs/STATUS.md`, with the library confirmed or the fallback chosen (see [Risks](#risks)).

### Phase 2: data, rules and figures

Covers D1 to D3, T8 and P4 (the backend's part), the spec's Figures, C1 to C4 and S1 to S4. No screens.

1. **Database.** Use `connect_args={"autocommit": False}`, so creating the tables and adding the sample data succeed or fail together. Turn on foreign keys for every connection, switching `autocommit` on just for that line, as SQLAlchemy's SQLite page shows. Allow one write at a time within the app, with a lock.
2. **Organizations, contacts and activities:** list, add, read, change and delete, with the checks and messages. Lists return every field, plus the linked names and counts the tables show.
3. **Deals:** the same, then the rules:
   - A change of stage applies D1 and D2, unless the request also gives a probability or close date. Won and Lost always save 100% and 0%.
   - A move renumbers the columns it touches. A new deal, or one whose stage was changed elsewhere, goes to the top.
   - A move to Won or Lost from another column fills in `before`. Undo checks the three conditions in the spec, then puts everything back, or returns a 409 with the reason.
   - Each change is saved in one go with its side effects.
4. **Timelines**, newest first.
5. **Figures and `GET /dashboard`.** The response has: `open_pipeline` (value and count), `expected_revenue`, `months` (12 of them, oldest first, each with revenue and deals won), `stages` (value and expected for the four open ones), `funnel` (New to Won), `follow_ups` (all that aren't done, soonest first) and `recent` (10 entries).
6. **Sample data.** Use the 62 deals, 20 organizations and 20 main contacts from `docs/mockups/shared.js`, and its follow-ups and recent activity. Add 25 more contacts and enough activities to reach about 150. Open deals are dated in days from the day of loading. Closed ones are dated by months back and day of the month, never later than today. Every deal past New gets the stage changes that brought it there.
7. **Reset and clear.** Copy the data first with SQLite's backup function, then replace the rows in one transaction. With no database yet, there's nothing to copy and the command says so.

**Done when:** the backend tests pass, and the sample data loaded as of December 18, 2026 gives the figures in the mockup: $759,300 open, $346,180 expected, $71,250 won in December, $96,400 in November, and a funnel of $1,700,150, $1,571,850, $1,309,850, $1,015,850 and $737,850. The mockup worked these out separately, which makes them a good check.

### Phase 3: tables, forms and record pages

Covers G2 to G5, T1 to T8, P1 to P3, D4 and D5.

1. **Loading, saving and errors.** Show a loading state, then the data. If the backend isn't ready, try again for a few seconds before showing "can't be reached" and what to check. Vite answers with a plain-text 502 when the backend is down, so treat that as unreachable.
2. **One table component** for all three tables: search, sorting, 50 rows a page, row actions, and the empty and no-match states. Search, sort, filter and page are kept in the address. Typing replaces the current address, so Back leaves the table and doesn't step through letters.
3. **Organizations**, all the way through: table, form, delete and page. Check the look against the mockup's style here, before repeating it.
4. **Contacts**, with the status filter and its counts.
5. **Deals**, with the late marker. Organization and contact are chosen from lists you can search.
6. **The deal form (D4).** Choosing a stage fills in the probability, and today's date for Won or Lost. Choosing the original stage again brings back the deal's own values. If the stage has changed, always send the probability and close date with it, even if they match the old ones. Otherwise the backend would replace a value the person chose.

**Done when:** every record can be added, found, sorted, edited and deleted in the browser, and it's all still there after a refresh. Each screen makes sense after `npm run clear`.

### Phase 4: activities and timelines

Covers A1 to A4 and P4.

1. The activity form: type, description, when it happened (now at first, never in the future) and an optional follow-up date.
2. The timeline on contact and deal pages, with edit, delete and done. Stage changes have no edit or delete.
3. On a contact's timeline, label the entries from their deals with the deal's name, linked to it.

**Done when:** an activity logged on a deal shows on the deal's page and its main contact's page, and changing a stage in the form adds its entry to both.

### Phase 5: the pipeline

Covers B1 to B8, D1 to D3 on screen and N4. It uses what the trial in phase 1 found.

1. **The board's layout**, matching `2-pipeline-first-pipeline.png`. The page itself doesn't scroll. Each column does, and the drop area fills the whole column, including below the last card.
2. **Moving a card.**
   - When a card is dropped, add the move to a short list kept in the board's own state. Draw the board, and all its totals, from the saved deals with those moves applied on top, using `board.ts` and `figures.ts`.
   - Send moves one at a time, in order.
   - When a save succeeds, put the saved deals in place and drop the move from the list. When it fails, drop the move, which sends the card back, and say why.
   - Reload the deals only once no moves are waiting. Otherwise a card could jump back for a moment.
3. **Undo.** After a save to Won or Lost, show the message with its button. The message library pauses its countdown for the mouse but not for keyboard focus, so `undo-message` runs its own 10 seconds and pauses for both.
4. **Adding a deal in a column**, with the form opened at that stage.
5. **Keyboard.** Tab reaches each card, Space picks it up, the arrow keys move it, Space drops it, Escape cancels and Enter opens it. Say what happened for screen readers.

**Done when:** the end-to-end pipeline tests pass, and dragging feels right by hand with the sample data and with 500 deals.

### Phase 6: the dashboard

Covers H1 to H8.

1. The open pipeline figures and the four blocks, at least 150 pixels wide each.
2. Revenue line and deals won bars with Recharts. The line is two series from the same data: solid up to last month, and dashed from last month to this one. Show a single figure on hover.
3. The funnel, as our own SVG taken from the mockup.
4. Follow-ups, with mark done and the control to show them all. Recent activity, with links.
5. The exact figures on hover and from the keyboard, for the blocks and the funnel as well as the charts.
6. The empty dashboard: zeros where a figure makes sense, and a sentence where a chart or list would be blank.

**Done when:** it matches `2-pipeline-first-dashboard.png` at 1440 pixels wide, and moving a deal to Won or logging a follow-up changes the dashboard.

### Phase 7: the whole app

Covers G6, N1 to N5 and anything left.

1. Measure speed with `large_data.py` and fix what's slow.
2. Go through every screen with the keyboard only, at 1280 and 1440 pixels wide, with no records, with the backend stopped, and with the internet off.
3. Compare the dashboard and the pipeline with the mockup's screenshots side by side, and check the other screens against the same style.
4. Check every success criterion in `docs/changes/mvp/intent.md`, and finish `docs/STATUS.md`.

**Done when:** `npm test` passes and the app is ready for the product owner's own check, listed at the end of [Proof](#proof).

## Risks

### What could go wrong

Most likely and most costly first.

| Risk | What we do about it |
|---|---|
| **The board is slow or awkward.** 500 cards run in React's slower development mode, because that's what `npm run dev` uses. The drag library's last release was in February 2025. | The trial in phase 1. If it's slow, first stop cards redrawing when they haven't changed, then draw only the cards in view (the library supports this). If dragging itself doesn't work well, switch to `dnd-kit`. |
| **The totals change late.** The drag library waits for its landing animation before it reports a drop, and the spec allows 0.1 seconds. | Cut the animation to almost nothing. The speed test measures from letting go to the new total. |
| **A card jumps back for a moment after a drop**, or two quick moves mix up the order. TanStack Query tells the screen about changes slightly late. | The board keeps unsaved moves in its own state. Moves are sent one at a time, and the backend makes one write at a time. |
| **Undo puts back the wrong thing**, such as overwriting a later edit. | The backend decides, using what it stored before the move. Each condition in the spec has its own test. |
| **Links between records aren't protected.** SQLite leaves foreign keys off for each new connection, and the setting is ignored if it's sent in the wrong mode. Deleting would then leave broken links without an error. | Tests read the setting back from a connection, and check what each kind of delete leaves behind. |
| **Dates are off by a day**, around midnight, at month ends or through UTC. | One clock in the backend and one date file in the frontend. Plain dates never become times. Unit tests use fixed days, including December 31, January 1 and February 29. |
| **The sample data only looks right on the day it was written.** On the 1st of a month, "won on the 10th" would be in the future. | Tests load it as of several days through the year, including the 1st and just after midnight, and check S2 each time. |
| **Library versions newer than most examples.** TanStack Table 9 replaced `useReactTable` with `useTable`. React Router 8 is one package and needs React 19.2.7 or later. | Follow each library's current documentation. TanStack Table and React Router include theirs in their npm packages. |
| **Search misses a column.** TanStack Table decides whether a column can be searched from its first row, so one blank email could leave out every email. | Say which columns can be searched, and test with a blank first row. The same test covers blanks sorting last. |
| **Tests change real data.** | Tests always set `ACCOUNTABLE_DB` to a file in `tmp/` or pytest's own folder, and use ports 5183 and 8010. The test set-up stops if the path is inside `data/`. |
| **The two halves don't stop or start cleanly**, mostly on Windows: a program left running keeps its port. | No automatic backend restart, which adds one more program to leave behind. A port in use gives a clear message. Starting, Ctrl+C and starting again is checked by hand on this Windows machine. |
| **Another website reaches the local app** through the browser. | Listen only on 127.0.0.1, accept only local host names, and refuse any request whose `Origin` is another site. Vite normally hands out any file in the repo, the database included, to any page from the same computer, so it's limited to the frontend's files and to the app itself. Accepting only JSON wouldn't be enough, because Undo sends no data. Website links must start with `http://` or `https://`. |
| **The look drifts from the mockup.** shadcn/ui adds outlines, and Recharts has its own colors. | Restyle the shared pieces in phases 1 and 3, before they're copied around, then compare again in phase 7. |
| **Speed tests fail at random** on a busy computer. | Use the middle of five measurements. |

Mac and Linux can't be checked on this machine. The commands avoid anything that only works on one system, but they need a run on each before we can say N3 is proven.

### What this could break

- Nothing in the app, because there isn't one yet. The course files aren't touched.
- `npm install` adds `node_modules/` and `.venv/`, which git ignores.
- Once there's real data, `npm run seed` and `npm run clear` are the only commands that remove it. Both make a copy first, and stop if the copy fails.

### What we decided against

- **Building the frontend for production.** It would be faster, but it adds a build step to the one command. Look at it again if the trial is too slow.
- **Drawing only the cards in view from the start.** It makes dragging harder to get right. It stays as a fallback.
- **Searching and sorting in the backend.** 500 rows are quicker to handle in the browser.
- **Storing "late" in the database.** It depends on today's date, so it's worked out when shown.
- **Generating the TypeScript types from the API.** There are about ten, and the end-to-end tests catch a mismatch.
- **A special address that resets the data for tests.** It would be a risk in the real app. The tests run the real reset command, which tests that too.
- **Restarting the backend when its code changes.** See the Windows risk above. Developers stop and start it.
- **Alembic.** The spec leaves it for the first change to the tables after the MVP.

## Proof

`npm test` runs everything here except the last list. A requirement counts as done when its tests pass and it has been seen working in the browser.

### Backend unit tests, with pytest

Each test gets its own database file, and a fixed day where dates matter.

| File | What it proves |
|---|---|
| `test_app.py` | Unknown `/api` addresses return a JSON 404. Other host names, and requests from another website, are refused, including Undo. |
| `test_database.py` | Foreign keys are on for every connection. A new database gets the sample data. An existing or cleared one is left alone. If the first start fails part-way, the next start still adds the sample data. Ids aren't used twice. |
| `test_restart.py` | The real server is started, changed, stopped and started again, and the change is still there. |
| `test_records.py` | Organizations, contacts, deals and activities can be added, listed, read, changed and deleted. Counts and linked names are right. Each delete keeps and removes what T8 says. Every wrong value gets a 422 with a plain message for its field, and a missing record gets a 404. `https://` is added to websites, and other kinds of address are refused. Leaving a field out of a change keeps it, and sending it empty clears it. |
| `test_deal_rules.py` | D1 to D3 when a deal is added, edited and moved. A probability set by hand stays until the next change of stage. Won and Lost are always 100% and 0%, with a close date that isn't in the future. Moving out of Won keeps the date and the contact's status. Every change of stage adds one entry, and other edits add none. |
| `test_moves.py` | A card lands at the top, middle, bottom and past the end of a column, and in an empty one. Moving within a column changes only the order. Positions have no gaps or repeats after moves, adds and deletes. If any part of a save fails, nothing changes. |
| `test_undo.py` | Undo after Won and Lost restores stage, place, probability, close date and the contact's status, and removes the entry. It's refused if the stage, close date or main contact has changed since, or if it was already undone. A new name or value is kept. A status changed by hand is left alone. After several wins with one contact, undone in any order, they stay a customer until the last one. |
| `test_timelines.py` | Newest first. A contact's timeline includes their deals' entries with the deal's name, and follows the deal when its main contact changes. |
| `test_figures.py` | Expected revenue is rounded once, with halves up, using `figures_cases.json`. Months run over a year end. The funnel counts skipped stages, deals moved back, deals moved out of Won, deals added straight into Won or Lost, and deals closed just inside and just outside the 12 months. |
| `test_dashboard.py` | The sample data as of December 18, 2026 gives the mockup's figures. The funnel's Won figure equals the 12 months added up. Follow-ups are soonest first, without the done ones. There are 10 recent entries. A win and a new follow-up both show. An empty database gives zeros. |
| `test_sample_data.py` | S1 to S4, loaded as of the 1st of a month, the last day, January 1, February 29 and one minute past midnight. The records are the same every time, and nothing that has happened is dated in the future. |
| `test_commands.py` | Reset and clear do what they say, and print the copy's path. The copy opens and holds the old data. If the copy fails, nothing changes. Both work while the app is running, and with no database yet. |

### Frontend unit tests, with Vitest

| File | What it proves |
|---|---|
| `format.test.ts` | Money always has its dollar sign and commas, and is shortened for chart scales. One deal, two deals. |
| `dates.test.ts` | Late starts the day after the close date, and never for Won or Lost. "3 days overdue", "Today" and "Dec 22" are right, also over a year end and when the clocks change. |
| `figures.test.ts` | The browser's totals match the backend's, using the same `figures_cases.json`. Won's expected revenue equals its total, and Lost's is $0. |
| `board.test.ts` | Applying a move gives the same order, stage, probability and close date as the backend. Two waiting moves apply in order, and removing one puts its card back. |
| `table-state.test.ts` | Search, sort, filter and page go into the address and come back the same. An address with nonsense in it gives the normal view. |
| `api.test.ts` | Field messages, a missing record, a refused Undo and an unreachable backend are told apart. |
| `record-table.test.tsx` | Search covers every column, even when the first row is blank there. Numbers, dates and stages sort by value, and blanks stay last both ways. Pages of 50. The empty and no-match states. |
| `deal-form.test.tsx` | Choosing a stage fills in the probability and date, and going back restores them. The probability can't be edited for Won or Lost. The right fields are sent. A failed save keeps what was typed. If the lists can't be loaded, it says so and still names the linked records. |
| `delete-dialog.test.tsx` | It says what will happen. If that can't be checked, because the backend has stopped or the record is gone, it says so, and trying again works. |
| `activity-form.test.tsx` | "Now" is filled in, and the future is refused. Removing the follow-up date clears done. |
| `timeline.test.tsx` | Stage changes have no edit or delete, and entries from deals are labelled. |
| `undo-message.test.tsx` | It goes after 10 seconds, and waits while the pointer or the keyboard focus is on it. |
| `charts.test.tsx` | Blocks and funnel steps have the right proportions and written figures, including with zeros. |

### End-to-end tests, with Playwright

These run the real app in Chrome, with fresh sample data for each test. Every test also fails on a console error (N5) or a request that leaves the computer (N2). Tests that cause an error on purpose allow only that one.

| File | What it proves |
|---|---|
| `navigation.spec.ts` | The app opens on the Dashboard. Each section is one click away and marked. Refresh and Back work. Unknown addresses and deleted records show the not-found page. |
| `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` | Add, search, sort, edit and delete, with each change still there after a refresh. The delete message has the right counts, and Cancel changes nothing. Going to a record and Back returns to the same search and sort. The status filter works with the search. Late deals are marked. |
| `record-pages.spec.ts` | Each page shows its linked records, and the links go both ways. After an organization is deleted, its contacts and deals are still there. |
| `activities.spec.ts` | Log, edit, mark done, mark not done and delete, on a contact and on a deal. A deal's entries show on its main contact's page. A stage changed in the form adds an entry. |
| `pipeline.spec.ts` | Drag to another column, higher and lower in the same one, below the last card and into an empty column, each still in place after a refresh. The stage and probability also change in the Deals table. Totals change before the save has finished. Two quick moves both stick. A failed save sends the card back with a message. Adding in a column starts at that stage, at the top. Moving with the keyboard. A click opens the deal, and a drag doesn't. |
| `won-and-lost.spec.ts` | Won sets today's date and makes the contact a customer, and the dashboard shows it. Undo puts it all back, on the dashboard too. Undo after a later change is refused, with the reason. Lost sets the date and leaves the contact alone. |
| `dashboard.spec.ts` | The figures match the Deals table. Exact figures show on hover and from the keyboard. A new follow-up appears, and goes when it's marked done. Eight show until you ask for them all. Links go to the right record. |
| `empty-and-errors.spec.ts` | After `npm run clear`, every screen makes sense and the first records can be added. With the backend unreachable, a screen, a form's lists and the delete message say so and can be tried again, and a form keeps what was typed. |
| `privacy.spec.ts` | Another website open in the same browser can't read the app, its data or its files. Vite hands out the frontend's files and no others. |
| `accessibility.spec.ts` | Every screen has enough text contrast, and labels on its controls, checked with `@axe-core/playwright`. A contact can be added and a card moved with the keyboard only, with the focus visible. |
| `layout.spec.ts` | No sideways scrolling at 1280 and 1440 pixels wide. All six columns fit at 1440. |
| `speed.spec.ts` | With the large data set, each screen shows its data within 1 second. A card move, search and sort each respond within 0.1 seconds. |

### Where each requirement is proved

| Requirements | Tests |
|---|---|
| G1, G2 | `navigation` |
| G3 | `test_restart`, and the refreshes in the record, activity and pipeline tests |
| G4, G5 | `empty-and-errors`, `deal-form`, `delete-dialog`, `api`, `record-table` |
| G6 | `accessibility`, `pipeline` |
| T1 to T8 | `record-table`, `table-state`, `test_records`, and the three table specs |
| P1 to P4 | `record-pages`, `activities`, `test_timelines`, `timeline` |
| A1 to A4 | `activities`, `activity-form`, `test_records`, `test_deal_rules` |
| D1 to D3 | `test_deal_rules`, `won-and-lost`, `pipeline` |
| D4, D5 | `deal-form`, `dates`, `deals` |
| B1 to B7 | `pipeline`, `test_moves`, `board`, `figures` |
| B8 | `test_undo`, `undo-message`, `won-and-lost` |
| H1 to H8 | `dashboard`, `test_dashboard`, `test_figures`, `charts` |
| C1 to C4 | `test_commands`, `test_database`, `empty-and-errors` |
| S1 to S4 | `test_sample_data`, `test_dashboard` |
| N1 | `speed` |
| N2, N5 | Every end-to-end test |
| N3 | Windows on this machine. Mac and Linux still need a run. |
| N4 | `layout` |

### Checked by the product owner

Success criteria 7 and 9 in `docs/changes/mvp/intent.md` need a person, and the tests can't stand in for that. Start the app the way `docs/STATUS.md` says, then:

1. Land on the dashboard, and compare it and the pipeline with the mockup's screenshots.
2. Add an organization, a lead and a deal. Find each one by searching, sort the tables, then edit each one.
3. Log a call with a follow-up date. Find it on the dashboard and mark it done.
4. Drag the deal through the stages to Won. Check the totals, the close date, the contact's status, the timeline and the dashboard. Undo it, then do it again.
5. Delete the organization, and check its contact and deal are still there.
6. Refresh, then stop the app and start it again. Everything should be as you left it.
7. Turn off the internet and use the app again.
8. Run `npm run clear`, look at every screen, then run `npm run seed`. Check that both printed where the copy is.
9. Open the browser's console, and check there are no errors.
