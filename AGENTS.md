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

## Tests

Run `npm test` before you call a piece of work finished, and don't call it finished until it passes. It runs every test, in this order, stops at the first suite that fails and exits with an error:

1. `npm run test:backend`: the pytest unit tests in `backend/tests/`
2. `npm run test:frontend`: the TypeScript type check, then the Vitest unit tests in `frontend/src/`
3. `npm run test:e2e`: the Playwright tests in `e2e/`, in Google Chrome

A full run takes about 10 minutes, most of it Playwright. While you work, run one suite with its own script, or one spec with `npm run test:e2e -- e2e/deals.spec.ts`, then run `npm test` at the end. The tests use their own database and ports, so they never touch your data and can run while `npm run dev` is running. A `test.only` left in a Vitest or Playwright test fails the run.
