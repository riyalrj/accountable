# Status

The MVP is built, following `docs/changes/mvp/plan.md`. All nine phases are done except the hands-on walk-through, which is for a person to do (see Next). `npm test` passed in full twice in a row on the final code, and again after the fixes from the review.

## Running it

Install Node.js 24 or later, uv and Google Chrome. The first run needs the internet once, to fetch the npm packages, the Python packages and Python 3.12.

- `npm run dev` installs whatever is missing, builds the frontend, starts the backend and frontend, and prints the address to open in Chrome. Ctrl+C stops both. It serves a production build of the frontend, so frontend changes show after a restart.
- `npm run dev -- --hot` serves the frontend from Vite's dev server instead, so frontend changes show as you save them. Use it while changing the code. A full refresh is slower there, 1 to 2.5 seconds with a few thousand records.
- `npm run seed` resets the data to the sample data after you type `yes`. `npm run seed -- --yes` skips the question.
- `npm test` runs pytest, then the type check and Vitest, then Playwright, and fails if any of them fails. The tests use their own database and ports, so they can run while `npm run dev` is running. A full run takes about 10 minutes. `AGENTS.md` lists the script for each suite.
- `npm run check` runs the formatting, lint, type and secrets checks, then `npm test` with at least 80% unit test coverage, and stops at the first that fails. `npm run check:quick` leaves out the end-to-end tests, and `npm run format` fixes the formatting. The secrets check needs gitleaks: `winget install -e --id Gitleaks.Gitleaks` on Windows or `brew install gitleaks` on a Mac.
- `git commit` runs the pre-commit hook in `lefthook.yml`, which takes about 20 to 30 seconds. `npm install` sets it up, and `npx lefthook install` sets it up again if it goes missing.

## Done

- Plan, design and the chosen mockup (C, Midnight hero), as recorded in `docs/changes/mvp/intent.md`, `docs/spec.md` and `docs/changes/mvp/plan.md`.
- Phase 1: the one command. Ctrl+C frees ports 8000 and 5173 (checked on Windows).
- Phase 2: the five tables, the rules in `backend/accountable/rules.py`, the sample data and `npm run seed`.
- Phases 3 and 4: the whole API. With the speed test data, the slowest call takes about 30 ms.
- Phase 5: the frontend foundation.
- Phase 6: the Organizations, Contacts and Deals tables, record pages, forms, delete dialogs and timelines.
- Phase 7: the pipeline, with mouse and keyboard moves through dnd-kit, instant totals and a rollback when a save fails. dnd-kit's own keyboard sensor works, aimed by `keyboard.ts`, so the fallback keyboard mode wasn't needed.
- Phase 8: the dashboard, laid out as in mockup C.
- Phase 9: axe finds nothing on any page, form or dialog. No page asks for anything outside 127.0.0.1 and all three fonts load. Every screen was checked by eye at 1440 x 900 and 1280 x 800 against mockup C, with no console errors.
- Tests: 196 pytest tests, 80 Vitest tests and 61 Playwright tests, covering every item in the plan's Proof section. A planted failing pytest test, type error, Vitest test and Playwright test each made `npm test` exit with an error.

## Differences from the plan

- `npm run dev` serves a production build of the frontend rather than Vite's dev server (see "Fixed after the review"). The end-to-end tests still use the dev server, where React's development warnings count as console errors, plus a production build on port 5181 for `speed.spec.ts`.
- Vite 8 refuses to start a second dev server for the same project, so the end-to-end tests start theirs with `--bypass-lock`.
- `GET /api/meta` also returns a new deal's defaults, so the deal form keeps no copy of the 30-day rule. The spec's API table says so.
- After a drop, the board is redrawn in the drop handler rather than in `onMutate`. A move queued behind another one would otherwise wait for it before showing.
- Below 1400 px wide, the dashboard puts Open pipeline and Sales funnel side by side, with Deals won and lost underneath at full width. At 1280 px, three panels in a row were too narrow for the pipeline table and the funnel labels.
- `speed.spec.ts` times the production build, measured inside the browser, with the speed test data. From the click that opens a page in the app to its data on screen, the medians were: dashboard 534 ms, deals 131 ms, the other pages 30 to 90 ms. A full refresh: dashboard 322 ms, pipeline 239 ms, deals 134 ms. A search updates within 0.1 s of the pause. Free memory was low during that run, so these are on the slow side.
- Starlette warns that its test client wants `httpx2` rather than `httpx`. The tests still pass. Swapping the dev dependency would silence it.

## Fixed after the full test runs

- After a change, every list now refreshes even if it was still loading. When a search was loading at the moment a record was deleted, the list could keep showing the deleted record, because TanStack Query reused the request it already had on its way. `refreshAfterChange` now cancels those requests and asks again (`lib/queries.test.ts` proves it).
- The organization and main contact fields no longer empty and refill their list while you type.
- The Done checkboxes are now native checkboxes styled to match, which halved the dashboard's time with the speed test data.
- A `test.only` left in a test now fails `npm test`. Before, Playwright allowed it unless `CI` was set, so one stray `test.only` ran that test alone and the run passed, and Vitest did the same within a file. `forbidOnly` in `playwright.config.ts` and `allowOnly` in `frontend/vite.config.ts` now block it.

## Fixed after the review

- **A full browser refresh now meets criterion 9.** Measured with the speed test data, a refresh on Vite's dev server spent 360 to 530 ms loading about 105 separate modules before the app asked for its data, then up to 620 ms drawing with React's development build. The API answered in 20 to 80 ms either way. `npm run dev` now builds the frontend and serves the build with `vite preview`, where a refresh loads under 10 files. `npm run dev -- --hot` keeps the dev server for changing the code. Building adds about 5 to 10 seconds to each start.
- **Deleting the only row on the last page no longer leaves an empty page** that said "No contacts yet." above "51-50 of 50". The table moves back to the new last page and replaces the history entry, so Back doesn't return to the empty page (`usePageInRange` in `lib/useTableParams.ts`).
- **A contact's page has a "New deal" button**, as the spec asks of every table on a record page. The form starts at the contact's organization, with them as the main contact. A contact with no organization gets no button, since a deal's main contact has to work at its organization.
- **`PATCH /api/deals/{id}` with `probability: null` returns a 422** with "Enter a probability from 0 to 100", rather than a 500 from the database's NOT NULL check. The form never sent it, so only the API was affected.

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

- **Some brand colors are light for charts.** Sea Green, Marigold, Coral and the Lost grey are under 3:1 against white as chart marks. Following the spec, every stage color has its name beside it, the won and lost chart has a legend and tooltips, and every chart has a text summary.
- If `npm run dev` is killed outright rather than stopped with Ctrl+C (by the system, say), the backend and frontend keep running. Starting it again then says which port is in use.

## Next

- The manual walk-through in `docs/changes/mvp/plan.md` (criterion 10): use the app end to end in Chrome with the console open, and note anything that looks off here.

## Docs reorganized (branch `harness`)

- `docs/intent.md` and `docs/plan.md` moved to `docs/changes/mvp/`. Each later change gets its own folder, `docs/changes/<branch name>/`, with its intent and plan.
- `docs/spec.md` now describes the whole product as it stands, starting with the problem statement from the MVP intent. The seven agreed concerns are written into the requirements and design they decided. The plan's decisions on what the spec left open moved into the spec too: the funnel's rules, rounding, empty figures, the order of entries, card positions, ports and settings. So did the dashboard's layout below 1400 px and the contact page's "New deal" button. Apart from the walk-through listed under Next, which is for a person, nothing in the MVP's folder needs reading again.
- `AGENTS.md` says to read the spec first and only the current change's folder. `docs/REVIEW.md` has a pass that flags code the spec doesn't describe.
- No code changed. Seven code comments still say "concern 4", "concern 5" or "concern 7", numbers from the old spec. Concern 4 is now Contacts 3, concern 5 is Activities and timelines 6, and concern 7 is Speed 1. They can be reworded in the next change that touches that code.
- `npm test` passed afterwards: 196 pytest, 80 Vitest and 61 Playwright tests.
- `AGENTS.md` points to `docs/STANDARDS.md`, and `docs/REVIEW.md` has a pass that checks changes against it.

## Checks added (branch `harness`)

- `npm run check`, `npm run check:quick` and `npm run format`, as set out under Checks in `docs/spec.md` and in `AGENTS.md`. ESLint replaces oxlint, and react-refresh's rule carries over the one rule oxlint had beyond React's.
- Versions: TypeScript 7 has no JavaScript API yet, so typescript-eslint gets TypeScript 6 through the `typescript` package name while `tsc` stays on 7, as Microsoft recommends. ESLint stays on 9, the newest that eslint-plugin-jsx-a11y supports.
- Two settings for Windows. Prettier keeps each file's line endings, because git checks files out with CRLF here. `.gitleaks.toml` skips `.venv/Lib/site-packages`, the Python packages, which gitleaks already skips on Mac and Linux, where the folder is `lib/python3.x/site-packages`.
- What the checks found was fixed without loosening any rule:
  - Formatting: about 60 files by Prettier and 18 by ruff format.
  - `build_sample_data` in `seed.py` had a complexity of 23. It's now one function for each kind of record, and the sample data it builds is byte for byte the same, checked for two dates.
  - ty: the routes returned dicts while promising Pydantic models. They now name their model in `response_model=`, and new ids come back through `RETURNING`. The OpenAPI schema is byte for byte the same.
  - 41 ESLint findings. The four forms keep their form-wide message in react-hook-form's root error rather than in state set by an effect, and read their preset through `useEffectEvent`. The deal form fills its fields in a layout effect, before they're drawn. `useReturnFocus` and the pipeline board no longer write refs while drawing, and the Combobox follows its value as React suggests. Helpers moved out of component files, the three tables share `PagedTable`, the chart labels became components of their own, Ctrl+Enter is caught on the dialog rather than the form, and the deal card says it's a button. Complexity is under 15 in Combobox, the forms and the tables.
- Coverage: the frontend's unit tests covered about 46%. 56 new Vitest tests open every page through the app's routes against a fake API (`frontend/src/test/sampleData.ts`). Coverage is now 93.5% of statements, 85.1% of branches, 93.9% of functions and 94.9% of lines. The backend's is 98%.
- With every file running at once and coverage on, a page test takes about three times as long as it does alone. Vitest allows 15 s a test and Testing Library waits up to 5 s for something to appear, against the defaults of 5 s and 1 s, which a delete test outlasted once. The search test waits for the whole word to be searched for, because a pause in the typing can search for part of it first. That failure was reproduced, and the fixed test passes against it.
- `npm run check` passed in full: 196 pytest tests at 98% coverage, 136 Vitest tests, 61 Playwright tests, and no secrets in 212 commits or on disk.
- pytest warns that Starlette's test client wants `httpx2` rather than `httpx`. It's a warning from the libraries, and the tests pass.

## Hooks added (branch `harness`)

- The pre-commit hook and the two Claude Code hooks, as set out under Hooks in `docs/spec.md` and in `AGENTS.md`. lefthook 2.2.4 is a dev dependency, and its install step sets up the git hook on `npm install`. `scripts/check-secrets.mjs --staged` scans the staged changes for the pre-commit hook.
- Fixed: the pipeline test "a card dropped between two cards..." read the Negotiation column's names before the board had loaded, so on a slow run it expected `undefined` either side of the dropped card. It failed once in a full run where a full refresh of `/` took 766 ms against the usual 300 ms. Delaying the pipeline API by 1.5 s made it fail the same way every time. It now waits for the column to show all its cards first, and passes with the delay.
- Fixed: with `.env` staged, the secrets check said git doesn't ignore `.env`, because `git check-ignore` counts a tracked file as not ignored. It now reads `.gitignore` alone (`--no-index`), so a staged `.env` gets the advice to run `git rm --cached .env`.
- Pre-commit hook, tested with test files staged and then removed:
  - A badly formatted TypeScript file and Python file with imports out of order were formatted and staged again, and an unstaged change to the same file was left as it was. All six jobs passed in 27 seconds.
  - Through a real `git commit`, each of these stopped the commit at its own job, and no commit was made: a TypeScript function and a Python function with a complexity of 16, a TypeScript type error, a ty type error, and a made-up GitHub token.
  - Badly formatted files with lint errors in `community_contributions/` passed and weren't changed.
  - In a throwaway clone with a dummy `.env`: a key in the ignored `.env` passed, a force-staged `.env` failed, and so did a `.env` missing from `.gitignore`.
- The `.env` hook, tested by feeding it the JSON Claude Code sends: 30 tool calls, all as expected. It blocks `.env` in any folder, `.ENV`, `.env.`, `.env:stream`, and shell commands that write, copy, delete or read `.env`. It lets through `.env.example`, `.envrc`, `process.env` and `$env:PATH`. Input that isn't JSON makes it exit 1, which `onFailure: "block"` turns into a block. Then live in a Claude Code session: a Bash and a PowerShell command writing a dummy `tmp/hooktest/.env` were blocked by the hook, and so was a Write to `tmp/hooktest/.env.`, while `tmp/hooktest/.env.example` was written. The existing `Read(./.env)` deny rule already stops Edit and Write on `.env` and `.ENV` before the hook runs, so the hook adds the shell commands and the other spellings.
- The Stop hook, tested by feeding it the JSON Claude Code sends:
  - With `stop_hook_active` true, it exits at once without running anything.
  - With a badly formatted file, it blocked in 11 seconds with Prettier's output.
  - With clean files, `npm run check:quick` passed in 4.4 minutes. Run again on the same files, it took half a second.
  - After a change to one file, it ran the checks again.
  - Then live in a Claude Code session, with a badly formatted file planted: when Claude finished its turn, the hook blocked, and Claude carried on with Prettier's output. Claude deleted the file, and `npm run check:quick` passed.
- `npm run check` passed in full afterwards: 196 pytest tests at 98% coverage, 136 Vitest tests, 61 Playwright tests, and no secrets in 213 commits or on disk.
- Not tested: a link to `.env` under another name, because Windows won't create links without Developer Mode. A program that writes `.env` without naming it on the command line, a script file say, isn't caught, because the hook sees only the tool call.

## CI added (branch `harness`)

- `.github/workflows/ci.yml`, as set out under CI in `docs/spec.md`. It uses actions/checkout, actions/setup-node and actions/upload-artifact v7, and astral-sh/setup-uv v10.4.0, its latest release, by full version because it has no major version tags past v7. gitleaks 8.30.1 is checked against the SHA-256 from its release page.
- `playwright.config.ts` adds Playwright's HTML report, in `tmp/playwright-report/`, when `CI` is set. Runs on your own computer are unchanged.
- Tested on this computer before the first push:
  - The workflow parses as YAML, with the trigger, permissions and steps as intended.
  - The gitleaks step's own text, run with `bash -e` as GitHub runs it: with the right checksum it unpacked gitleaks, and with a wrong one it stopped with exit 1 before unpacking anything.
  - In a fresh clone with every branch, the secrets step passed in 5 seconds before anything was installed. With a made-up GitHub token committed and removed again on another branch, it failed.
  - gitleaks skips `.venv/lib/python3.12/site-packages` and `node_modules`, where the packages are on the runner, and still found the same token in an ordinary file.
  - In that clone with `CI=true`: `npm ci` (lefthook set up no git hook, as intended under CI), `uv sync --locked`, then `npm run check` passed: 196 pytest tests at 98.45% coverage, 136 Vitest tests and 61 Playwright tests in 9.1 minutes. It wrote the HTML report.
  - With one end-to-end test broken on purpose, the report held the failed test's screenshot, trace and error context, 2.5 MB in all.
- Run on GitHub: the push of branch `harness-2` to the fork, `riyalrj/accountable`, passed in about 4.5 minutes on GitHub's Ubuntu runner and its Chrome. gitleaks found no secrets in 97 commits or in the files, and `npm run check` passed: 196 pytest tests at 98.45% coverage, 136 Vitest tests and 61 Playwright tests in 3.2 minutes. Nothing failed, so there was no Playwright report to upload (https://github.com/riyalrj/accountable/actions/runs/46432847151).
- Not tested: actionlint, which this session wasn't allowed to download.

## Improve step added (branch `harness`)

- `docs/IMPROVE.md` sets out how to improve the harness at Deploy, after the review fixes and before the merge, and `AGENTS.md` says to follow it then.
- The checks passed afterwards, run as `npm run check:quick` then `npm run test:e2e`: 196 pytest tests at 98% coverage, 136 Vitest tests, 61 Playwright tests, and no secrets in 215 commits or on disk.
