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

## Checks and tests

- `npm run check` runs every check and fails if any of them fails: Prettier and ESLint (TypeScript, React Hooks and accessibility rules), ruff format and ruff check, a complexity limit of 15 per function (ESLint and ruff), tsc and ty, gitleaks across the repo and its history, then `npm test` with unit test coverage of at least 80% for the API and the frontend. It runs them all even after one fails, then lists what failed.
- Run `npm run check` before you call a piece of work done, and fix failures until it passes. Fix the code, not the rule: if a rule doesn't suit the project, ask first.
- `npm run check:quick` runs the same checks without the end-to-end tests, for while you work. `npm run format` fixes the formatting (Prettier, ruff's import order and ruff format).
- gitleaks must be installed (`winget install -e --id Gitleaks.Gitleaks` on Windows, `brew install gitleaks` on a Mac). It allows a key only in the git-ignored `.env` (and in the installed packages in `.venv/`), and the check fails if `.env` is ever tracked or committed.
- `npm test` runs every test: the API tests (pytest), a type check and the frontend unit tests (Vitest), then the end-to-end tests (Playwright). It runs all three parts even after one fails, and exits non-zero if any test fails. A `test.only` left in a file also fails it.
- `npm run test:api`, `npm run test:web` and `npm run test:e2e` run one part. The end-to-end tests start their own servers on their own ports and databases, so they never touch a running copy of the app or its data.

Update `docs/STATUS.md` when you finish a piece of work
