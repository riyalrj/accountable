# Data commands and sample data

The sample data, the commands that load it or clear everything, and the copies they save first. The commands are only for the local app. How it differs from the shared app is in [deployment.md](deployment.md).

## Requirements

### Data commands

- **C1** The first start creates the tables with the sample data, on the local app and on the shared app. Later starts leave the data alone, including when it has been cleared.
- **C2** `npm run seed` replaces everything with the sample data. `npm run clear` deletes every record and leaves the app empty. Both only ever change the SQLite file on this computer, never the shared app's data. Clearing keeps the made-up teammates, so you can still sign in. Loading the sample data puts them back as they were, so the one without a name is asked for it again.
- **C3** Both first save a copy of the database, named with the date and time, and print where it is. If the copy fails, they stop without changing anything. They don't ask for confirmation.
- **C4** Both work whether or not the app is running. Refresh the browser afterwards.
- **C5** When the local app starts and has to change the tables of a database that already has data, it first saves a copy in the same way and prints where it is. Records from before there was sign-in don't say who added them, so they're credited to Alex Rivera, the first of the made-up teammates.

### Sample data

- **S1** 20 organizations in 13 industries, 45 contacts, 62 deals and 148 activities, and 3 made-up teammates.
- **S2** Every contact status and deal stage appears. There's at least one win in each of the last 12 months, 7 lost deals, deals due to close in the coming months, 4 late deals, and follow-ups both overdue and due soon.
- **S3** The records are the same every time, with dates counted back or forward from the day they're loaded. Past stage changes are included, so timelines and the funnel look right.
- **S4** Names are made up, and web addresses, emails and phone numbers use ranges reserved for examples, so none reaches a real person.
- **S5** The teammates are Alex Rivera, Jordan Lee and Sam Whitfield. Between them they added the records and made the stage changes, and some records were last changed by a different one from the one who added them. Nobody can sign in as them on the shared app.

## Data commands and copies

- Copies go to `data/backups/`, for example `accountable-2026-12-18-143012.db`. They're made with SQLite's own backup function, which is safe while the app is running. With no database yet there's nothing to copy, and the command says so.
- Seed and clear replace the rows in one transaction and keep the file, because Windows won't replace a file that's in use. If anything fails, the old data stays.
- The database counts as new only when it has none of Accountable's tables. A cleared database still has its tables, so it stays empty on restart.
- `docs/STATUS.md` explains how to go back to a copy.
