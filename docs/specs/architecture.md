# Architecture

How the app is built, and what its areas share. Each area's own tables and requests are in its file.

## How it fits together

```
Browser  ->  React app (Vite, port 5173)  ->  /api  ->  FastAPI (port 8000)  ->  data/accountable.db
```

- `npm run dev` starts both halves, and the app is at http://localhost:5173. Vite passes `/api` requests on to FastAPI, so the browser only deals with one address. If either half stops, so does the other. If a port is taken, the app says so and stops.
- `npm run dev` is how the app is used, so there's no separate build for production. It runs React's production version, because the development one is too slow for a board of 500 cards. Changes to the code need a browser refresh.
- The backend owns the rules D1 to D3, the dashboard's figures and the checks on what's saved. The frontend shows the results, so a rule behaves the same on every screen. Every change of stage goes through `backend/deal_rules.py`.
- The exception is the board's totals. The browser adds those up from the cards it already has, so they change the moment a card is dropped, while the save happens behind it.

Four environment variables change how it runs. The tests use them to stay away from your data.

| Setting | Normally | What it changes |
|---|---|---|
| `ACCOUNTABLE_DB` | `data/accountable.db` | The database file |
| `ACCOUNTABLE_FRONTEND_PORT` | 5173 | The port you open |
| `ACCOUNTABLE_BACKEND_PORT` | 8000 | FastAPI's port |
| `ACCOUNTABLE_REACT` | Not set | `development` runs React's development version, for its warnings |

## Privacy

There's no sign-in, so nobody else should be able to reach the app.

- Both halves listen only on the computer they run on.
- The backend answers only when it's asked for as `localhost` or `127.0.0.1`, and refuses a request sent by another website, with a 403.
- A website open in the same browser can't read anything from the app, even one running on the same computer. Vite hands out only the files in `frontend/` and `node_modules/`, so the database and the rest of the repo stay out of reach.
- Git ignores the whole `data/` folder.

## Data

All in one SQLite file, `data/accountable.db`.

| Tables | Their fields are in |
|---|---|
| `organizations`, `contacts` | [records.md](records.md#data) |
| `deals` | [deals.md](deals.md#data) |
| `activities`, `stage_changes` | [activities.md](activities.md#data) |

These hold for all of them:

- **Ids** are never used twice, even after a record is deleted, so an old bookmark can't open a different record.
- **Text** has no spaces around it. Notes and descriptions can be up to 5,000 characters, and everything else up to 200.
- **Dates and times:** close and follow-up dates are plain dates, such as `2026-12-18`, and are never turned into a time. Other times are stored in UTC and shown in the computer's own time. Years run from 1900 to 2100. "Today" is the computer's local date. The backend reads the clock only in `backend/clock.py`, so tests can set it.

## API

JSON under `/api`.

| Requests | Described in |
|---|---|
| `/organizations`, `/contacts`, `/deals` | [records.md](records.md#api) |
| `/stages` | [deals.md](deals.md#api) |
| `/activities` and the timelines | [activities.md](activities.md#api) |
| `/deals/{id}/move`, `/stage-changes/{id}/undo` | [pipeline.md](pipeline.md#api) |
| `/dashboard` | [dashboard.md](dashboard.md#api) |

These hold for all of them:

- Each change and its side effects (timeline entry, close date, contact status, positions) are saved together, or not at all. The backend makes one change at a time.
- Every error has the same shape: a message a person can read, and a message for each wrong field.

| Error | When |
|---|---|
| 403 | Another website sent the request |
| 404 | The record is gone, or the address doesn't exist |
| 409 | An undo no longer applies |
| 422 | A value is wrong, or links to a record that's gone. Each message is shown beside its field. |
| 500, 503 | Something unexpected went wrong, or the database couldn't be read or written |

## Libraries

| For | Library | Notes |
|---|---|---|
| Pages and addresses | React Router | |
| Loading and saving data | TanStack Query | |
| Tables | TanStack Table | |
| Charts | Recharts | The line and bar charts. The pipeline blocks are plain HTML, and the funnel is HTML with our own SVG between its steps. |
| Pipeline board | `@hello-pangea/dnd` | Its landing animation is cut to almost nothing, because it reports a drop only once that ends. |
| Styling and controls | Tailwind CSS with shadcn/ui | The shadcn/ui pieces use Radix and cmdk, and are restyled to the brand in `frontend/src/components/ui/`. Tailwind's own colors are switched off. |
| Forms | React Hook Form | |
| Messages | Sonner | |
| Icons | Lucide | |
| Dates | date-fns | |
| Fonts | Fontsource | The brand's three fonts, installed with the app so they work offline. |
| Starting both halves | concurrently | |
