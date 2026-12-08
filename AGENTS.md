# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack

- `docs/STATUS.md`: what's done so far

## Tests

- `npm test` runs every test: the API tests (pytest), a type check and the frontend unit tests (Vitest), then the end-to-end tests (Playwright). It runs all three parts even after one fails, and exits non-zero if any test fails. A `test.only` left in a file also fails it.
- Run `npm test` before you call a piece of work done, and fix failures until it passes.
- `npm run test:api`, `npm run test:web` and `npm run test:e2e` run one part. The end-to-end tests start their own servers on their own ports and databases, so they never touch a running copy of the app or its data.

Update `docs/STATUS.md` when you finish a piece of work
