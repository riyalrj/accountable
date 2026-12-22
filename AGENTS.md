# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It's a short summary of the whole product as it stands today, with an index of the area files
- `docs/specs/`: the detail, with one file for each area of the product. Read only the ones the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them whenever you write or change code
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: a folder for each change, named after its branch, with its `intent.md` and `plan.md`

Only read the folder for the change you're working on, which is the one named after the current branch. The others are the history of earlier changes.

When a change affects what `docs/spec.md` or an area file says, update that file in the same change

Update `docs/STATUS.md` when you finish a piece of work, and only say what you've checked

At Deploy, follow `docs/IMPROVE.md` after the review fixes and before the merge

## Checks

Run `npm run check` from the root before you call a piece of work finished. It checks the formatting, lint, complexity, types and leaked secrets, then runs `npm test`, and fails if any of them fails. It takes 10 to 15 minutes. CI runs only `npm run check:quick`, so this is the only run of the end-to-end tests.

Fix the cause of a failure. Don't skip or weaken a test, a rule or the coverage limit. If a rule doesn't suit this project, ask first.

Before you trust a new test or lint rule, break what it checks in a few different ways and see it fail each time. If it's about how something looks, it has to cover light and dark mode.

- `npm run check:quick`: the same checks without the end-to-end tests
- `npm run lint` or `npm run types`: one kind of check, while you work
- `npm run format`: fixes the formatting
- `npm test`: every unit and end-to-end test (backend, frontend, then the whole app in Chrome), with unit test coverage of at least 80%. It starts the app itself, with its own database and ports
- `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`: one suite, while you work
- `npm run test:e2e -- theme`: one file of end-to-end tests, here `theme.spec.ts`

`npm start` runs the shared app with the live data in Supabase, from the settings in `.env`, and its first start makes the tables there. Use `npm run dev` to try things out.

Each unit test should take under a second. A test that waits for something to happen uses a pretend clock.

An end-to-end test waits for what its next step needs before it acts or reads: the page's heading after it opens, the focus after a key that moves it, the end of a fade before a color. Playwright only waits for the element it's about to use, so a test that skips this passes on a quiet computer and fails on a busy one.

To look at the running app or measure something, write a temporary test in `e2e/`, run only that file, then delete it. It starts and stops the app itself, with fresh sample data in its own database. Find records by name, because their ids change each time.

## Subagents

They're in `.claude/agents/` and run on Sonnet. Neither one can change code: they have no editing tools, and a hook limits what each can run or save.

- **reviewer** reviews a branch or a commit with `docs/REVIEW.md`. It can't run the app or the checks, so it lists what it couldn't try
- **ui-check** looks at the running app in the browser and compares it with the brand skill and `docs/spec.md`. Start the app first, and name the pages unless you want them all. Its screenshots are in `.playwright-mcp/`. When it's done, stop the app. ui-check closes its browser, because with both left open, the unit tests in the check at the end of your turn can run out of time

## Hooks

- **Each commit** formats the staged files, then runs lint, types and gitleaks. Don't skip it with `--no-verify`
- **When you finish a turn**, `npm run check:quick` runs, unless a check is still running in the background. A failure comes back to you once, so run it yourself after the fix. It can only tell that a check is running from `npm run check` or `npm test` in a background command. A script of yours that runs tests in the background, such as one that tries each break, takes the npm command in its own command line, as in `uv run python break.py npm run test:e2e -- theme`
- **Changes to `.env`** are blocked, because it holds the user's own keys. Tell them what to change instead
