# Spec: Accountable

This describes the whole product as it stands today: the problem it solves, what it does and how it's built. When a change alters any of that, it updates this document too.

The stack is in `docs/TECH_STACK.md`, the brand is in `.claude/skills/brand/SKILL.md`, and how to run the app is in `docs/STATUS.md`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies it deals with, who its contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a sales CRM for one salesperson, who uses it every day on their own computer. It does the everyday essentials of a CRM well, and it's meant to look sharp and be a pleasure to use, in a light or a dark mode. It's the first part of what will grow into a wider business management system.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, what has happened lately and what needs following up.
- **Organizations**: the companies the business deals with.
- **Contacts**: the people it deals with, including leads and customers.
- **Deals**: the potential sales, won and lost ones included.
- **Pipeline**: the same deals as cards on a board, with a column for each stage.

And four kinds of record:

| Record | What it is | What it holds |
|---|---|---|
| Organization | A company | Name, website, industry, notes |
| Contact | A person. A lead is a contact with the lead status, so there's no separate list of leads. | Name, job title, organization, email, phone, status (lead, qualified or customer) |
| Deal | A potential sale | Name, organization, main contact, stage, value, probability of close, close date (expected, or actual once it's won or lost) |
| Activity | Something that happened with a contact or a deal | Type (note, call or email), description, when it happened, and optionally a follow-up date and whether that's done |

- Only a name is required for an organization or a contact. A deal needs a name and a value, and an activity needs a description.
- A new contact starts as a lead, and a new deal starts at New.
- A deal's main contact can work for a different organization, such as a consultant.

## Requirements

Each one has a number, which the code and the tests refer to. Keep a number's meaning when its wording changes, and give a new requirement a new number.

### Every section

- **G1** The five sections are always one click away, and the current one is marked. The app opens on the Dashboard.
- **G2** Every section and every record has its own web address, so refresh, Back and bookmarks work. The browser's tab is named after the screen. An address that doesn't exist, or a record that's been deleted, shows a page that says so, with a link to the Dashboard.
- **G3** Every change is saved as soon as it's confirmed, and is still there after a refresh and a restart. A short message says it's done, and the screen stays where it was. Deleting a record from its own page goes back to its table.
- **G4** If a save fails, the form stays open with what was typed and says what went wrong, beside the field if it's about one. If the backend can't be reached, the screen says so and what to check, with a button to try again. The same goes for a form's lists and for the delete message.
- **G5** Every screen makes sense with no records: it says what will appear there and, where it fits, has the button to add the first one.
- **G6** Everything can be reached and used from the keyboard, with a visible focus. A state such as late or overdue is always written as well as colored.
- **G7** A button in the navigation, on every screen, switches between light and dark mode. Everything follows it, charts, dialogs and messages included, and the screen stays where it was.
- **G8** The app opens in light mode until dark is chosen. The choice is remembered in that browser after a refresh and a restart, and loading or clearing the data doesn't change it. The app opens straight in the chosen mode, without showing the other one first.

### Tables: Organizations, Contacts and Deals

- **T1** Columns:

| Organizations | Contacts | Deals |
|---|---|---|
| Name, website, industry, number of contacts, number of open deals, open value | Name, job title, organization, email, phone, status | Name, organization, main contact, stage, value, probability, close date |

- **T2** One search box searches every column, as you type, ignoring capitals. It matches what the table shows, so "Dec 22", "Late" and "Proposal" work, and a value can be typed with or without its comma. If nothing matches, the table says so and offers to clear the search.
- **T3** Clicking a heading sorts by that column, and clicking again reverses it. Numbers and dates sort by value, stages in pipeline order, statuses from lead to customer, and blanks always go last. At first, organizations and contacts are in name order, and deals are newest first.
- **T4** Contacts can be filtered by status: all, lead, qualified or customer, each with its count. The filter and the search work together.
- **T5** Search, sort, filter and page are kept in the web address, so Back returns to the same view. Changing them doesn't add steps for Back to go through.
- **T6** Tables show 50 rows a page.
- **T7** A button above the table adds a record, and each row has edit and delete. Adding and editing use the same form, where linked records are chosen from a list you can search. The record's own page has edit and delete too. A click beside a form doesn't close it once something has been typed.
- **T8** Deleting asks first and says what will happen to linked records, with the counts as they are at that moment. For example: "Delete Harbor Foods? Its 4 contacts and 2 deals will be kept, with no organization set. This can't be undone."

| Deleting | Is kept | Is deleted too |
|---|---|---|
| An organization | Its contacts and deals, with no organization set | Nothing |
| A contact | The deals they were the main contact for, with no main contact set | Activities logged on the contact |
| A deal | Its organization and main contact | Activities logged on the deal, and its stage changes |

### Record pages

- **P1** An organization's page shows its details and open value, its contacts and its deals.
- **P2** A contact's page shows their details, a link to their organization, the deals they are the main contact for, and their timeline.
- **P3** A deal's page shows its details and expected revenue, links to its organization and main contact, and its timeline.
- **P4** Timelines are newest first. A deal's timeline has its own activities and stage changes. A contact's timeline has the activities logged on them, plus the activities and stage changes of the deals they are the main contact for now, each labelled with the deal's name and linked to it. Changing a deal's main contact therefore moves its entries to the new person's timeline.

The lists of linked records are plain lists of links, without search or sorting. A detail that's blank says "Not set". Websites open in a new tab, and a contact's email and phone number are links.

### Activities and follow-ups

- **A1** From a contact's or deal's page you can log a note, call or email, with a description, when it happened (now, unless changed, and never in the future) and an optional follow-up date.
- **A2** Activities can be edited and deleted from the timeline. Deleting asks first.
- **A3** A follow-up can be marked done from the dashboard or the timeline. In the timeline it can be marked not done again. One that's due today is upcoming, and it's overdue from tomorrow. Giving a done follow-up a new date makes it still to do, and removing the date removes the follow-up.
- **A4** A change of stage adds an entry by itself, such as "Moved from Proposal to Negotiation", whichever screen the change was made on. These entries can't be edited or deleted. They go only when the deal is deleted or the move is undone.

### Deals and stages

These rules hold wherever the change is made: the board, the table, or the deal's page.

- **D1** When a deal's stage changes, its probability becomes the new stage's usual one. A probability set by hand stays until the next change of stage. Won and Lost are always 100% and 0%.

| New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|
| 10% | 25% | 50% | 75% | 100% | 0% |

- **D2** Moving to Won or Lost sets the close date to today. It can be edited afterwards, but it can't be blank or in the future. Moving out of Won or Lost keeps the date, so once that day has passed the deal shows as late until the date is edited.
- **D3** Moving to Won sets the main contact's status to customer, and so does adding a deal straight into Won. Moving out of Won doesn't change it back, and no other stage changes a contact's status.
- **D4** In the form, choosing a stage fills in its probability, and for Won or Lost today's date, where you can see them before saving. Choosing the original stage again brings back the deal's own values. A value you change in the form is the one that's saved, apart from the fixed probabilities for Won and Lost.
- **D5** An open deal whose close date is before today is late. It's marked "Late" beside its close date, wherever that's shown.

### Pipeline

- **B1** Six columns, New, Qualified, Proposal, Negotiation, Won and Lost, with each deal as a card. A card shows the deal's name, organization, value, probability and close date, and opens the deal's page when clicked.
- **B2** A card can be dragged to any place in any column, including the empty space below the last card. It stays exactly where it was dropped after a refresh.
- **B3** Moving a card within its own column changes its place and nothing else.
- **B4** The top of the board shows the total value and expected revenue of open deals. Each column shows its number of deals, total value and expected revenue. All of them change as soon as the card is dropped.
- **B5** If a move can't be saved, the card goes back to where it was and a message says why.
- **B6** Each column has an add button that opens the deal form at that stage. New deals, and deals whose stage was changed on another screen, go to the top of their column.
- **B7** Cards can also be moved with the keyboard: Space picks one up, the arrow keys move it, Space drops it and Escape puts it back. Enter opens the deal. Screen readers are told each step.
- **B8** After a card moves to Won or Lost from another column, a message says what changed, such as "Deal won. Priya Shah is now a customer.", and has an Undo button. It stays for 10 seconds, counted from when the pointer or keyboard focus last left it.
  - Undo puts back the deal's stage, place in its column, probability and close date, and the main contact's status if the move changed it. It also removes the move's timeline entry, so the dashboard's figures are as they were before.
  - If the deal's stage, close date or main contact has been changed again since the move, Undo changes nothing and says why. Other edits, such as a new name or value, are kept.
  - A status changed by hand since the move is left alone. If another deal has been won with the same contact since, they stay a customer until that one is undone too.
  - Undo is only for moves on the board. The deal form shows the new probability and close date before saving, so it has no Undo.

### Dashboard

- **H1** Four headline figures: revenue won this month and deals won this month, each with last month's below it, open pipeline value with the number of deals, and expected revenue.
- **H2** A line chart of revenue won for each of the last 12 months.
- **H3** A bar chart of deals won for each of the last 12 months.
- **H4** A pipeline visual: the open value at each of the four open stages, with the expected part of it shown inside.
- **H5** A sales funnel: the value that reached each stage from New to Won.
- **H6** Follow-ups not yet done, soonest date first, so overdue ones are at the top. Each shows its description, who or what it's for and its date, such as "3 days overdue", "Today" or "Dec 22". The first 8 show, with a button to show them all.
- **H7** The latest 10 entries across all contacts and deals, stage changes included, each linked to its record.
- **H8** The exact figure for any point, bar, block or funnel step shows on hover and from the keyboard.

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

### Overall

- **N1** With 500 organizations, 500 contacts, 500 deals and 3,000 activities, a screen shows its data within 1 second, and a card move, search or sort responds within 0.1 seconds.
- **N2** It works with no internet connection once installed.
- **N3** It's made to run the same way on Mac, Linux and Windows, with the same commands.
- **N4** It's designed for screens 1280 pixels wide or more, where nothing scrolls sideways and all six pipeline columns fit.
- **N5** There are no errors in the browser's console.

## Design

### How it fits together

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

### Privacy

There's no sign-in, so nobody else should be able to reach the app.

- Both halves listen only on the computer they run on.
- The backend answers only when it's asked for as `localhost` or `127.0.0.1`, and refuses a request sent by another website, with a 403.
- A website open in the same browser can't read anything from the app, even one running on the same computer. Vite hands out only the files in `frontend/` and `node_modules/`, so the database and the rest of the repo stay out of reach.
- Git ignores the whole `data/` folder.

### Data

All in one SQLite file, `data/accountable.db`.

| Table | Fields |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at |
| `contacts` | id, name, email, phone, job_title, organization_id, status, created_at |
| `deals` | id, name, organization_id, contact_id, stage, value, probability, close_date, position, created_at |
| `activities` | id, type, contact_id or deal_id, description, happened_at, follow_up_date, done, created_at |
| `stage_changes` | id, deal_id, from_stage, to_stage, changed_at, before |

- **Ids** are never used twice, even after a record is deleted, so an old bookmark can't open a different record.
- **Links:** the database enforces T8. Organization and main contact links are emptied when the record they point to is deleted. Activities and stage changes are deleted with the contact or deal they belong to.
- **Activities** belong to exactly one contact or one deal, and the database checks this.
- **Value** is a whole number of US dollars from 0 to 999,999,999, with no cents. **Probability** is a whole number from 0 to 100.
- **Position** is a card's place in its column, counted from 0 at the top. A move renumbers the columns it touches, in the same save as the stage change.
- **Before** holds what a move to Won or Lost on the board replaced: the deal's position, probability and close date, and who the main contact was and their status. Undo reads it from here. It goes ahead only if this is the deal's latest stage change, the close date is still the day of the move and the main contact is the same person. If a later win keeps the contact a customer, their old status is handed on to that win's own `before`.
- **Industry** is free text, with suggestions from the industries already used.
- **Website** gets `https://` added if it's missing, and only web addresses are accepted. **Email** has to look like an email address.
- **Done** only means something with a follow-up date, so it's cleared when the date is removed or changed.
- **Text** has no spaces around it. Notes and descriptions can be up to 5,000 characters, and everything else up to 200.
- **Dates and times:** close and follow-up dates are plain dates, such as `2026-12-18`, and are never turned into a time. Other times are stored in UTC and shown in the computer's own time. Years run from 1900 to 2100. "Today" is the computer's local date. The backend reads the clock only in `backend/clock.py`, so tests can set it.

### Figures

Every screen uses these definitions.

- **Open deal:** one at New, Qualified, Proposal or Negotiation.
- **Expected revenue:** value times probability, added up over the deals, then rounded to the nearest dollar with halves rounded up. It's rounded once, at the end. The dashboard's figure and the one at the top of the board cover open deals only. A Won column's expected revenue equals its total, and a Lost column's is $0.
- **Revenue won and deals won in a month:** won deals whose close date is in that month. The 12 months include this one, which is part-way through.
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
| `POST` `/deals/{id}/move` | Takes a stage and a position. Used by the board. Returns the deal, the id of the stage change, if there was one, and the name of the contact it made a customer, if it did. |
| `POST` `/stage-changes/{id}/undo` | Puts back what a move to Won or Lost changed, and removes the entry. |
| `GET` `/contacts/{id}/timeline`, `/deals/{id}/timeline` | Activities and stage changes, newest first. |
| `POST` `/activities`, `PATCH`, `DELETE` `/activities/{id}` | Log, edit, mark done or delete. |
| `GET` `/dashboard` | Everything the dashboard shows, in one response. |
| `GET` `/stages` | Each stage's name, order and usual probability, and whether it's open, so they're defined in one place. |

- A `PATCH` that changes the stage applies D1 and D2, unless it also gives a probability or close date. Won and Lost always save 100% and 0%.
- Each change and its side effects (timeline entry, close date, contact status, positions) are saved together, or not at all. The backend makes one change at a time.
- A position is counted after the card has been taken out of its old place. One past the end of the column means the end.
- Every error has the same shape: a message a person can read, and a message for each wrong field.

| Error | When |
|---|---|
| 403 | Another website sent the request |
| 404 | The record is gone, or the address doesn't exist |
| 409 | An undo no longer applies |
| 422 | A value is wrong, or links to a record that's gone. Each message is shown beside its field. |
| 500, 503 | Something unexpected went wrong, or the database couldn't be read or written |

### Loading and saving on screen

- After any save, everything loaded counts as out of date and whatever is on screen loads again. That keeps every figure right without tracking which screens a change affects.
- The board is the exception. It shows the saved deals with the moves still being saved applied on top. Moves are saved one at a time, in order, and the deals load again once none are waiting. Nothing on the board changes while a card is being dragged.
- If the backend doesn't answer, the screen keeps trying for about 5 seconds before it says so, because the app may still be starting.
- The forms check the common mistakes before saving. The backend checks everything again.
- Search, sorting and pages happen in the browser.

### Data commands and copies

- Copies go to `data/backups/`, for example `accountable-2026-12-18-143012.db`. They're made with SQLite's own backup function, which is safe while the app is running. With no database yet there's nothing to copy, and the command says so.
- Seed and clear replace the rows in one transaction and keep the file, because Windows won't replace a file that's in use. If anything fails, the old data stays.
- The database counts as new only when it has no tables. A cleared database still has its tables, so it stays empty on restart.
- `docs/STATUS.md` explains how to go back to a copy.

### Libraries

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

### Light and dark mode

- Every color is a token in `frontend/src/index.css`, with a light value and a dark one. Components use the token's name and never ask which mode is on, so none has a color of its own.
- The choice is kept in the browser's local storage. It's about the screen and not the business's records, so it isn't in the database or the API. Another browser therefore starts in light mode, and another tab that's already open changes when it's refreshed. If the browser won't store it, the button still works until the next refresh.
- The choice is read before the page is first drawn, so a dark screen never flashes white.
- The browser's own parts, such as scroll bars and the calendar on a date field, follow the mode too.

### Look and feel

The brand skill comes first. This is how it applies here. What's said here holds in both modes, unless it names one.

- **One idea throughout:** a shape in the stage's color is filled as far as the chance of winning. It's used for the dashboard's blocks, the board's column headings and cards, the Deals table, and the record pages, always with the figure beside it.
- **Page:** rounded panels with no outline. Space and the change of background separate things. No borders along one edge, and no gradients.

| Surface | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels and cards | White | Black |
| Dialogs, menus and a card being dragged | White | Midnight `#073B4C` |
| Messages and the figures shown on charts | Midnight with white text | Midnight with Sea Mist text |
| What's chosen: the current section, a filter, a type of activity | Midnight with white text | Sea Mist `#CDD8DB` with Midnight text |

- **Things that float:** in light mode a shadow lifts them. A shadow hardly shows in dark mode, so menus, messages, chart figures and a card being dragged have a thin `#4A6A76` edge all the way round. Without it, a menu runs into the form it opens over, and a message fades into the Negotiation column. A dialog needs no edge, because the page behind it is darkened.
- **Type:** Instrument Sans for headings and text. JetBrains Mono for money, counts, percentages and dates. Instrument Serif at most once on a screen: the one line that explains how to read the blocks on the dashboard, or the squares on the board.
- **Buttons:** Sea Green with Midnight text for a screen's main action, and a quiet style for the rest. Delete is dark Raspberry with white text. Both colors are the same in dark mode.
- **Stage colors**, the same on the board, badges, pipeline visual and funnel, always with the stage's name beside them. They use the brand's first four colors for the open stages. Won and Lost change in dark mode, because Midnight almost disappears on black:

| | New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|---|
| Light mode | Sea Green `#06D6A0` | Marigold `#FFC145` | Coral `#F78C6B` | Cerulean `#118AB2` | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Dark mode | Sea Green `#06D6A0` | Marigold `#FFC145` | Coral `#F78C6B` | Cerulean `#118AB2` | Sea Mist `#CDD8DB` | `#4A6A76` |
| Tint in dark mode | `#02382A` | `#423212` | `#482920` | `#084054` | `#3A484E` | `#1F3038` |

- **Tints** are behind board columns and badges, and fill the part of a block or a card's square that isn't filled. In light mode they're the stage's color mixed with white. In dark mode they're mixed with black, and Cerulean's has less black than the others, because the usual mix comes out the same as the page background.
- **Contact status colors:** lead Coral, qualified Marigold, customer Sea Green. Qualified matches the stage of the same name.
- **Late and overdue:** Raspberry in its text shade, with the word and an icon. Nothing else uses Raspberry except delete and error messages, so it always means something needs attention.
- **Text shades**, all at least 4.5 to 1 on what's behind them: white and the page background in light mode, and black, the page background and Midnight in dark mode. The brand's colors are darkened for text in light mode and lightened in dark mode:

| Use | Light mode | Dark mode |
|---|---|---|
| Main text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Quieter text | `#4A6A76` | `#9AB0B8` |
| Sea Green as text or a thin line | `#04795B` | `#51E2BD` |
| Cerulean as text, or the ring around what has the focus | `#0D6E8E` | `#64B3CD` |
| Raspberry as text | `#C2274D` | `#F587A1` |

- **Text on a color** is the same in both modes: Midnight on Sea Green, Marigold and Coral, and white on Cerulean and Raspberry. White on the brand's own Cerulean (3.96 to 1) and Raspberry (3.62 to 1) is too faint for small text, so behind that they're `#0D6E8E` and `#C2274D`.
- **Charts:** never more than one vertical scale, with its money shortened but still in dollars, such as `$40K`, and faint gridlines. Bars have a small gap between them. In light mode, a figure shown on hover has a thin white edge, so it stands out where it crosses a dark bar.
- **Dates:** "Dec 22", with the year added when it isn't this one.
- **Words:** plain and short, no exclamation marks. Money always has its dollar sign.
- **Movement:** small and quick, and turned off for people whose computer asks for less motion.

### How the screens are laid out

The look started from mockup 2 in `docs/mockups/`, which the product owner chose. This is what was built.

- **Navigation:** along the top, with the current section in a pill. On the right is today's date, then the button that changes the mode, at the very end. It's an icon, a moon in light mode and a sun in dark mode, and it's named for what it does: "Switch to dark mode" or "Switch to light mode". The name shows on hover.
- **Dashboard, from the top:**
  - The open pipeline, which leads, with expected revenue beside it. Below them is a block for each open stage: its width is the stage's value, and the filled part is the expected revenue. A block is at least 150 pixels wide, so a small or empty stage can still be read.
  - Revenue won and deals won, each above its own chart, with the funnel running left to right below them. Follow-ups are alongside, and showing them all scrolls that list so the page keeps its height.
  - Recent activity, in two columns.
- **Charts:** the revenue line is Sea Green in its text shade, with the best month's figure written on it. Its last stretch is dashed, because this month isn't over. The deals won bars are in Won's color, Midnight in light mode and Sea Mist in dark mode, with the count on top, so they need no scale.
- **Tables:** the screen's name and count, then the search box and the add button, with the status filter beside the name on Contacts.
- **Record pages:** details on the left, with a contact's deals below them. On the right is the timeline, or an organization's deals and contacts.
- **Board:** the page itself doesn't scroll. Each column is tinted with its stage's color and scrolls by itself, with its heading fixed at the top. Cards are all the same height, with a small filled square beside the value, probability and close date.
- **Large amounts on the board:** a card shows a short figure such as $1.25M from a million dollars, and a column's heading does from ten million, because the whole one doesn't fit. Pointing at it shows the whole figure.

## What it doesn't do

- Sign-in, user accounts, several people sharing the same data, or a record of who did what.
- Use from any computer but the one it runs on.
- Following the computer's own dark mode setting, or a layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags, custom fields, or changes to the pipeline stages.
- Importing or exporting data.

### Known limits

- **The tables can't be changed yet without losing what's in them.** The first change that touches them needs to add Alembic, SQLAlchemy's migration tool.
- **Only Windows has been tested so far.** N3 still needs a run on a Mac and on Linux.
- **Copies of the database are never deleted automatically.** Clearing the data still leaves earlier customer details in `data/backups/`.
- **Past midnight, a screen that's already open keeps yesterday's "Late", "Today" and "overdue".** They change when it's opened again or refreshed. The date in the navigation changes by itself.
