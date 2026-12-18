# Spec: the Accountable MVP

What we're building and how it's designed, from `docs/intent.md`. The stack is in `docs/TECH_STACK.md` and the brand is in `.claude/skills/brand/SKILL.md`.

## Concerns

### Decided by the product owner

1. **Usual probability for each stage:** New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0% (D1).
2. **A card dropped on Won or Lost by mistake:** the message after the move has an Undo button that puts everything back (B8).
3. **Changes to `docs/TECH_STACK.md`:** it now lists `npm run clear`, and allows `PRAGMA foreign_keys=ON` as the one exception to no raw SQL.
4. **The look:** mockup 2, pipeline first (see [The chosen mockup](#the-chosen-mockup)).

### Using the spec's choice unless the product owner says otherwise

The rest of the spec already uses the choice given under each one, so a concern only needs a reply if you want something different.

5. **The dashboard's period and the funnel need a definition.** The intent says "month by month" and "how much value reaches each stage", without saying over what time or how to count lost deals.
   *Spec uses:* the last 12 months including this one. The funnel counts deals that are open now or closed in those 12 months, each at the furthest stage it got to (see [Figures](#figures)).
6. **There are six stages and five brand colors, and the fifth, Raspberry, is also the alert color.** A Raspberry stage would look like a warning.
   *Spec uses:* the brand's first four colors for the open stages, Midnight for Won and Sea Mist for Lost. Raspberry is kept for late deals and overdue follow-ups.
7. **White text on two brand colors is hard to read when it's small.** The usual minimum contrast for small text is 4.5 to 1. White on Cerulean is 3.96 and white on Raspberry is 3.62. Marigold and Coral are also close enough to mix up in a chart.
   *Spec uses:* darker shades of Cerulean and Raspberry wherever there's small text, and a written name beside every stage color.
8. **The first run takes two commands.** The intent asks for one command to run the app, but a new copy has to be installed first.
   *Spec uses:* `npm install` once, which also installs the Python packages, then `npm run dev` every time.
9. **Real data will outlive the first version of the database.** The MVP has no way to change its tables while keeping what's in them.
   *Spec uses:* nothing extra now. The first later change that touches the tables adds Alembic, SQLAlchemy's migration tool.
10. **"Quick" has no number in the intent.**
   *Spec uses:* a screen shows its data within 1 second, and a card move, search or sort responds within 0.1 seconds, with the amount of data in the intent.

### Smaller choices where the intent is silent

- Deal values are whole US dollars, with no cents.
- Only a name is required for an organization or contact. A deal needs a name and a value.
- A deal's main contact can work for a different organization, such as a consultant.
- A contact's timeline follows the deals they are the main contact for now. Changing a deal's main contact moves that deal's entries to the new person's timeline.
- A follow-up due today is upcoming. It's overdue from tomorrow.
- A won or lost deal always has a probability of 100% or 0%. It must have a close date, which can't be in the future.
- An activity can't be dated in the future. Something still to do is a follow-up date.
- A deal added straight into Won is treated as won today: it gets today's date unless another is given, and its main contact becomes a customer.
- A deal moved back out of Won or Lost keeps its close date, as the intent assumes, so it shows as late from the next day until the date is edited.
- Stage change entries can't be edited or deleted. They go only when the deal is deleted or the move is undone.
- Undo is offered for moves on the board. The deal form shows the new probability and close date before saving, so it has no Undo.
- The lists of linked records on a record's page are plain lists of links, without search or sorting.
- Database copies are never deleted automatically. Clearing the data still leaves earlier customer details in those copies.

## Requirements

Each one has a number so the plan and the tests can refer to it.

### Every section

- **G1** The five sections, Dashboard, Organizations, Contacts, Deals and Pipeline, are always one click away, and the current one is marked. The app opens on the Dashboard.
- **G2** Every section and every record has its own web address, so refresh, Back and bookmarks work. An address that doesn't exist shows a page that says so, with a link to the Dashboard.
- **G3** Every change is saved as soon as it's confirmed, and is still there after a refresh and a restart.
- **G4** If a save fails, the form stays open with what was typed and says what went wrong. If the backend can't be reached, the screen says so and what to check.
- **G5** Every screen makes sense with no records: it says what will appear there and, where it fits, has the button to add the first one.
- **G6** Everything can be reached and used from the keyboard, with a visible focus. A state such as late or overdue is always written as well as colored.

### Tables: Organizations, Contacts and Deals

- **T1** Columns:

| Organizations | Contacts | Deals |
|---|---|---|
| Name, website, industry, number of contacts, number of open deals, open value | Name, job title, organization, email, phone, status | Name, organization, main contact, stage, value, probability, close date |

- **T2** One search box searches every column shown, as you type, ignoring capitals. If nothing matches, the table says so and offers to clear the search.
- **T3** Clicking a heading sorts by that column, and clicking again reverses it. Numbers and dates sort by value, stages sort in pipeline order, and blanks go last. At first, organizations and contacts are in name order, and deals are newest first.
- **T4** Contacts can be filtered by status: all, lead, qualified or customer, each with its count. The filter and the search work together.
- **T5** Search, sort and filter are kept in the web address, so Back returns to the same view.
- **T6** Tables show 50 rows a page.
- **T7** A button above the table adds a record, and each row has edit and delete. Adding and editing use the same form. The record's own page has edit and delete too.
- **T8** Deleting asks first and says what will happen to linked records, with the counts. For example: "Delete Harbor Foods? Its 4 contacts and 2 deals will be kept, with no organization set."

| Deleting | Is kept | Is deleted too |
|---|---|---|
| An organization | Its contacts and deals, with no organization set | Nothing |
| A contact | The deals they were the main contact for, with no main contact set | Activities logged on the contact |
| A deal | Its organization and main contact | Activities logged on the deal, and its stage changes |

### Record pages

- **P1** An organization's page shows its details, contacts and deals.
- **P2** A contact's page shows their details, a link to their organization, the deals they are the main contact for, and their timeline.
- **P3** A deal's page shows its details, links to its organization and main contact, and its timeline.
- **P4** Timelines are newest first. A deal's timeline has its own activities and stage changes. A contact's timeline has the activities logged on them, plus the activities and stage changes of their deals, each labelled with the deal's name and linked to it.

### Activities and follow-ups

- **A1** From a contact or deal you can log a note, call or email, with a description, when it happened (now, unless changed, and never in the future) and an optional follow-up date.
- **A2** Activities can be edited and deleted from the timeline. Deleting asks first.
- **A3** A follow-up can be marked done from the dashboard or the timeline. In the timeline it can be marked not done again.
- **A4** A change of stage adds an entry by itself, such as "Moved from Proposal to Negotiation", whichever screen the change was made on.

### Deals and stages

These rules hold wherever the change is made: the board, the table, or the deal's page.

- **D1** When a deal's stage changes, its probability becomes the new stage's usual one. A probability set by hand stays until the next change of stage.

| New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|
| 10% | 25% | 50% | 75% | 100% | 0% |

- **D2** Moving to Won or Lost sets the close date to today. It can be edited afterwards.
- **D3** Moving to Won sets the main contact's status to customer. Moving out of Won doesn't change it back, and no other stage changes a contact's status.
- **D4** In the form, choosing a stage fills in its probability, and for Won or Lost today's date, where you can see them before saving. A value you change in the form is the one that's saved, apart from the fixed probabilities for Won and Lost.
- **D5** An open deal whose close date is before today is late. It's marked "Late" in the table, on its card and on its page.

### Pipeline

- **B1** Six columns, New, Qualified, Proposal, Negotiation, Won and Lost, with each deal as a card. A card shows the deal's name, organization, value, probability and close date, and opens the deal's page when clicked.
- **B2** A card can be dragged to any place in any column, including the empty space below the last card. It stays exactly where it was dropped after a refresh.
- **B3** Moving a card within its own column changes its place and nothing else.
- **B4** The top of the board shows the total value and expected revenue of open deals. Each column shows its number of deals, total value and expected revenue. All of them change as soon as the card is dropped.
- **B5** If a move can't be saved, the card goes back to where it was and a message says why.
- **B6** Each column has an add button that opens the deal form at that stage. New deals, and deals whose stage was changed on another screen, go to the top of their column.
- **B7** Cards can also be moved with the keyboard.
- **B8** After a card moves to Won or Lost from another column, a message says what changed and has an Undo button. It stays for 10 seconds, and longer while the pointer or keyboard focus is on it.
  - Undo puts back the deal's stage, place in its column, probability and close date, and the main contact's status if the move changed it. If another deal has been won with them since, they stay a customer until that one is undone too. It also removes the move's timeline entry, so the dashboard's figures are as they were before.
  - If the deal's stage, close date or main contact has been changed again since the move, Undo changes nothing and says why. Other edits, such as a new name or value, are kept.

### Dashboard

- **H1** Four headline figures: revenue won this month with last month's beside it, deals won this month with last month's beside it, open pipeline value with the number of deals, and expected revenue.
- **H2** A line chart of revenue won for each of the last 12 months.
- **H3** A bar chart of deals won for each of the last 12 months.
- **H4** A pipeline visual: the open value at each of the four open stages, with the expected part of it shown inside.
- **H5** A sales funnel: the value that reached each stage from New to Won.
- **H6** Follow-ups not yet done, soonest date first, so overdue ones are at the top. Each shows its description, who or what it's for and its date, such as "3 days overdue", "Today" or "Dec 22". The first 8 show, with a control to show them all.
- **H7** The latest 10 entries across all contacts and deals, stage changes included, each linked to its record.
- **H8** The exact figure for any point or bar shows on hover and from the keyboard.

### Data commands

- **C1** The first start creates the database with the sample data. Later starts leave the data alone, including when it has been cleared.
- **C2** `npm run seed` replaces everything with the sample data. `npm run clear` deletes every record and leaves the app empty.
- **C3** Both first save a copy of the database, named with the date and time, and print where it is. If the copy fails, they stop without changing anything. They don't ask for confirmation.
- **C4** Both work whether or not the app is running. Refresh the browser afterwards.

### Sample data

- **S1** About 20 organizations in at least 6 industries, 45 contacts, 60 deals and 150 activities.
- **S2** Every contact status and deal stage appears. There's at least one win in each of the last 12 months, a few lost deals, deals due to close in the coming months, about 4 late deals, and follow-ups both overdue and due soon.
- **S3** The records are the same every time, with dates counted back or forward from the day they're loaded. Past stage changes are included, so timelines and the funnel look right.
- **S4** Names are made up, and web addresses, emails and phone numbers use ranges reserved for examples, so none reaches a real person.

### Overall

- **N1** With 500 organizations, 500 contacts, 500 deals and 3,000 activities, a screen shows its data within 1 second, and a card move, search or sort responds within 0.1 seconds.
- **N2** It works with no internet connection once installed.
- **N3** It runs the same way on Mac, Linux and Windows.
- **N4** It's designed for screens 1280 pixels wide or more. All six pipeline columns fit at 1440.
- **N5** There are no errors in the browser's console.

## Design

### How it fits together

```
Browser  ->  React app (Vite, port 5173)  ->  /api  ->  FastAPI (port 8000)  ->  data/accountable.db
```

- `npm run dev` starts both halves and prints the address to open, http://localhost:5173. Vite passes `/api` requests on to FastAPI, so the browser only deals with one address.
- Both halves listen only on the computer they run on. There's no sign-in, so nobody else on the network should be able to open the app. A website open in the same browser can't read anything from it either, even one running on the same computer, and Vite hands out only the frontend's own files.
- The backend owns the rules D1 to D3, the dashboard's figures and the checks on what's saved. The frontend shows the results, so a rule behaves the same on every screen.
- The exception is the board's totals. The browser adds those up from the cards it already has, so they change the moment a card is dropped, while the save happens behind it.

### Data

All in one SQLite file, `data/accountable.db`, which git ignores.

| Table | Fields |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at |
| `contacts` | id, name, email, phone, job_title, organization_id, status, created_at |
| `deals` | id, name, organization_id, contact_id, stage, value, probability, close_date, position, created_at |
| `activities` | id, type, contact_id or deal_id, description, happened_at, follow_up_date, done, created_at |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at, before |

- **Links:** the database enforces T8. Organization and main contact links are emptied when the record they point to is deleted. Activities and stage changes are deleted with the contact or deal they belong to.
- **Activities** belong to exactly one contact or one deal, and the database checks this.
- **Value** is a whole number of dollars, 0 or more. **Probability** is a whole number from 0 to 100.
- **Position** is a card's place in its column, counted from the top. A move renumbers the columns it touches, in the same save as the stage change.
- **Before** holds what a move to Won or Lost replaced: the deal's position, probability and close date, and who the main contact was and their status. Undo reads it from here. It goes ahead only if this is the deal's latest stage change, the close date is still the day of the move and the main contact is the same person.
- **Industry** is free text, with suggestions from the industries already used.
- **Website** gets `https://` added if it's missing, and only web addresses are accepted.
- **Done** only means something with a follow-up date. Removing the date clears it, and so does changing it, because the new date is still to do.
- **Dates and times:** close and follow-up dates are plain dates. Other times are stored in UTC and shown in the computer's own time. "Today" is the computer's local date, and the backend gets it from one function so tests can set it.

### Figures

Every screen uses these definitions.

- **Open deal:** one at New, Qualified, Proposal or Negotiation.
- **Expected revenue:** value times probability, added up over the deals, then rounded to the nearest dollar with halves rounded up. It's rounded once, at the end. The board's figure covers open deals only. A Won column's expected revenue equals its total, and a Lost column's is $0.
- **Revenue won and deals won in a month:** won deals whose close date is in that month. This month is included and is part-way through.
- **Funnel:** deals that are open now, or were won or lost in the last 12 months, at today's value.
  - A deal counts at every stage up to the furthest open stage it has been in, even if it skipped some or has moved back since.
  - A won deal counts at every stage including Won. A deal moved back out of Won doesn't count at Won.
  - A lost deal counts up to the furthest open stage it was in. If it was added straight into Lost, it counts at New.
  - The funnel's Won figure therefore equals the 12 months of the revenue chart added up.

### API

JSON under `/api`.

| Request | What it does |
|---|---|
| `GET`, `POST` `/organizations`, `/contacts`, `/deals` | List all, or add one. The deals list serves both the table and the board. |
| `GET`, `PATCH`, `DELETE` `/organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | One record with its linked records, and the counts the delete message needs. `PATCH` takes only the fields that changed. |
| `POST` `/deals/{id}/move` | Takes a stage and a position. Used by the board. Returns the deal and the id of the stage change, if there was one. |
| `POST` `/stage-changes/{id}/undo` | Puts back what a move to Won or Lost changed, and removes the entry. |
| `GET` `/contacts/{id}/timeline`, `/deals/{id}/timeline` | Activities and stage changes, newest first. |
| `POST` `/activities`, `PATCH`, `DELETE` `/activities/{id}` | Log, edit, mark done or delete. |
| `GET` `/dashboard` | Everything the dashboard shows, in one response. |
| `GET` `/stages` | Each stage's name, order and usual probability, so they're defined in one place. |

- A `PATCH` that changes the stage applies D1 and D2, unless it also gives a probability or close date. Won and Lost always save 100% and 0%.
- Each change and its side effects (timeline entry, close date, contact status, positions) are saved together, or not at all.
- A wrong value returns a 422 with a message for each field, shown beside that field. A record that's gone returns a 404. An undo that no longer applies returns a 409.

### Data commands and copies

- Copies go to `data/backups/`, for example `accountable-2026-12-18-143012.db`. They're made with SQLite's own backup function, which is safe while the app is running.
- Reset and clear replace the rows in one transaction and keep the file, because Windows won't replace a file that's in use. If anything fails, the old data stays.
- The database counts as new only when it has no tables. A cleared database still has its tables, so it stays empty on restart.
- `docs/STATUS.md` will explain how to go back to a copy: stop the app and put the copy in place of `data/accountable.db`.

### Libraries

Checked on December 18, 2026. Several have had recent major releases, such as React Router 8, TanStack Table 9 and Vitest 5, so the build should follow their current documentation.

| For | Library | Notes |
|---|---|---|
| Pages and addresses | React Router | |
| Loading and saving data | TanStack Query | Handles showing a card move at once and putting it back if the save fails. |
| Tables | TanStack Table | Search, sorting and pages happen in the browser, which is fast enough for 500 rows. |
| Charts | Recharts | Line and bar charts. The pipeline blocks are plain HTML and the funnel is our own SVG, as in the chosen mockup. |
| Pipeline board | `@hello-pangea/dnd` | Built for cards in columns, with keyboard moves included. Its last release was February 2025. `dnd-kit` is the fallback, with more to build ourselves. |
| Styling and controls | Tailwind CSS with shadcn/ui | Dialogs, menus and pickers. Its default outlines need removing to match the brand. |
| Forms | React Hook Form | |
| Messages | Sonner | |
| Icons | Lucide | |
| Dates | date-fns | |
| Fonts | Fontsource | The brand's three fonts, installed with the app so they work offline. |
| Starting both halves | concurrently | |

### Look and feel

The brand skill comes first. This is how it applies here.

- **Page:** `#F0F4F5` background, white rounded panels with no outline. Space and the change of background separate things. No borders along one edge, and no gradients.
- **Type:** Instrument Sans for headings and text. JetBrains Mono for money, counts, percentages and dates. Instrument Serif at most once on a screen, for a tagline.
- **Buttons:** Sea Green with Midnight text for a screen's main action, and a quiet style for the rest. Delete is dark Raspberry with white text.
- **Stage colors**, the same on the board, badges, pipeline visual and funnel, always with the stage's name beside them:

| New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|
| Sea Green `#06D6A0` | Marigold `#FFC145` | Coral `#F78C6B` | Cerulean `#118AB2` | Midnight `#073B4C` | Sea Mist `#CDD8DB` |

- **Contact status colors:** lead Coral, qualified Marigold, customer Sea Green. Qualified matches the stage of the same name.
- **Late and overdue:** dark Raspberry, with the word and an icon. Nothing else uses Raspberry except delete and error messages.
- **Text shades**, all at least 4.5 to 1 on white and on the page background:

| Use | Color |
|---|---|
| Main text | Midnight `#073B4C` |
| Quieter text | `#4A6A76` |
| Sea Green as text or a thin line | `#04795B` |
| Cerulean as text, or behind small white text | `#0D6E8E` |
| Raspberry as text, or behind small white text | `#C2274D` |

- **Charts:** one vertical scale each, light gridlines, a small gap between bars, and axis money shortened with its currency, such as `$40K`. The line in H2 is `#04795B`, because Sea Green is too pale on white for a thin line.
- **Words:** plain and short, no exclamation marks. Money always has its dollar sign. For example: "Deal won. Priya Shah is now a customer."
- **Movement:** small and quick, and turned off for people whose computer asks for less motion.

### The chosen mockup

The product owner chose mockup 2, `docs/mockups/2-pipeline-first.html`, over revenue first (1) and today first (3). It was recommended because it's the most striking of the three, and its blocks show both how much is in play and how likely it is. The known trade-off is that follow-ups sit lower on the dashboard than in mockup 3.

The build should match its two screenshots, `2-pipeline-first-dashboard.png` and `2-pipeline-first-pipeline.png`. The requirements above still come first where a mockup leaves something out. The other screens follow the same style.

- **One idea throughout:** a shape in the stage's color is filled as far as the chance of winning. It's used for the dashboard's blocks, the column headings and every card, always with the figure beside it.
- **Navigation:** along the top, with the current section in a Midnight pill and today's date on the right.
- **Dashboard, from the top:**
  - The open pipeline, which leads, with expected revenue beside it. Below them is a block for each open stage: its width is the stage's value, and the filled part is the expected revenue. A block is at least 150 pixels wide, so a small or empty stage can still be read.
  - Revenue won and deals won, each above its own chart, with the funnel running left to right below them. Follow-ups are alongside.
  - Recent activity, in two columns.
- **Charts:** the deals won bars are Midnight with the count on top. The last stretch of the revenue line is dashed, because this month isn't over.
- **Board:** each column is tinted with its stage's color and scrolls by itself. Cards are white and medium in density, with a small filled square beside the value, probability and close date.
- **Serif accent:** the one line that explains how to read the blocks on the dashboard, or the squares on the board.

## How the success criteria are covered

| Criterion in `docs/intent.md` | Requirements |
|---|---|
| 1. Starts with one command | G1, C1, S1 to S4, N2, N3 |
| 2. Records can be managed, and changes last | G3, T1 to T3, T5 to T8, C1 to C4 |
| 3. Status filter and linked records | T4, P1 to P3 |
| 4. Pipeline | D1 to D5, B1 to B8 |
| 5. Timelines and follow-ups | P4, A1 to A4, H6 |
| 6. Dashboard figures match the data | H1 to H8, [Figures](#figures) |
| 7. The look | G5, N4, [Look and feel](#look-and-feel), the chosen mockup |
| 8. Quick | N1 |
| 9. Used end to end by the product owner | All of them, with G4, G6 and N5 |

## Out of scope

Everything the intent lists as not in the MVP, including sign-in, several users, dark mode, phone layouts, AI features, integrations, other currencies, and importing or exporting data.
