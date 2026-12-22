# Running and deploying

The two ways to run Accountable, their settings, how the tables are kept up to date, and how it gets onto the web.

| | The local app | The shared app |
|---|---|---|
| What it's for | Trying things out, building, the tests and ui-check | The team's real work |
| Started with | `npm run dev` | Render, or `npm start` on this computer |
| Data | A SQLite file, `data/accountable.db` | Postgres on Supabase |
| Signing in | As a made-up teammate, with no password | With an email and a password, through Supabase Auth |
| Address | <http://localhost:5173> | Its `onrender.com` address, or <http://localhost:8000> with `npm start` |
| Internet | Not needed | Needed |

## Requirements

- **R1** The command decides which app runs, and the settings never do. `npm run dev`, `npm run seed`, `npm run clear` and every test use SQLite files on this computer and never contact Supabase, even with the Supabase settings filled in. They don't read `.env`, and ignore those settings if they're set in the terminal.
- **R2** `npm start` builds the app and runs it on this computer the way Render does, against Supabase. If one of the three Supabase settings is missing or can't be right, it says which one and stops. It never falls back to the local data or the made-up teammates.
- **R3** When either app starts, it first brings the tables up to date and keeps what's in them. Only then does it answer. If that fails, nothing in the database is changed, the app says why, and it doesn't start.
- **R4** Render deploys `main` each time CI passes on it. If a new version doesn't start, the one that was running carries on.
- **R5** On Render's free plan the app goes to sleep after 15 minutes without visits, and waking it takes about a minute. When a screen or a save has waited 5 seconds on the shared app, it says "Accountable may be waking up. This can take about a minute."

## Settings

| Setting | What it is | Where it's kept |
|---|---|---|
| `DATABASE_URL` | The database's address and password, from Supabase's session pooler | `.env` for `npm start`, and entered in Render |
| `SUPABASE_URL` | The Supabase project's address | The same |
| `SUPABASE_PUBLISHABLE_KEY` | The key the browser signs in with | The same |
| `ACCOUNTABLE_TIME_ZONE` | The team's time zone, `Asia/Kolkata` | `backend/settings.py`, so every way of running the app agrees. The tests set it to other time zones. |

- `DATABASE_URL` never leaves the backend, and isn't printed or logged.
- An @ in the database password has to be written as `%40`. The check in R2 refuses an address with more than one @, because the connection would take part of the password for the host, and could show it in an error.
- What the team's time zone decides is in [architecture.md](architecture.md#data). The settings that change files and ports on this computer are in [architecture.md](architecture.md#how-it-fits-together).

## Keeping the tables up to date

- The tables are made and changed only by migrations, which are in git and run in order. Alembic keeps track of which have run. The same ones run on SQLite and on Postgres.
- A local database from before there were migrations is recognized and brought up to date. C5 in [data-commands.md](data-commands.md) says what happens to its records.
- **Row-level security is on for every table,** Alembic's own included, with no rule that lets anyone in. Supabase can serve tables straight to anyone who has the publishable key, and this stops it. The backend connects as the tables' owner, so it still reaches them. A migration that adds a table turns it on there too.
- Two copies of the backend can run at once, such as while Render swaps versions. The database makes them take turns, for migrations and for every save.
- `npm start` uses the same database as the live app, so it changes the team's real tables and records. Trying a branch with new migrations needs a second Supabase project.
- The tests run on SQLite, so nothing in `npm run check` or CI tries Postgres. Run `npm start` and go through the main screens before merging a change to the tables or the queries.

## On Render

- `render.yaml` describes one web service on the free plan: its region, the Python and Node versions, the commands that build and start it, and the names of the three Supabase settings. Their values are entered in Render and never written in the file.
- Render builds the app once for each deploy, then only starts it when it wakes. `npm start` does both.
- The region should be the one nearest the Supabase project, because every request goes between the two. It can't be changed once the service exists.
- FastAPI serves the built frontend as well as the API. Apart from those and `/app-settings`, any address gives the app's page, so refresh and bookmarks work (G2). An unknown address under `/api` is a 404.

## In Supabase's dashboard

- People are added under Authentication, with an email and a password.
- **Sign-ups are turned off** there. The publishable key is public, so with sign-ups on, anyone could make themselves an account and see everything. `uv run course/check_supabase.py` checks this, and the three settings.
