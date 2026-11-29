# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` before you call a piece of work finished, and don't call it finished until it passes. It runs every test, in this order, stops at the first suite that fails and exits with an error:

1. `npm run test:backend`: the pytest unit tests in `backend/tests/`
2. `npm run test:frontend`: the TypeScript type check, then the Vitest unit tests in `frontend/src/`
3. `npm run test:e2e`: the Playwright tests in `e2e/`, in Google Chrome

A full run takes about 10 minutes, most of it Playwright. While you work, run one suite with its own script, or one spec with `npm run test:e2e -- e2e/deals.spec.ts`, then run `npm test` at the end. The tests use their own database and ports, so they never touch your data and can run while `npm run dev` is running. A `test.only` left in a Vitest or Playwright test fails the run.
