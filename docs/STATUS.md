# Status

- **The MVP** is built and on `main`, and `npm test` passes. Its intent and plan are in `docs/changes/mvp/`. What's left is the product owner's own check, the nine steps at the end of the plan. The MVP is done when that's done.
- **Dark mode** is built and on `main`, and `npm run check` passes. Its intent, plan and screenshots are in `docs/changes/dark-mode/`. It's been reviewed, what the review found is fixed, and `docs/IMPROVE.md` has been followed. What's left is the product owner's own check, the seven steps at the end of the plan.
- **The docs** are ready for future changes. The spec describes the whole product as built, checked against the code. `docs/spec.md` is the summary and index, and the detail is in `docs/specs/`, one file for each area. Each change gets its own folder in `docs/changes/`. The coding standards are in `docs/STANDARDS.md`, and reviews check changes against them.
- **The checks** are in place. `npm run check` covers formatting, lint, complexity, types, leaked secrets, every test and unit test coverage. What they found is fixed, with no rule turned off. Unit tests cover 96% of the backend and 99% of the frontend, where it was about 65%. The speed tests can fail on a busy computer, and then say how to run them again by themselves.
- **The hooks** are in place. Each commit is formatted and checked, Claude Code has to pass `npm run check:quick` or is sent back once to fix it, and it can't edit `.env`.
- **CI** is in place. GitHub runs `npm run check:quick` on every push to any branch. That leaves out the end-to-end tests, so `npm run check` has to pass on your own computer before each merge. The change to the quick check hasn't had a run on GitHub yet.
- **The improvement step** is in place. `docs/IMPROVE.md` says how to improve the checks and instructions at Deploy, before each change merges, and lists the mistakes to watch for. Dark mode was the first change to use it, and multi-user the second.
- **Sign-in, search and a user menu** are built on the `multi-user` branch. The intent and plan are in `docs/changes/multi-user/`. What's been checked:
  - Signing in: the local app's made-up teammates, and the built shared app against a pretend Supabase, in the end-to-end tests. Nothing has been deployed to Render yet.
  - The live Supabase project has its 7 tables, filled with the sample data, so `npm start` has run against it. Checked read-only through Supabase's MCP server: row-level security is on for every table, with no policies, and the publishable key's roles can't read any of them. Supabase's security advisor says the same, and warns that leaked password protection is off, which is a setting in its dashboard.
  - Your data: a copy of `data/accountable.db` upgrades with every record unchanged, 20 organizations, 45 contacts, 62 deals, 148 activities and 176 stage changes, all credited to Alex Rivera. On a throwaway Postgres, every request gave the same answer as on SQLite.
  - Search, the menu and the three themes have their unit and end-to-end tests, and the accessibility checks pass in both modes, on the sign-in screens, the menu and the search results.
  - Every new test was checked by breaking what it covers, 117 breaks in all. Each one was caught, after three tests that missed one were made stricter. The last seven were for the chosen theme's colors in the menu.
  - `npm run check`: formatting, lint, types, gitleaks, 498 backend tests and 383 frontend tests passed, with unit test coverage of 96% and 99%. One end-to-end test failed, because it pressed Enter in the menu before the focus had moved, which takes under a millisecond. The test now waits for it, as a person would, and then all 108 end-to-end tests passed. After the fixes from ui-check, every check passed again in one run, end-to-end tests included.
  - Each unit test takes under a second on its own. Three older ones take 0.7 to 0.9 seconds, and can pass a second when every file runs at once. When the computer is busy, the deal form's first test can pass its 10 second limit in `npm run check:quick`. It did twice while Chrome was using about half the processors and 1.3 GB of memory was free, and it takes 0.6 seconds alone.
  - ui-check looked at every page signed in, in light and dark mode, and at the sign-in screen, the search list, the menu and the top bar at 1280 pixels wide. Two things it found came from this change, and are fixed: the chosen theme in the menu had only a tick, without the chosen colors, and `search.md` said the search box is about 170 pixels at 1280 wide, when it's 185 to 265. Three were there before this change: two job titles cut off on Contacts, card names cut off on the board at 1280 wide, and "Chance of winning, %" in the deal form where everything else says "Probability".
  - The reviewer went through the branch against `main`. It found two Important problems, and both are fixed, each with tests that caught five different breaks of the fix:
    - An @ in the database password made the connection take part of the password for the host, which could then appear in an error message. The settings check now refuses an address with more than one @, and says to write it as `%40`.
    - Enter in the search could open a result for what was typed before, while the answer for the new text was on its way, and the last search's results came back after the box was emptied. The old results now stay on show but can't be chosen, and they're gone once the box is emptied.
    - After the fixes, `npm run check` passed: formatting, lint, types, gitleaks, 514 backend tests and 385 frontend tests, with unit test coverage of 96% and 99%, and all 108 end-to-end tests.
  - Its four nits are still open: `npm start` isn't in "Using the app" below, the local sign-in list keeps saying "New teammate" until a refresh, a Supabase outage with a token that's run out shows the sign-in screen, and one kind of failed key fetch isn't caught in `sign_in.py`. It didn't read most of the tests, and couldn't compare some files line by line with `main`, because the RTK hook rewrites `git diff` into a command the reviewer's hook refuses.
  - `docs/IMPROVE.md` has been followed. Four mistakes had happened at least twice, and each now has a correction, tried by bringing the mistake back:
    - The secret scan of the folder failed on what the browser tests leave in `test-results/`: a test server's token in a trace this time, Chrome's keys in dark mode. It now skips that folder, as you chose. A made-up token there passes, and the same token in `e2e/` or `tmp/` still fails.
    - The check at the end of a turn ran alongside end-to-end tests started by a script, because it only spots `npm run check` or `npm test` in a background command. AGENTS.md now says to put that command in the script's command line. Given one like that, the hook skipped its check in 0.1 seconds.
    - End-to-end tests acted before the page was ready: a key pressed before the focus moved and a Tab before the page loaded on this change, and a color read part-way through a fade in CI before it. AGENTS.md now says to wait for what the next step needs. The reviewer marked a new test with these mistakes Important.
    - Unit tests ran out of time twice when the computer was busy. The second time, ui-check's browser and the app were still open, and the check passed once the browser was closed. ui-check now closes its browser before its report, and AGENTS.md says to stop the app after it. ui-check reads its file only when a session starts, so a general agent following the new file was tried instead, and it closed the browser.
  - Unused code that the linters can't see has also happened twice, and still has no correction. knip would find unused exports, but adding it needs your OK.
  - A second review, in `docs/INDEPENDENT_REVIEW.md`, found one Important problem, and it's fixed. Every save and every move on the board loaded the app's settings again, which set up the sign-in again:
    - On the shared app, each save made another Supabase sign-in client, each renewing the sign-in by itself. Saves and moves now leave the settings alone, and the sign-in client is made only once.
    - On the local app, in a browser that won't keep anything, a save signed the person out. The review found this by reading. Undoing the fix showed it happening, in the new end-to-end test.
    - A unit test and two end-to-end tests cover it. Each failed when the fix was undone, in four different breaks: saves only, moves only, both with the sign-in client made each time, and the client alone.
    - After the fix, `npm run check` passed: formatting, lint, types, gitleaks, 514 backend tests and 386 frontend tests, with unit test coverage of 96% and 99%, and all 110 end-to-end tests. One comment was reworded after that, and `npm run check:quick` passed again.
    - Its five nits are open: the four above, and a search on Postgres that can fail if a record is deleted while it runs. That one was found by reading, because there's no Postgres here.
- **The subagents** are in place: reviewer and ui-check. The reviewer has reviewed one commit, where it had to be sent back to read documents it had skipped, and the whole `multi-user` branch. ui-check has done a full round of the pages in light and dark mode, on the `multi-user` branch. In a trial, each one's hook refused what it should.

The MVP was built in seven phases:

| Phase | State |
|---|---|
| 1. Something that runs | Done |
| 2. Data, rules and figures | Done. The sample data as of December 18, 2026 gives exactly the mockup's figures. |
| 3. Tables, forms and record pages | Done |
| 4. Activities and timelines | Done |
| 5. The pipeline | Done |
| 6. The dashboard | Done |
| 7. The whole app | Done on Windows, and every check passes on Ubuntu 26.04. It still needs a run on a Mac. |

## Using the app

It needs Node 24 and uv. The tests also need Chrome, and the checks need [gitleaks](https://github.com/gitleaks/gitleaks): `winget install -e --id Gitleaks.Gitleaks` on Windows or `brew install gitleaks` on a Mac. Run everything from the repo root.

| To | Run |
|---|---|
| Install | `npm install`, which also installs the Python side and the commit hook |
| Start | `npm run dev`, then open <http://localhost:5173>. Ctrl+C stops it. |
| Check everything | `npm run check`, which includes the tests. `npm run check:quick` leaves out the end-to-end tests. |
| Fix the formatting | `npm run format` |
| Test | `npm test`. It runs every test and fails if any fails, if a `test.only` was left in, or if the unit tests cover less than 80%. It has its own database and ports, so the app can stay open. |
| Go back to the sample data | `npm run seed` |
| Empty it | `npm run clear` |

- Your data is in `data/accountable.db`. The first start fills it with the sample data.
- `seed` and `clear` first save a copy in `data/backups/`, and print where it is. To go back to a copy, stop the app, then copy that file over `data/accountable.db`.
- If a port is taken, the app says so and stops. `ACCOUNTABLE_FRONTEND_PORT` (5173) and `ACCOUNTABLE_BACKEND_PORT` (8000) change them, and `ACCOUNTABLE_DB` uses another database file.

## What the drag and drop trial found

`@hello-pangea/dnd` is confirmed, so the fallback isn't needed. With 500 cards it handled the mouse and the keyboard, empty columns, the space below the last card and Escape to cancel. A click or Enter opens a card, and a drag doesn't.

The totals took 0.2 to 0.5 seconds to change after a drop. The cause was React's development version, which Vite normally serves. `npm run dev` now serves the production version, and the same drop takes 0.05 to 0.08 seconds. Changes to the code need a browser refresh because of this. To see React's warnings while working on the screens, set `ACCOUNTABLE_REACT=development`. The frontend's unit tests also fail on those warnings.

## What the MVP's final checks found

- **Speed**, with 500 organizations, contacts and deals and 3,000 activities: screens show their data in 0.3 to 0.6 seconds, a search or sort takes about 0.05, and the totals change about 0.07 after a drop. `e2e/speed.spec.ts` measures all of it and prints the times. The first page after starting the app is slower, up to 5 seconds, because the browser is fetching the app itself.
- **No internet**: with every way out blocked, the app starts and every screen works. Nothing asks for another address.
- **Stopping**: Ctrl+C stops both halves in about 2 seconds, and the next start has every change. In some Windows terminals npm then asks "Terminate batch job (Y/N)?". Either answer is fine.
- **React's development version** has no warnings in any end-to-end test.
- From a million dollars, cards on the board show a short figure such as $1.25M, because the whole one doesn't fit at 1280 pixels wide. Columns do the same from ten million. Pointing at it shows the whole figure, and it's in the Deals table.

## What the MVP's review found

The MVP was reviewed with `docs/REVIEW.md`, and everything it found is fixed. All but the last have their own tests:

- Another page on the same computer could download the whole database through Vite.
- The delete dialog got stuck, with no message, if it couldn't check the linked records. A form's lists failed silently too.
- The date at the top stayed on yesterday if the app was left open past midnight.
- A done follow-up given a new date stayed done. It's now still to do.
- Undoing one of two wins with the same contact made them a lead again. They now stay a customer until both are undone.
- Deleting a record that's already gone, from another tab, left it in the table.
- Half an emoji in a name gave an error from the server. The form now says what's wrong.
- A copy of the data cut off part-way could have been committed. Git now ignores all of `data/`.

## Compared with the mockup

The dashboard and the board were measured against mockup 2, text by text and shape by shape, and what differed was fixed. At 1440 pixels wide, everything is now within about a pixel. Three differences are on purpose:

- "Show all" in Follow-ups scrolls the list. The mockup makes the page longer and leaves gaps under the charts.
- Every card on the board is the same height, so the rows line up. In the mockup, a late card is a pixel taller.
- Figures shown on hover have a thin white edge, so they stand out where they cross a dark bar.

## What building dark mode showed

- **Light mode is unchanged.** 82 pictures of it, from before and after, are the same apart from the new button and the date, which moved left to make room. Two of them also differ by one pixel, by one shade, because Chrome smooths the text a little differently once the date has moved.
- **Colors stay in `frontend/src/index.css`.** ESLint now fails on a color written in a component, whether it's a code, a function or a name such as `gray`.
- **Switching changes everything at once.** At first, buttons and table text faded behind the rest, so the fades stop for that moment.
- **The lists you can search in a form** now have a name for screen readers. The new accessibility checks found that they didn't.
- **A message that has the keyboard focus** now has the same ring as everything else. The message library draws its own, which couldn't be seen in dark mode. The review found it, and the tests that use only the keyboard now run in both modes and cover the Undo message.
- **One color fewer than planned.** The plan lists `mist`, but nothing used it, so it's gone.
- **Still open:** axe, the accessibility checker, also advises that a form's plain list, such as Stage, should be inside one of the page's named areas. It was like this before dark mode, and the tests don't check it.

## Different from the multi-user plan

- **The menu button's name** starts with the initials it shows, "AR, menu for Alex Rivera", so someone using speech can say what they see. The accessibility checks asked for it, and `docs/specs/sign-in.md` says so now.
- **The search list and the menu** stay in the page just after their buttons, inside the top bar's area, rather than at the end of the page. The accessibility checks need everything inside one of the page's named areas.
- **The name screen** doesn't put the cursor in the box by itself, because the accessibility lint rule refuses it.
- **The time zone end-to-end test** skips for the two hours a day when the team and the browser are on the same day.
- **The backend's tests** check the team's day against UTC's in the same process. That the server's own time zone never counts is checked by reading the code, and by one test that runs the backend with a time zone of its own.

## Different from the MVP's plan

- The backend has two more files than planned: `errors.py` and `records.py`, for what the routes share.
- The tests use `httpx2`, because Starlette's test client no longer wants `httpx`.
