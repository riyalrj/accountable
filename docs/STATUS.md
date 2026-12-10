# Status

The MVP in `docs/changes/mvp/plan.md` is built: all eight phases. `npm test` passes, and the walkthrough in the plan (SC9) has been done, from a fresh copy in a folder whose path has a space. The walkthrough found four bugs, now fixed and covered by tests. A few small things are under "Still open".

## Run, test and reset

| What | Command | Notes |
|---|---|---|
| Run the app | `npm run dev` | Installs what's missing (npm and uv), starts FastAPI on 8000 and Vite on 5173, then prints `Accountable is running at http://localhost:5173`. Ctrl+C stops both. |
| Run all tests | `npm test` | pytest, then Vitest (with `tsc --noEmit` first), then Playwright, in turn. All three run even after one fails, and it exits non-zero if any test fails. A `test.only` left in a Vitest or Playwright file fails it too. |
| One test suite | `npm run test:api`, `npm run test:web`, `npm run test:e2e` | Playwright projects: `npx playwright test --project=e2e`, `--project=reset`, `--project=perf` (use `=`, not a space). |
| Reset the data | `npm run seed` | Puts the sample data back. Safe while the app is running; refresh the page after. |
| Every check | `npm run check` | Prettier, ESLint, ruff format, ruff check, tsc, ty, gitleaks, then the three test parts with unit coverage of at least 80%. Runs them all even after one fails, then lists each as pass or FAIL; exits non-zero if any failed. Needs gitleaks installed. |
| Checks without Playwright | `npm run check:quick` | The same, without the end-to-end tests: about 75 s instead of 6 min. |
| Fix the formatting | `npm run format` | Prettier, then ruff's import order and ruff format. |

The tests never touch `data/accountable.db`. Playwright runs its own servers on ports 8101/5174 (e2e), 8102/5175 (perf, large dataset) and 8103 (restart test), with databases in the system temp folder. Screenshots from `look.spec.ts` are saved to `test-results/screens/` (git ignores it).

## What's built

- **Server (phases 1 to 3):** FastAPI and SQLite (WAL) with organizations, contacts, deals, activities, stage history, the pipeline board, the dashboard figures, sample data (`npm run seed`) and a large dataset for speed tests. 194 pytest tests.
- **Tables (phase 4):** Organizations, Contacts and Deals with search, sorting, paging, filters (contact status, deal stage, late only) kept in the address, add, edit and delete with the impact named.
- **Record pages (phase 5):** an organization's contacts and deals; contact and deal timelines with logging, editing and deleting activities, follow-ups and Mark done.
- **Pipeline (phase 6):** six columns, drag and drop with the mouse, the keyboard (Space, arrows, Space) and an actions menu, with screen reader announcements; totals that change before the server replies; failed moves put back. Each column draws only the cards in view, so a board of 1,400 cards keeps up.
- **Dashboard (phase 7):** greeting, alert links, four headline figures, open pipeline by stage, the funnel, revenue and deals-won charts (with tooltips and hidden summary tables), follow-ups with Mark done, recent activity.
- **Proof (phase 8):** all the Playwright specs in the plan, including axe on every page and dialog, keyboard-only use, restart, reset and speed.

## Changes from the plan

- **Funnel:** plain HTML bars, not a Recharts chart, so the "78% carried on" pills sit between the rows as real text. It looks like the mockup.
- **Dialogs only build their form when opened.** Every table row has Edit and Delete dialogs; building 25 closed forms on each search made the tables too slow. Searching now updates the rows in about 200 ms after the last key, and sorting takes about 130 ms (limit 300 ms).
- **Table rows are memoized** and the next page starts loading as soon as the search, sort or page changes, for the same reason.
- **Pipeline collision detection** finds the column first, then the closest card in it. Checking every card's position cost about 170 ms a step on a large board.
- **Pipeline columns are virtualized**, which the plan ruled out (risk 3), but the student chose it when the board missed its speed limit. With TanStack Virtual (`@tanstack/react-virtual`, added to `docs/TECH_STACK.md`), each column draws the cards in view and six more either side, with padding standing in for the rest; card heights are measured. A keyboard move on the 1,400-card board went from a median of 337 ms to 51 ms. What the plan feared would break still works, and `perf/speed.spec.ts` now proves it on the large board: every card can be reached by scrolling and by Tab, Space and the arrows move a card down a long column, a mouse drop halfway down a scrolled column lands beside the card it's let go on, and Move to top from far down a column scrolls back up and returns focus to the card's actions button. Cards carry `aria-posinset` and `aria-setsize`, so screen readers still hear "5 of 250". The board check counts cards from the column headings, since most aren't drawn. One side effect: the browser's own find (Ctrl+F) only finds cards that are drawn; the Deals table search covers that.
- **Picker fixes:** after typing in the organization or contact picker, the first match is highlighted, so Enter picks it. Before, Enter could pick nothing (cmdk kept pointing at an option that the server's results had replaced). And Enter pressed before the results for the typed text arrive now waits for them, then picks the first match (see the walkthrough below). While results are loading the list is dimmed and marked busy.
- **Tables at 1024 px:** cells use 8 px padding below 1280 px, and emails and websites wrap after `@` or before a dot, so no table scrolls sideways.
- **Test servers skip Vite's lock** (`--bypass-lock`). Vite 8 refuses a second dev server for the same project, which stopped `npm test` from starting the e2e and perf servers together, and would stop the tests while the app is open. `npm run dev` keeps the lock.
- **Speed test method:** tracing is off for the `perf` project (its DOM snapshots run on the page's main thread). Each figure is the median of five tries: five searches and five sorts on each table, each from a freshly loaded page, and five keyboard moves on the board.
  - **Why the median (chosen by the student, Dec 9):** the table tests used to time one search and one sort, so one slow moment failed them. A full `npm run check` with other apps busy failed two searches (contacts 410 ms, deals 308 ms), with every other timed step in that run slower too (Vitest 92 s instead of about 35). Single tries jump: in one run, an organizations search took 298 ms and a sort 312 ms, while their other tries took 161 to 214 ms.
  - **It still catches a slowdown, with less margin:** with the Dec 8 table regression put back for a moment (the body drawn again on each key press), every try got slower and the check failed on contacts and deals (deals search median 318 ms). The organizations medians stayed under the limit, at 265 and 273 ms.
  - **The limits assume full CPU speed:** on battery, with the CPU at 1.0 of 2.9 GHz, sorting took 330 to 400 ms and the pipeline 237 ms. Run the speed tests on mains power. Plugged in on Dec 9, the medians were: search 206 to 212 ms, sorting 143 to 277 ms, pipeline 61 ms.

## Checked

- `npm run check`: see "Last full check" below.
- **CI workflow**, first checked Dec 9, 2026, before any push, then run on GitHub on Dec 10:
  - The first run, on `harness` in the student's fork (run 48476077086), passed in 4 min 35 s with no warnings. Both gitleaks scans found no leaks; `npm run check` passed all 10 checks in 250 s with the latest uv (0.13.13) and the runner's Chrome: 194 pytest and 137 Vitest tests, coverage the same as on Windows, and 59 Playwright tests. On the runner, the speed medians were 181 to 188 ms for table search after the last key, 96 to 120 ms for sorting and 53 ms for a keyboard move on the board (limit 300 ms). The report upload was skipped, as nothing failed.
  - The secrets step runs `node scripts/secrets.mjs` rather than plain `gitleaks git`, because `.gitleaks.toml` allows keys in `.env`. In throwaway repos, a key in a `.env` that was committed and later removed passed `gitleaks git` (exit 0) but failed the script (exit 1). A key in a tracked source file failed both, and a clean repo passed both.
  - The "Install gitleaks" step, copied from `ci.yml` as written, ran under bash in Ubuntu (WSL): the download matched its SHA-256, and gitleaks 8.30.1 ran from the folder the step added to the PATH. With a wrong SHA-256, the step exited 1 before unpacking anything. That Linux gitleaks found no leaks in this repo's history.
  - With `CI` set, Playwright wrote `playwright-report/index.html`; without it, no report.
  - Prettier and ESLint pass on the new files. The workflow wasn't checked with actionlint, which would have had to be downloaded.
  - The lockfile lists the Linux builds of rolldown, Tailwind's oxide and lightningcss, which `npm ci` on the runner needs. No test compares screenshots, and the one test that depends on the OS (`restart.spec.ts`) handles Linux.
- **The three hooks**, checked Dec 8, 2026:
  - The pre-commit hook was run the way git runs it (`.git/hooks/pre-commit`), with throwaway staged files. Badly formatted TypeScript and Python files came out formatted, with the fix staged and nothing left unstaged, and then every check passed. Next, a lint error, a type error in each language and a fake GitHub token: ESLint, ruff check, tsc, ty and gitleaks all failed, and the hook exited 1, which stops a commit. It took about 5 s. gitleaks now names the file and line of a leak (`--verbose`, with the secret still redacted). A real `git commit` wasn't run, as commits are the student's.
  - The `.env` guard was given 17 sample tool calls. It blocked edits and writes to `.env` in any folder, and shell commands that name it; it allowed `.env.example`, `.envrc` and `app.env`. In the session itself, it blocked a write to a `.env` in a scratch folder, and it blocked a test command that had `.env` in its text.
  - The Stop hook was run with throwaway failing files. It blocked, and listed the 5 failed checks with what each printed. With `stop_hook_active` set, it let Claude stop in 0.2 s without running anything. With nothing failing, it let Claude stop after `npm run check:quick` passed (73 s). Every turn now ends with that wait. With a check or test run still going in the background (`npm run check`, `npm test`, pytest, Vitest or Playwright), it let Claude stop at once, since Claude wakes when the run ends and two runs at once would write the same coverage files; with only `npm run dev` going, it still checks. Live, in the session: a turn ended with a throwaway Python file that had an unused import, and the hook stopped the turn and sent back ruff's error with the list of checks; the file was deleted and `npm run check:quick` passed.
- **`npm run check` fails when a check fails**, checked Dec 8, 2026, with two throwaway files: a TypeScript and a Python function of complexity 16, badly formatted. ESLint (`complexity`, "16. Maximum allowed is 15") and ruff (`C901`, "16 > 15") both caught them, and so did Prettier and ruff format; the run listed the four as FAIL, ran the rest, and exited 1. The files were then deleted.
- **What the checks found, and the fixes (no rule turned down or off):** ESLint's React Hooks rules found refs written during render (`useTableState`, `useBoard`, the pipeline page), React Hook Form's `watch()` (now `useWatch`), a Map rebuilt on each render (pipeline scrollers) and a memo missing a dependency (table body); jsx-a11y found `aria-invalid` on the picker's button, which ARIA doesn't allow there (now `data-invalid`, styled the same; the error is still linked with `aria-describedby`). The complexity limit split the functions over 15, among them the sample data builder (complexity 42; the sample data it makes is byte for byte the same), the delete dialog's wording and the pipeline's arrow-key targets. ruff and ty found inserts reading `inserted_primary_key` (now `RETURNING`), untyped dicts and a nested `if`. Unit coverage of the frontend was 19%; 78 tests of the pages through a fake API brought it to 97%.
- **A speed regression from the lint fixes, found by the check and fixed.** The first full run failed the speed tests: table search took 320 to 455 ms after the last key and sorting 280 to 360 ms (limit 300). The cause: the table body's memo now listed TanStack Table's `table`, and `useTable` returns a new object on every render (its source spreads the table with the options passed in), so every row was drawn again on each key press. The body is now drawn from the rows and column specs directly, and search is back to about 200 ms and sorting about 150 ms.
- **`npm test` fails when a test fails**, checked Dec 8, 2026, by planting a failing test in each runner: `npm run test:api`, `test:web` and `test:e2e` each exit 1, and `concurrently --success all` exits 1 when any part does, after running the rest. Every test file sits where its runner looks (pytest `backend/tests`, Vitest `src/**/*.test.ts`, Playwright `e2e/` across the e2e, reset and perf projects), and none is skipped. Before this check, a stray `test.only` quietly ran just that test and passed; Vitest (`allowOnly: false`) and Playwright (`forbidOnly: true`) now fail on it, which was checked the same way.
- **Walkthrough by hand (SC9), Dec 8, 2026**, in Chrome at 1440×900 with the console watched, from a fresh copy in a folder whose path has a space. The copy had the files a commit would hold, since the app isn't committed yet, so a `git clone` would only have the docs. All ten steps passed after the fixes below:
  1. The dashboard matches the mockup C screenshot panel by panel.
  2. Added Walkthrough Harbor Supply, Priya Walker (a lead) and a $48,000 deal for them; found each by search; sorted each table both ways.
  3. Logged a call on the deal with a follow-up for tomorrow. It showed on Priya's timeline ("On deal: ...") and under Next 7 days on the dashboard.
  4. Dragged the deal New, Qualified, Proposal, Negotiation, Won with the mouse. Expected revenue rose by $7,200, then $12,000, then $12,000 while the card was still held; Won took $48,000 and one deal off the open pipeline, set the close date to today and made Priya a customer, with the timeline entry.
  5. Moved another card with Tab, Space, Right, Down, Space. The announcements were right at each step and focus stayed on the card.
  6. Marked the follow-up done from the dashboard with Space. It left the list, focus moved to the next one, and the timeline shows Done.
  7. Edited and deleted the call; deleted the deal ("Its 4 stage changes will be deleted too"), the contact ("The 1 deal where Priya Walker is the main contact will be kept, with no main contact") and the organization ("Its 1 deal will be kept, with no organization"). Cancel has focus in each dialog.
  8. Refreshed, then stopped with Ctrl+C (sent to the app's console window) and ran `npm run dev` again. Ctrl+C stopped every node, uv and python process and freed both ports. After the restart every column's order and every count was the same.
  9. `npm run seed` with the app running, then a refresh: back to 24 organizations, 70 contacts and 63 deals.
  10. Stopped the app and started it with npm and uv pointed at a proxy that doesn't exist, which stops both from downloading (checked: both failed to reach the internet that way). It started in under a second, the three fonts loaded, and every request the browser made went to localhost:5173. The computer's network itself wasn't turned off, as that would have cut off the session doing the walkthrough.
  The console showed nothing but React's DevTools notice, and Vite's "server connection lost" while the app was stopped on purpose. Screenshots are in `test-results/walkthrough/`.
- **Bugs the walkthrough found, each reproduced, fixed and covered by a test that failed before the fix:**
  - **Pressing Enter straight after typing in a picker picked the wrong record.** For about half a second after a key press the list still shows the last results, and cmdk highlights the first item on each key press. So typing a new organization's name and pressing Enter at once picked Ashgrove Plastics (the first organization in the old list), and in the contact picker it picked "No main contact". The deal saved without its contact. Test: `keyboard.spec.ts`, "typing in a picker and pressing Enter at once picks the first match".
  - **The whole page scrolled sideways on the pipeline at 1024 px.** The hidden " deals" text in the Won and Lost headings (scrolled out of the board) is positioned absolutely, and nothing in the board contained it, so it widened the page to 1,352 px. The board now contains it (`relative`).
  - **The board scrolled sideways by 4 px at 1440 px**, because each column's card list reaches 4 px past the column for the focus outline. The board is padded by the same 4 px.
  - **A long organization name widened its pipeline column** instead of being cut short with "...", so that column's cards scrolled sideways. The card list's grid column can now shrink (`grid-cols-1`).
  - The last three show only with visible scrollbars, as on Windows; headless Chrome hides them, so the screenshots in the tests looked fine. `look.spec.ts` now measures it: on every screen at both sizes the page doesn't scroll sideways, and no pipeline column does, with a long organization name on the board.
- A copy of the files a commit would hold, in a folder whose path has a space (no `node_modules`, `.venv` or database), ran `npm run dev`: it installed everything, created and seeded its database and printed the address after 145 s.
- **Compared with mockup C, Dec 8, 2026**, with Playwright at 1440×900: the position and size of about 50 matching elements on the dashboard and the pipeline, the chart gridlines and labels, and the colors, fonts, radii and shadows of about 45 elements. Colors, fonts and radii already matched; the spacing was off by 1 to 20 px in places, now fixed:
  - Tailwind's `text-xs`, `text-sm`, `text-lg` and `text-xl` set their own line heights (16 px for 12 px text, 20 px for 14 px); the mockup keeps the body's 1.45 at every size. The theme now does the same (`styles.css`). This made table rows, funnel pills, the rail labels and activity times 0.4 to 1.4 px short each.
  - The pipeline board ended 20 px above the mockup's: the page height left room for the 40 px bottom padding of other pages. The pipeline page now has 24 px, as in the mockup.
  - The stage table's total row had no padding under it (7 px in the mockup).
  - The chart margins: the revenue plot was 180 px tall (172 in the mockup) and the deals-won plot 180 (186). The revenue line now has round joins, and this month's hollow point is 4.5 px.
  - Smaller ones: the rail's gaps and checkmark (22 px, now 20), the follow-up circles (22 px, now 20), the card menu button (32 px, now 28) and the gaps inside a card, the pipeline band's title and figures, and the chart headings' "in the last 12 months".
  - After the fixes every element measured is within 0.5 px of the mockup, apart from what depends on the data (the app has 10 follow-ups, the mockup 9). Screenshots before and after, and side by side with the mockup, are in `test-results/mockup-compare/` (git ignores it).
  - The record pages and tables have no mockup; they follow its band and panel style, and pick up the line-height change.
- axe (WCAG 2.2 A and AA rules) finds nothing on any page, dialog or the not-found page.
- Brand palette check (dataviz validator, light mode): CVD separation passes. Two checks fail: Marigold is lighter than the band the validator wants, and Coral and Marigold are close for normal vision (ΔE 14.5, the floor is 15). These are the brand colors (spec decision 2), so they're kept, and every colored mark has its name or figures beside it in text.

## Still open

- **Small:** at 1024 px the Contacts search placeholder is cut short. The box has its own label, so it still works.
- **Small:** at 1024 px a late card's close date wraps onto two lines ("Dec 4, / 2026") beside the Late tag.
- **Windows note:** in `cmd.exe`, Ctrl+C on `npm run dev` stops both servers, then Windows asks "Terminate batch job (Y/N)?" because npm runs as a batch file there; either answer is fine. PowerShell doesn't ask. `concurrently` also reports the API as "exited with code 1", which is how uvicorn ends on Ctrl+C on Windows.

## Last full check

`npm run check` on Dec 10, 2026 passes (exit code 0, all 10 checks, 6.8 min, after `docs/IMPROVE.md` was added):

- Prettier, ESLint, ruff format, ruff check, tsc and ty: clean.
- gitleaks: no leaks in 233 commits or in the working tree.
- pytest: 194 passed (20 s), coverage 98.2%.
- Vitest: 137 passed (type check clean), coverage 97.3% of statements, 90.6% of branches, 96.9% of functions, 98.8% of lines.
- Playwright: 59 passed (e2e, reset and perf, 4.4 min), including axe on every page and dialog and the check that nothing scrolls sideways at 1440 and 1024 px. On the large dataset, the medians of five tries were 196 to 205 ms for table search after the last key and 115 to 124 ms for sorting; a keyboard move on the 1,400-card board updated the totals in a median of 47 ms. The limit is 300 ms.

## History

- Harness: improve. `docs/IMPROVE.md` says how to improve the harness after each change, and `AGENTS.md` says to follow it at Deploy, after the review fixes and before the merge.
- Harness: CI. A GitHub Actions job, `check`, runs on every push to any branch: the secrets check first, then `npm run check` with the runner's Google Chrome, and it uploads the Playwright report when the run fails.
- Test: the table speed tests check the median of five searches and five sorts, as the pipeline and API speed tests already did, so one slow moment on a busy computer no longer fails them. The 300 ms limit is unchanged.
- Harness: hooks. A lefthook pre-commit hook formats the staged files, then runs lint, types and gitleaks. In Claude Code, `npm run check:quick` runs at the end of each turn and sends a failure back once, and `.env` can't be changed.
- Harness: `npm run check`, `npm run check:quick` and `npm run format`, with Prettier, ESLint (TypeScript, React Hooks, jsx-a11y), ruff, ty, a complexity limit of 15, gitleaks and 80% unit coverage. What the checks found is fixed, and the page tests added for coverage. `AGENTS.md` says to run `npm run check` before calling work done.
- Harness: `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks each change against it.
- Harness: docs reorganized for future changes. `intent.md` and `plan.md` moved to `docs/changes/mvp/` (the History entries below give their old paths). `docs/spec.md` rewritten to describe the whole product as it stands, with the problem statement from the intent and the changes from the plan listed above; the requirement IDs, decision numbers and section numbers that the code cites are unchanged. `AGENTS.md` says to read the spec first and only the current branch's folder in `docs/changes/`. `docs/REVIEW.md` flags code the spec doesn't describe.
- Test: the dashboard and pipeline measured against mockup C with Playwright, and the spacing fixed to match.
- Test: `npm test` checked to run every test and fail if any fails; a stray `test.only` now fails it; the command is in `AGENTS.md`.
- Build: pipeline columns virtualized (the student's choice when the board missed its speed limit); walkthrough by hand done, with four fixes from it.
- Build: phases 1 to 8 of `docs/plan.md`.
- Build: `docs/plan.md` written. It lists the files that change, eight phases of work, the risks, and the tests that prove each requirement.
- Design: mockup C (Midnight band) chosen and recorded in `docs/spec.md` section 3.11. The three mockups are in `docs/mockups/`.
- Design: `docs/spec.md` written with the MVP's requirements and design. `docs/TECH_STACK.md` lists the libraries, prerequisites, setup and environment variables.
- Plan: `docs/intent.md` updated with the answers from the intent interview.
