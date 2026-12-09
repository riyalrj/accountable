This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

To run it you need Node.js 24 or later and uv installed. uv installs Python 3.12 itself.

The frontend gets its data from the backend's JSON API. The backend keeps the data in a local SQLite database file, using SQLAlchemy Core with no raw SQL, and fills it with the sample data when the database is new.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

For now it runs locally. Later, Supabase will provide sign-in and the database, and the app will be deployed to Render.

## Libraries

Frontend:

| Need | Library | Why |
|---|---|---|
| Routing | React Router | Standard, keeps table state in the URL |
| Server data | TanStack Query | Caching, keeps the previous page while loading, optimistic updates for the pipeline |
| Tables | TanStack Table, with sorting and paging done by the server | Headless, so it takes the brand styling |
| Drag and drop | dnd-kit (`@dnd-kit/core` and `@dnd-kit/sortable`) | Sorting across columns, keyboard dragging and screen reader announcements. The newer `@dnd-kit/react` is still before 1.0 |
| Long pipeline columns | TanStack Virtual (`@tanstack/react-virtual`) | Each column draws only the cards in view, so a board of about 1,000 cards keeps up with drags and key presses. Measures each card's real height |
| Charts | Recharts | Line and bar charts, and bar layouts for the funnel |
| Dialogs, menus, selects, tooltips | Radix UI | Accessible, handles focus |
| Search-as-you-type pickers | cmdk in a Radix popover | Picking from thousands of organizations or contacts |
| Forms | React Hook Form and Zod | Field errors and validation |
| Styling | Tailwind CSS 4 | Brand colors and fonts as theme variables |
| Messages | Sonner | Short toasts, announced to screen readers |
| Icons | Lucide | Consistent line icons |
| Dates | date-fns | Date maths in local time |
| Fonts | Fontsource: `@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono` | The brand fonts are bundled with the app, so nothing loads from Google Fonts |

Backend: FastAPI, Pydantic, SQLAlchemy Core and uvicorn.

Repo root: concurrently, to run the backend and frontend together on any OS.

Checks (`npm run check`): Prettier and ESLint with typescript-eslint, eslint-plugin-react-hooks and eslint-plugin-jsx-a11y for TypeScript and JavaScript; ruff (format and lint) and ty for Python; gitleaks for secrets, installed separately like uv. ESLint stays on version 9 until eslint-plugin-jsx-a11y supports 10, and the root has its own TypeScript 6 for typescript-eslint, which doesn't support TypeScript 7 yet; `frontend/` type-checks with TypeScript 7.

Git hooks: lefthook, an npm dev dependency that installs the pre-commit hook when `npm install` runs. Its jobs are in `lefthook.yml`. Claude Code's hooks are Node scripts in `.claude/hooks/`, set up in `.claude/settings.json`.

CI: GitHub Actions on `ubuntu-latest`, in `.github/workflows/ci.yml`. It installs gitleaks 8.30.1 from its release (checked against the release's SHA-256), Node 24 with `actions/setup-node` and the latest uv with `astral-sh/setup-uv`, which has no major version tags, so the workflow names its full version. The end-to-end tests use the Google Chrome already on the runner. In CI only, Playwright also writes an HTML report to `playwright-report/`.

## Database

- The database file is `data/accountable.db`, which git ignores.
- SQLite foreign keys are switched on for every connection (`PRAGMA foreign_keys = ON`). The delete rules depend on them.
- The code stays portable for the later move to Supabase's Postgres: case-insensitive search uses SQLAlchemy's `ilike`, and monthly figures are grouped in Python, not with SQLite date functions.

## Commands

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together. On the first run it installs the npm packages and the Python environment (`npm install`, `uv sync`) if they're missing, using a small Node script with no dependencies of its own. That first run needs an internet connection; later runs don't.
- `npm test` runs all the tests and fails if any test fails
- `npm run check` runs the formatters, linters, type checkers, gitleaks and `npm test`, and fails if any of them fails. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting.
- `npm run seed` resets the database to the sample data

Settings by environment variable, with their defaults:

- `ACCOUNTABLE_DB`: `data/accountable.db`
- `ACCOUNTABLE_API_PORT`: `8000` (FastAPI)
- `ACCOUNTABLE_WEB_PORT`: `5173` (Vite, which passes `/api` on to FastAPI)

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

## Testing

Testing will cover:

1. Unit tests for the frontend, using Vitest, with Testing Library and jsdom for the pages, and V8 coverage
2. Unit tests for the backend, using pytest, with coverage through pytest-cov
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data. They set `ACCOUNTABLE_DB` and the two ports to their own values.
