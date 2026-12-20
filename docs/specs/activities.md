# Activities, follow-ups and timelines

The dashboard's lists of follow-ups and recent activity are in [dashboard.md](dashboard.md). What happens to activities when their contact or deal is deleted is T8, in [records.md](records.md).

## Requirements

### Activities and follow-ups

- **A1** From a contact's or deal's page you can log a note, call or email, with a description, when it happened (now, unless changed, and never in the future) and an optional follow-up date. The time is in the team's time zone. If the computer is in another one, the form says which one it means.
- **A2** Activities can be edited and deleted from the timeline. Deleting asks first.
- **A3** A follow-up can be marked done from the dashboard or the timeline. In the timeline it can be marked not done again. One that's due today is upcoming, and it's overdue from tomorrow. Giving a done follow-up a new date makes it still to do, and removing the date removes the follow-up.
- **A4** A change of stage adds an entry by itself, such as "Moved from Proposal to Negotiation", whichever screen the change was made on. These entries can't be edited or deleted. They go only when the deal is deleted or the move is undone.
- **A5** Every entry in a timeline says who added it, such as "Added by Alex Rivera", or who made the change of stage, such as "Moved by Jordan Lee". Who last changed an activity is kept too, but isn't shown.

### Timelines

- **P4** Timelines are newest first. A deal's timeline has its own activities and stage changes. A contact's timeline has the activities logged on them, plus the activities and stage changes of the deals they are the main contact for now, each labelled with the deal's name and linked to it. Changing a deal's main contact therefore moves its entries to the new person's timeline.

## Data

`before` is explained in [pipeline.md](pipeline.md#data). What every table shares is in [architecture.md](architecture.md#data).

| Table | Fields |
|---|---|
| `activities` | id, type, contact_id or deal_id, description, happened_at, follow_up_date, done, created_at, created_by, updated_at, updated_by |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at, changed_by, before |

- **Activities** belong to exactly one contact or one deal, and the database checks this.
- **Done** only means something with a follow-up date, so it's cleared when the date is removed or changed.
- **Who added, last changed or moved it** are links to `people`, in [sign-in.md](sign-in.md#data).

## API

These are under `/api`. The errors, and what else every request shares, are in [architecture.md](architecture.md#api).

| Request | What it does |
|---|---|
| `GET` `/contacts/{id}/timeline`, `/deals/{id}/timeline` | Activities and stage changes, newest first, each with the name of who added it or made the move. |
| `POST` `/activities`, `PATCH`, `DELETE` `/activities/{id}` | Log, edit, mark done or delete. |
