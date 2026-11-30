# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today.

- `docs/spec.md`: what the product does and how it's built
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: how code is written in this repo. Follow it whenever you write code or tests.
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: one folder for each change, named after its branch, with the change's `intent.md` (what it's for) and `plan.md` (how it gets built)

Only read the current change's folder, the one named after the branch you're on (`git branch --show-current`). Don't read the other change folders: what those changes did is already in `docs/spec.md`.

A change that alters what the product does updates `docs/spec.md` so that it describes the product as it will be once the change is merged.

Update `docs/STATUS.md` when you finish a piece of work

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Checks and tests

Run `npm run check` before you call a piece of work finished, and don't call it finished until it passes. It runs these in order, stops at the first that fails and exits with an error:

1. `npm run check:format`: Prettier and ruff format. `npm run format` fixes what it finds.
2. `npm run check:lint`: ESLint and ruff check, including a cyclomatic complexity of at most 15 per function
3. `npm run check:types`: tsc for the frontend and ty for the backend
4. `npm run check:secrets`: gitleaks over every commit on every branch and over the files on disk. It lets the git-ignored `.env` through.
5. `npm test`, which runs every test, in this order:
   1. `npm run test:backend`: the pytest unit tests in `backend/tests/`, which must cover at least 80% of the backend
   2. `npm run test:frontend`: the TypeScript type check, then the Vitest unit tests in `frontend/src/`, which must cover at least 80% of the frontend
   3. `npm run test:e2e`: the Playwright tests in `e2e/`, in Google Chrome

`npm run check:quick` runs the same without the end-to-end tests. A full `npm run check` takes about 10 minutes, most of it Playwright. While you work, run one step or suite with its own script, or one spec with `npm run test:e2e -- e2e/deals.spec.ts`, then run `npm run check` at the end. The tests use their own database and ports, so they never touch your data and can run while `npm run dev` is running. A `test.only` left in a Vitest or Playwright test fails the run.

Don't loosen a rule, a coverage minimum or the gitleaks allowlist to get a check to pass. Fix what it found, or ask first.

On every push, GitHub runs gitleaks and then `npm run check` (`.github/workflows/ci.yml`). When the end-to-end tests fail there, the run has a `playwright-report` artifact with the failed tests' traces and screenshots.

## Hooks

- `git commit` runs a pre-commit hook (lefthook, `lefthook.yml`) that formats the staged files, then runs lint, types and gitleaks on what's being committed. `npm install` sets it up. Don't skip it with `--no-verify`.
- Claude Code's hooks are in `.claude/settings.json`. When Claude finishes a turn, `npm run check:quick` runs, and if it fails, Claude gets the output to fix. That happens once, so after fixing, run `npm run check:quick` yourself to see it pass. Any change to `.env` is blocked, including any shell command that names it. Ask the user to make that change.
