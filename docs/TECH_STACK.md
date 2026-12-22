This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data with SQLAlchemy Core: in a SQLite file for the local app, and in Postgres on Supabase, through psycopg, for the shared app. When either app starts, Alembic brings the tables up to date with the migrations in `backend/migrations/`, and a new database is filled with the sample data. Raw SQL is used only where SQLAlchemy has no other way:

- `PRAGMA foreign_keys=ON`, on each SQLite connection, so that SQLite protects the links between records
- On Postgres, the lock that makes writers take turns, and turning on row-level security for every table
- In the first migration, copying SQLite's id counters, so ids already used aren't used again

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

The shared app, the one the team uses, runs on Render's free plan, as `render.yaml` sets up. Supabase provides the sign-in and the database. The browser signs in with `@supabase/auth-js`, only the sign-in part of Supabase's library, and the backend checks each token with PyJWT. The local app, started with `npm run dev`, has its own SQLite file and made-up teammates, and never touches Supabase.

Dates are worked out in the team's time zone, set in `backend/settings.py`. The browser uses date-fns with `@date-fns/tz`, only in `frontend/src/lib/dates.ts`, and a lint rule stops it being used anywhere else. tzdata gives Python the list of time zones, which Windows doesn't have.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the local app: the backend and the frontend together, with the made-up data
- `npm start` runs the shared app on this computer, with the live data in Supabase. It checks the three Supabase settings in `.env`, builds the frontend, then starts it at <http://localhost:8000>
- `npm run build` builds the frontend into `frontend/dist`, which only the shared app uses
- `npm run check` runs every check and all the tests, and fails if any of them fails. `npm run check:quick` leaves out the end-to-end tests
- `npm run lint` and `npm run types` run just those checks
- `npm run format` fixes the formatting
- `npm test` runs all the tests and fails if any test fails, or if the unit tests cover less than 80% of the frontend or the backend
- `npm run seed` resets the database to the sample data
- `npm run clear` deletes all the data and leaves the app empty

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is. `.gitattributes` gives every file the same line endings on Mac, Linux and Windows.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data. They never touch Supabase: the backend's tests and the end-to-end tests set its three settings to values that can't work. The end-to-end tests run the local app, and also the built shared app against a pretend Supabase, `backend/tests/pretend_supabase.py`.

The other checks are:

1. Formatting: Prettier for the TypeScript, ruff for the Python, both with lines of up to 100 characters
2. Lint: ESLint with its recommended rules and those for TypeScript, React Hooks and accessibility, and ruff. Both allow a complexity of at most 15 for each function
3. Types: `tsc` for the TypeScript and ty for the Python
4. Secrets: gitleaks, over the whole git history and the files in the folder. In the folder it skips your own `.env`, the installed packages and what the browser tests leave in `test-results/`

Hooks run the checks without being asked:

1. On each commit, lefthook formats the staged files, then runs lint, types and gitleaks. `lefthook.yml` sets this up and `npm install` installs it. It leaves out the tests, so it takes about 10 seconds
2. When Claude Code finishes a turn, `.claude/hooks/check-on-stop.mjs` runs `npm run check:quick`. It sends a failure back once, then lets Claude stop. If a check is still running in the background, it waits for the turn after that one finishes, because two at once fail each other
3. Before Claude Code edits a file or runs a command, `.claude/hooks/block-env-edits.mjs` blocks changes to `.env`. It can't see inside a script that changes `.env` itself

On each push to any branch, GitHub runs `.github/workflows/ci.yml`. It looks for leaked secrets first, then runs `npm run check:quick` on Linux, with Node 26 and the latest uv. It needs no secrets. It leaves out the end-to-end tests, which took most of each run. They only run on your own computer, so run `npm run check` there before each merge.

Two entries in `package.json` are there until other packages catch up:

- `typescript` is version 6, which only ESLint uses, because `typescript-eslint` doesn't work with 7 yet. `@typescript/native` is version 7, and that's the one `tsc` runs.
- The `overrides` entry lets the accessibility rules run on ESLint 10. They work on it, but their package doesn't say so yet.
