# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them whenever you write or change code
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: a folder for each change, named after its branch, with its `intent.md` and `plan.md`

Only read the folder for the change you're working on, which is the one named after the current branch. The others are the history of earlier changes.

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` from the root before you call a piece of work finished. It runs every unit and end-to-end test (backend, frontend, then the whole app in Chrome), takes about 6 minutes and fails if any test fails. It starts the app itself, with its own database and ports. Fix the cause of a failure; don't skip or weaken the test.

To run one suite while you work: `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.
