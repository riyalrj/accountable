# Status

The MVP in `docs/plan.md` is built: all eight phases. `npm test` passes, and the walkthrough in the plan (SC9) has been done, from a fresh copy in a folder whose path has a space. The walkthrough found four bugs, now fixed and covered by tests. A few small things are under "Still open".

## Run, test and reset

| What | Command | Notes |
|---|---|---|
| Run the app | `npm run dev` | Installs what's missing (npm and uv), starts FastAPI on 8000 and Vite on 5173, then prints `Accountable is running at http://localhost:5173`. Ctrl+C stops both. |
| Run all tests | `npm test` | pytest, then Vitest (with `tsc --noEmit` first), then Playwright, in turn. Fails if any of them fails. |
| One test suite | `npm run test:api`, `npm run test:web`, `npm run test:e2e` | Playwright projects: `npx playwright test --project=e2e`, `--project=reset`, `--project=perf` (use `=`, not a space). |
| Reset the data | `npm run seed` | Puts the sample data back. Safe while the app is running; refresh the page after. |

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
- **Speed test method:** tracing is off for the `perf` project (its DOM snapshots run on the page's main thread), and the pipeline figure is the median of five keyboard moves.

## Checked

- `npm test`: see "Last full test run" below.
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
- Dashboard and pipeline screenshots at 1440×900 compared with mockup C: layout, type, colors and spacing match. The record pages and tables have no mockup; they follow its band and panel style.
- axe (WCAG 2.2 A and AA rules) finds nothing on any page, dialog or the not-found page.
- Brand palette check (dataviz validator, light mode): CVD separation passes. Two checks fail: Marigold is lighter than the band the validator wants, and Coral and Marigold are close for normal vision (ΔE 14.5, the floor is 15). These are the brand colors (spec decision 2), so they're kept, and every colored mark has its name or figures beside it in text.

## Still open

- **Commit.** Nothing is committed yet; the app is untracked on the `mvp` branch.
- **Small:** at 1024 px the Contacts search placeholder is cut short. The box has its own label, so it still works.
- **Small:** at 1024 px a late card's close date wraps onto two lines ("Dec 4, / 2026") beside the Late tag.
- **Windows note:** in `cmd.exe`, Ctrl+C on `npm run dev` stops both servers, then Windows asks "Terminate batch job (Y/N)?" because npm runs as a batch file there; either answer is fine. PowerShell doesn't ask. `concurrently` also reports the API as "exited with code 1", which is how uvicorn ends on Ctrl+C on Windows.

## Last full test run

`npm test` on Dec 8, 2026, after the walkthrough fixes, passes (exit code 0):

- pytest: 194 passed.
- Vitest: 59 passed (type check clean).
- Playwright: 59 passed (e2e, reset and perf). On the large dataset, table search took 202 to 209 ms after the last key and sorting 115 to 133 ms; a keyboard move on the 1,400-card board updated the totals in a median of 56 ms (134, 42, 56, 114 and 46 ms). The limit is 300 ms.

## History

- Build: pipeline columns virtualized (the student's choice when the board missed its speed limit); walkthrough by hand done, with four fixes from it.
- Build: phases 1 to 8 of `docs/plan.md`.
- Build: `docs/plan.md` written. It lists the files that change, eight phases of work, the risks, and the tests that prove each requirement.
- Design: mockup C (Midnight band) chosen and recorded in `docs/spec.md` section 3.11. The three mockups are in `docs/mockups/`.
- Design: `docs/spec.md` written with the MVP's requirements and design. `docs/TECH_STACK.md` lists the libraries, prerequisites, setup and environment variables.
- Plan: `docs/intent.md` updated with the answers from the intent interview.
