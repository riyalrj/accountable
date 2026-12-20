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

At Deploy, follow `docs/IMPROVE.md` after the review fixes and before the merge

## Checks

Run `npm run check` from the root before you call a piece of work finished. It checks the formatting, lint, complexity, types and leaked secrets, then runs `npm test`, and fails if any of them fails. It takes 10 to 15 minutes.

Fix the cause of a failure. Don't skip or weaken a test, a rule or the coverage limit. If a rule doesn't suit this project, ask first.

- `npm run check:quick`: the same checks without the end-to-end tests
- `npm run lint` or `npm run types`: one kind of check, while you work
- `npm run format`: fixes the formatting
- `npm test`: every unit and end-to-end test (backend, frontend, then the whole app in Chrome), with unit test coverage of at least 80%. It starts the app itself, with its own database and ports
- `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`: one suite, while you work

## Hooks

- **Each commit** formats the staged files, then runs lint, types and gitleaks. Don't skip it with `--no-verify`
- **When you finish a turn**, `npm run check:quick` runs. A failure comes back to you once, so run it yourself after the fix
- **Changes to `.env`** are blocked, because it holds the user's own keys. Tell them what to change instead
