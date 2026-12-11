# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today: the problem it solves, the requirements and the design.

- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it in every change.
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: how a change is reviewed before it merges

## Changes

- Each change has its own branch and a folder named after the branch, `docs/changes/<branch name>/`. The folder holds the change's `intent.md` (what it's for and how we'll know it worked) and `plan.md` (how it gets built and proved).
- Only read the current change's folder: the one named after the branch you're on (`git branch --show-current`). The other folders are history, and `docs/spec.md` already describes what they built.
- A change that alters the product updates `docs/spec.md` on its branch, so the spec describes the product as it will be once the change merges.
- Before you call a change built, go through the Proof section of its `plan.md` one item at a time, and check that each test does all the item says: every mode, window size and case it names. If a test does less, say so in `docs/STATUS.md` and in your report.
- Commits are the person's. Don't commit, push or merge unless they ask.
- At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Checks and tests

- `npm run check` runs every check and fails if any of them fails: Prettier and ESLint (TypeScript, React Hooks and accessibility rules), ruff format and ruff check, a complexity limit of 15 per function (ESLint and ruff), tsc and ty, gitleaks across the repo and its history, then `npm test` with unit test coverage of at least 80% for the API and the frontend. It runs them all even after one fails, then lists what failed.
- Run `npm run check` before you call a piece of work done, and fix failures until it passes. Fix the code, not the rule: if a rule doesn't suit the project, ask first.
- `npm run check:quick` runs the same checks without the end-to-end tests, for while you work. `npm run format` fixes the formatting (Prettier, ruff's import order and ruff format).
- gitleaks must be installed (`winget install -e --id Gitleaks.Gitleaks` on Windows, `brew install gitleaks` on a Mac). It allows a key only in the git-ignored `.env` (and in the installed packages in `.venv/`), and the check fails if `.env` is ever tracked or committed.
- `npm test` runs every test: the API tests (pytest), a type check and the frontend unit tests (Vitest), then the end-to-end tests (Playwright). It runs all three parts even after one fails, and exits non-zero if any test fails. A `test.only` left in a file also fails it.
- CI (`.github/workflows/ci.yml`) runs on every push to any branch, as one GitHub Actions job named `check`. It runs the secrets check first (`node scripts/secrets.mjs`), so a leaked key fails the run before anything is installed, then `npm run check` with the Google Chrome on GitHub's runner. When the run fails, the Playwright HTML report is uploaded with it. It uses no secrets.
- `npm run test:api`, `npm run test:web` and `npm run test:e2e` run one part. The end-to-end tests start their own servers on their own ports and databases, so they never touch a running copy of the app or its data.
- For a change to the layout, also try each page it touches in a window about 400 px tall, as browser zoom makes: everything must still be reachable by scrolling. Tests at the usual window sizes have missed layout bugs twice (sideways scrolling in the MVP, the rail in dark mode).

## Hooks

- Git's pre-commit hook (lefthook, set up in `lefthook.yml` and installed by `npm install`) formats the staged files and stages the result, then runs ESLint, ruff check, tsc, ty and gitleaks on what's staged. It skips the tests to stay quick. If it fails, the commit stops: fix what it found rather than skipping it with `--no-verify`.
- Claude Code's hooks are in `.claude/settings.json`, with their scripts in `.claude/hooks/`:
  - When you finish a turn, `npm run check:quick` runs, and if it fails you get the failure back to fix. It only blocks once, so run `npm run check:quick` yourself to confirm the fix. While a check or test run is still going in the background, it waits for the turn after that run ends.
  - You can't change `.env`. File edits to it are blocked, and so is any shell command that names it. If `.env` needs a change, ask the user to make it.

Update `docs/STATUS.md` when you finish a piece of work. Write what was done and checked, with the date. Leave out whether the work is committed, pushed or merged, and words like "before the review": they go out of date without anyone touching the file.