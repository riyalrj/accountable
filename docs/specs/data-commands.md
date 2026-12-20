# Data commands and sample data

The sample data, the commands that load it or clear everything, and the copies they save first.

## Requirements

### Data commands

- **C1** The first start creates the database with the sample data. Later starts leave the data alone, including when it has been cleared.
- **C2** `npm run seed` replaces everything with the sample data. `npm run clear` deletes every record and leaves the app empty.
- **C3** Both first save a copy of the database, named with the date and time, and print where it is. If the copy fails, they stop without changing anything. They don't ask for confirmation.
- **C4** Both work whether or not the app is running. Refresh the browser afterwards.

### Sample data

- **S1** 20 organizations in 13 industries, 45 contacts, 62 deals and 148 activities.
- **S2** Every contact status and deal stage appears. There's at least one win in each of the last 12 months, 7 lost deals, deals due to close in the coming months, 4 late deals, and follow-ups both overdue and due soon.
- **S3** The records are the same every time, with dates counted back or forward from the day they're loaded. Past stage changes are included, so timelines and the funnel look right.
- **S4** Names are made up, and web addresses, emails and phone numbers use ranges reserved for examples, so none reaches a real person.

## Data commands and copies

- Copies go to `data/backups/`, for example `accountable-2026-12-18-143012.db`. They're made with SQLite's own backup function, which is safe while the app is running. With no database yet there's nothing to copy, and the command says so.
- Seed and clear replace the rows in one transaction and keep the file, because Windows won't replace a file that's in use. If anything fails, the old data stays.
- The database counts as new only when it has no tables. A cleared database still has its tables, so it stays empty on restart.
- `docs/STATUS.md` explains how to go back to a copy.
