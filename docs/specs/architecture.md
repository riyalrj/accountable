# Architecture

How the app is built, and what its areas share. Each area's own tables and requests are in its file. The local app and the shared app are compared in [deployment.md](deployment.md), with the Supabase settings, the migrations and Render.

## How it fits together

```
The local app, with npm run dev
  Browser  ->  Vite (port 5173), for the React app  ->  /api  ->  FastAPI (port 8000)  ->  data/accountable.db

The shared app, on Render or with npm start
  Browser  ->  FastAPI, for the built React app and /api  ->  Postgres on Supabase
  Browser  ->  Supabase Auth, to sign in and to renew the sign-in
```

- `npm run dev` starts both halves, and the app is at http://localhost:5173. Vite passes requests for `/api` and `/app-settings` on to FastAPI, so the browser only deals with one address. If either half stops, so does the other. If a port is taken, the app says so and stops.
- `npm run dev` runs React's production version too, because the development one is too slow for a board of 500 cards. Changes to the code need a browser refresh.
- The backend owns the rules D1 to D3, the dashboard's figures and the checks on what's saved. The frontend shows the results, so a rule behaves the same on every screen. Every change of stage goes through `backend/deal_rules.py`.
- The exception is the board's totals. The browser adds those up from the cards it already has, so they change the moment a card is dropped, while the save happens behind it.

Five environment variables change how it runs on this computer. The tests use them to stay away from your data.

| Setting | Normally | What it changes |
|---|---|---|
| `ACCOUNTABLE_DB` | `data/accountable.db` | The local app's database file. `npm start` ignores it. |
| `ACCOUNTABLE_FRONTEND_PORT` | 5173 | The port you open for the local app |
| `ACCOUNTABLE_BACKEND_PORT` | 8000 | FastAPI's port, which is the one you open with `npm start` |
| `ACCOUNTABLE_REACT` | Not set | `development` runs React's development version, for its warnings |
| `ACCOUNTABLE_TIME_ZONE` | `Asia/Kolkata`, from `backend/settings.py` | The time zone that decides what day it is |

## Privacy

The shared app is on the web, so the sign-in is what protects it:

- Every request under `/api` needs a token that the backend has checked. [sign-in.md](sign-in.md#how-signing-in-works) says how. Without one, the backend gives out only the app's own page and files and `/app-settings`.
- It doesn't publish a description of its API, which FastAPI does unless it's told not to.
- It answers only at its own address, and refuses a request sent by another website, with a 403.
- Passwords, tokens and emails aren't logged.
- Supabase holds the team's records, and nobody can read them from Supabase with the publishable key. [deployment.md](deployment.md#keeping-the-tables-up-to-date) says how.

The local app's sign-in has no password, so nobody else should be able to reach it:

- Both halves listen only on the computer they run on. So does `npm start`.
- The backend answers only when it's asked for as `localhost` or `127.0.0.1`, and refuses a request sent by another website, with a 403.
- A website open in the same browser can't read anything from the app, even one running on the same computer. Vite hands out only the files in `frontend/` and `node_modules/`, so the database, `.env` and the rest of the repo stay out of reach.

Git ignores `.env` and the whole `data/` folder.

## Data

The local app keeps it all in one SQLite file, `data/accountable.db`. The shared app keeps it in Postgres on Supabase. Both have the same tables, reached through SQLAlchemy Core.

| Tables | Their fields are in |
|---|---|
| `organizations`, `contacts` | [records.md](records.md#data) |
| `deals` | [deals.md](deals.md#data) |
| `activities`, `stage_changes` | [activities.md](activities.md#data) |
| `people` | [sign-in.md](sign-in.md#data) |

These hold for all of them:

- **The two databases give the same answers.** Where they'd differ, such as in ignoring capitals or putting names in order, the backend or the browser does the work.
- **Ids** are never used twice, even after a record is deleted, so an old bookmark can't open a different record.
- **Text** has no spaces around it. Notes and descriptions can be up to 5,000 characters, and everything else up to 200.
- **Dates and times:** close and follow-up dates are plain dates, such as `2026-12-18`, and are never turned into a time. Other times are stored in UTC and shown in the team's time zone. Years run from 1900 to 2100.
- **Today** is the date in the team's time zone, so it changes at midnight there for everyone, whatever the server's time zone or the browser's. It decides what's late or overdue, the close date of a win or loss, the month a win falls in and the date in the top bar. The backend works it out only in `backend/clock.py` and the browser only in `frontend/src/lib/dates.ts`, so tests can set the time and the zone.

## API

JSON under `/api`.

| Requests | Described in |
|---|---|
| `/organizations`, `/contacts`, `/deals` | [records.md](records.md#api) |
| `/stages` | [deals.md](deals.md#api) |
| `/activities` and the timelines | [activities.md](activities.md#api) |
| `/deals/{id}/move`, `/stage-changes/{id}/undo` | [pipeline.md](pipeline.md#api) |
| `/dashboard` | [dashboard.md](dashboard.md#api) |
| `/search` | [search.md](search.md#api) |
| `/me`, and `/app-settings` outside `/api` | [sign-in.md](sign-in.md#api) |

These hold for all of them:

- Each request needs someone signed in who has given their name. The only exception is `/me`, which is how they give it.
- Each change and its side effects (timeline entry, close date, contact status, positions, who made it) are saved together, or not at all. The backend makes one change at a time, whoever asks for it, even while two copies of it are running.
- Every error has the same shape: a message a person can read, and a message for each wrong field.

| Error | When |
|---|---|
| 401 | Nobody's signed in, or the sign-in has run out or can't be trusted |
| 403 | Another website sent the request, or the person hasn't given their name yet |
| 404 | The record is gone, or the address doesn't exist |
| 409 | An undo no longer applies |
| 422 | A value is wrong, or links to a record that's gone. Each message is shown beside its field. |
| 500, 503 | Something unexpected went wrong, the database couldn't be read or written, or Supabase couldn't be reached to check a sign-in |

## Libraries

| For | Library | Notes |
|---|---|---|
| Pages and addresses | React Router | |
| Loading and saving data | TanStack Query | |
| Tables | TanStack Table | |
| Charts | Recharts | The line and bar charts. The pipeline blocks are plain HTML, and the funnel is HTML with our own SVG between its steps. |
| Pipeline board | `@hello-pangea/dnd` | Its landing animation is cut to almost nothing, because it reports a drop only once that ends. |
| Styling and controls | Tailwind CSS with shadcn/ui | The shadcn/ui pieces, the menu under your initials and the search results among them, use Radix and cmdk, and are restyled to the brand in `frontend/src/components/ui/`. Tailwind's own colors are switched off. |
| Forms | React Hook Form | |
| Messages | Sonner | |
| Icons | Lucide | |
| Dates | date-fns, with `@date-fns/tz` | The second one works in the team's time zone. |
| Signing in, in the browser | `@supabase/auth-js` | The sign-in part of Supabase's own library. It renews the token too. |
| Checking tokens, in the backend | PyJWT, with cryptography | |
| Reaching Postgres | psycopg | |
| Migrations | Alembic | SQLAlchemy's own migration tool |
| Time zones, in the backend | tzdata | Windows doesn't come with the list that Python needs. |
| Fonts | Fontsource | The brand's three fonts, installed with the app so they work offline. |
| Starting both halves | concurrently | |
