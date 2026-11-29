# Status

The MVP is built, following `docs/plan.md`. All nine phases are done except the hands-on walk-through, which is for a person to do (see Next). `npm test` passed in full twice in a row on the final code.

## Running it

Install Node.js 24 or later, uv and Google Chrome. The first run needs the internet once, to fetch the npm packages, the Python packages and Python 3.12.

- `npm run dev` installs whatever is missing, starts the backend and frontend, and prints the address to open in Chrome. Ctrl+C stops both.
- `npm run seed` resets the data to the sample data after you type `yes`. `npm run seed -- --yes` skips the question.
- `npm test` runs pytest, then the type check and Vitest, then Playwright, and fails if any of them fails. The tests use their own database and ports, so they can run while `npm run dev` is running. A full run takes about 10 minutes. `AGENTS.md` lists the script for each suite.

## Done

- Plan, design and the chosen mockup (C, Midnight hero), as recorded in `docs/intent.md`, `docs/spec.md` and `docs/plan.md`.
- Phase 1: the one command. Ctrl+C frees ports 8000 and 5173 (checked on Windows).
- Phase 2: the five tables, the rules in `backend/accountable/rules.py`, the sample data and `npm run seed`.
- Phases 3 and 4: the whole API. With the speed test data, the slowest call takes about 30 ms.
- Phase 5: the frontend foundation.
- Phase 6: the Organizations, Contacts and Deals tables, record pages, forms, delete dialogs and timelines.
- Phase 7: the pipeline, with mouse and keyboard moves through dnd-kit, instant totals and a rollback when a save fails. dnd-kit's own keyboard sensor works, aimed by `keyboard.ts`, so the fallback keyboard mode wasn't needed.
- Phase 8: the dashboard, laid out as in mockup C.
- Phase 9: axe finds nothing on any page, form or dialog. No page asks for anything outside 127.0.0.1 and all three fonts load. Every screen was checked by eye at 1440 x 900 and 1280 x 800 against mockup C, with no console errors.
- Tests: 195 pytest tests, 75 Vitest tests and 58 Playwright tests, covering every item in the plan's Proof section. A planted failing pytest test, type error, Vitest test and Playwright test each made `npm test` exit with an error.

## Differences from the plan

- Vite 8 refuses to start a second dev server for the same project, so the end-to-end tests start theirs with `--bypass-lock`.
- `GET /api/meta` also returns a new deal's defaults, so the deal form keeps no copy of the 30-day rule. The spec's API table says so.
- After a drop, the board is redrawn in the drop handler rather than in `onMutate`. A move queued behind another one would otherwise wait for it before showing.
- Below 1400 px wide, the dashboard puts Open pipeline and Sales funnel side by side, with Deals won and lost underneath at full width. At 1280 px, three panels in a row were too narrow for the pipeline table and the funnel labels.
- `speed.spec.ts` times each page from the click that opens it in the app to its data on screen, measured inside the browser. With the speed test data, the medians were: dashboard 554 ms, pipeline 345 ms, the other pages 56 to 224 ms. A search updates within 0.2 s of the pause.
- Starlette warns that its test client wants `httpx2` rather than `httpx`. The tests still pass. Swapping the dev dependency would silence it.

## Fixed after the full test runs

- After a change, every list now refreshes even if it was still loading. When a search was loading at the moment a record was deleted, the list could keep showing the deleted record, because TanStack Query reused the request it already had on its way. `refreshAfterChange` now cancels those requests and asks again (`lib/queries.test.ts` proves it).
- The organization and main contact fields no longer empty and refill their list while you type.
- The Done checkboxes are now native checkboxes styled to match, which halved the dashboard's time with the speed test data.
- A `test.only` left in a test now fails `npm test`. Before, Playwright allowed it unless `CI` was set, so one stray `test.only` ran that test alone and the run passed, and Vitest did the same within a file. `forbidOnly` in `playwright.config.ts` and `allowOnly` in `frontend/vite.config.ts` now block it.
## Matched to mockup C

Compared with Playwright at 1440 x 900, by measuring the same elements in the mockup's HTML and in the app. The screenshots are in `tmp/compare/`. No page overflows at 1440 or 1280, the console shows no errors, and `npm test` passed after these changes.

- The font was set on `html` as well as `body`. That made 1rem 14 px rather than 16 px, so every Tailwind spacing size came out 12.5% small: buttons were 35 px tall instead of 40, the frame's padding 14 px instead of 16, the pipeline's summary bar 67 px instead of 74. The font is now set on `body` only. The frame, sidebar, page header, hero, panels, summary bar, columns, Add deal buttons and cards now measure the same as the mockup.
- Shaded rows start with the first row and include the row's heading cell, as in the mockup. In the Open pipeline table, the shading used to start at the Deals column.
- A pipeline column's "expected" line is in Instrument Sans, as in the mockup, rather than JetBrains Mono.
- The board runs down to the bottom of the frame.
- The funnel's tallest bar is 150 px, with 8 px between bars. Deals won and lost leaves one step of room above its tallest bar.
- A long follow-up description wraps onto a second line rather than being cut off.
- The stage-change icon is the mockup's, with the top arrow pointing right.
- Rows in the Organizations, Contacts and Deals tables use the mockup's 8 px cell padding.

Two differences are on purpose. The sidebar stays in view as the page scrolls, so a full-page screenshot shows it ending at the window's height, where the static mockup runs it down the whole page. A pipeline column shows a thin scrollbar when its cards don't fit, where the mockup cuts them off.

## Known issues

- **A full browser refresh takes 1.5 to 2.5 seconds** on the development server with the speed test data, which misses criterion 9 for that case. Opening pages within the app is well under a second. Most of the refresh goes on Vite serving about 105 separate modules. Serving a production build from `npm run dev` would fix it, but that changes how the one command works, so it's your call.
- **Some brand colors are light for charts.** Sea Green, Marigold, Coral and the Lost grey are under 3:1 against white as chart marks. Following the spec, every stage color has its name beside it, the won and lost chart has a legend and tooltips, and every chart has a text summary.
- If `npm run dev` is killed outright rather than stopped with Ctrl+C (by the system, say), the backend and frontend keep running. Starting it again then says which port is in use.

## Next

- The manual walk-through in `docs/plan.md` (criterion 10): use the app end to end in Chrome with the console open, and note anything that looks off here.
- Decide on the full-refresh speed above.
