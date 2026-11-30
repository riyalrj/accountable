# Spec: Accountable

This spec describes Accountable as it stands today: what it does and how it's built. A change that alters the product updates this spec in the same branch, so that it describes the product as it will be once the change is merged. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/SKILL.md`). The dashboard and pipeline follow mockup C in `docs/mockups/`, as described under "Chosen mockup".

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer, that does the everyday CRM essentials well. It should feel sharp, modern and professional, and be a pleasure to use.

- **Who uses it:** one salesperson, on their own computer, every day. No other systems are involved.
- **Where it runs:** locally, started with one command on Mac, Linux or Windows. Once installed it needs no internet connection. It works in Google Chrome, which the end-to-end tests use. Other browsers aren't checked.
- **Screens:** designed for a laptop or desktop screen, in light mode.
- **Size:** it handles a few thousand records smoothly. Every page responds in under a second, and tables page through long lists.

It has five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. It keeps five kinds of record:

- **Organization:** a company we do business with. It has many contacts and many deals.
- **Contact:** a person we deal with, with the status lead, qualified or customer. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal:** a potential sale with an organization, at one of six stages.
- **Activity:** a note, call or email logged on a contact or deal, with an optional follow-up date.
- **Stage change:** an entry such as "Moved from Proposal to Negotiation", added by itself whenever a deal changes stage.

## Requirements

"Today" is the date on the computer running Accountable. A deal is **open** when its stage is New, Qualified, Proposal or Negotiation, and **closed** when it is Won or Lost. A deal is **late** when it is open and its close date is before today. A deal's **expected revenue** is its value times its probability. A sum of expected revenue adds up value times probability first and rounds to whole dollars once at the end, halves up.

### Everywhere

1. A sidebar links to the five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. The dashboard is the landing page.
2. Money is in whole US dollars and always shows its currency: `$48,000` in tables and cards, and `$1.2M` or `$48K` in dashboard figures and chart axes. Probabilities show as `50%`.
3. Dates show as `Nov 29, 2026`, and times as `2:30 PM`. Follow-ups also say how far off they are, such as "Due today" or "3 days overdue".
4. Every change is saved to the database at once. It's still there after a refresh and after a restart.
5. Saving shows a short message such as "Deal saved". A failed save keeps the form open and says what to fix next to each field.
6. A link to a record that no longer exists shows "This record no longer exists" and a link back to its table.

### Tables

These rules cover the Organizations, Contacts and Deals tables, and the tables on record pages.

1. A search box filters the rows as you type, after a 250 ms pause, ignoring case.
   - Organizations: name, industry and website.
   - Contacts: name, email, phone, job title and organization name.
   - Deals: name, organization name and main contact name.
2. Clicking a column heading sorts by it. A second click reverses the order. The heading shows the direction.
3. Pages of 25 rows, with "1-25 of 340" and Previous and Next buttons. When a page past the end comes back empty, such as after deleting the only row on the last page, the table moves back to the new last page. It replaces the history entry, so Back doesn't return to the empty page.
4. Search, sort, filters and page are kept in the address, so refresh and Back keep them. Typing a search replaces the history entry, while sorting, filtering and paging add one. A new search, sort or filter goes back to page 1.
5. Each table has a "New ..." button that opens the add form. On a record page the form starts filled in with that record:
   - On an organization's page, a new contact or deal is at that organization.
   - On a contact's page, a new deal is at the contact's organization, with them as the main contact. A contact with no organization has no "New deal" button, since a deal's main contact has to work at its organization.
6. Each row's name opens the record. Each row has Edit and Delete buttons.
7. An empty table says so plainly, such as "No deals match 'acme'." or "No contacts yet."

Columns:

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts, Open deals, Open value | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date | Close date, soonest first |

Filters: Contacts has a status filter (All, Lead, Qualified, Customer). Deals has a stage filter and a "Late only" switch. A late deal shows a "Late" badge beside its close date.

### Deleting

Deleting always opens a confirm dialog that names the record and says what else goes. Cancel has focus first. The delete happens in one transaction.

| Deleting | Also deletes | Message |
|---|---|---|
| An organization | Its contacts and deals, and all their activities and stage changes | "Delete Halden Foods? This also deletes 4 contacts, 3 deals and 27 activities. This can't be undone." |
| A contact | Their activities. Their deals stay with the organization, with no main contact. | "Delete Maya Chen? This also deletes 6 activities. Their 2 deals stay with Halden Foods, with no main contact." |
| A deal | Its activities and stage changes | "Delete Halden renewal? This also deletes 5 activities." |
| An activity | Nothing | "Delete this call from Nov 12, 2026?" |

When a count is zero, that part of the message is left out.

### Organizations

1. Fields: name (required), website, industry and notes. The industry field suggests industries already in use. A website without `https://` gets it added when shown as a link.
2. The organization page shows its details and notes, its open value and value won, and two tables: its contacts and its deals.

### Contacts

1. Fields: name (required), email (checked if given), phone, job title, organization (optional, chosen by typing to search) and status (Lead, Qualified or Customer; new contacts start as Lead). A contact can be saved before we know their organization.
2. Status can be changed by hand in any direction. Winning a deal moves its main contact from Lead or Qualified to Customer. Nothing else changes status.
3. When a contact's organization is changed or removed, they stop being the main contact on the deals at their old organization. The form warns before saving, such as "Maya Chen is the main contact on 2 deals at Halden Foods. Saving removes them from those deals.", and those deals are left with no main contact.
4. The contact page shows their details, a link to their organization, the deals where they are the main contact, and their timeline with a "Log activity" form.

### Deals

1. Fields: name, organization, main contact, stage, value, probability and close date. Name, organization, stage, value and close date are required, so every deal has an organization. Value is a whole number of dollars, 0 or more. Probability is 0 to 100. New deals default to stage New and a close date 30 days from today.
2. The main contact is optional. When there is one, it must be a contact at the deal's organization, so the form only offers those. The main contact field is disabled until an organization is chosen. Changing the organization clears a main contact who doesn't work there.
3. Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. When the stage changes, the probability becomes the new stage's, unless the same edit sets the probability by hand. A probability set by hand is kept until the stage changes. In the form, choosing a stage fills in its probability straight away, and the field can then be changed.
4. When a deal moves to Won or Lost, its close date becomes today, unless the same edit sets the close date, so the dashboard counts it in the month it really closed. In the form, choosing Won or Lost fills in today, and the date can then be changed.
5. When a deal moves to Won, its main contact becomes a customer if they were a lead or qualified.
6. Every stage change, made by dragging or through the form, adds a stage-change entry: "Moved from Proposal to Negotiation". A new deal gets "Created at Qualified".
7. Moving a deal out of Won or Lost back to an open stage is allowed. The probability becomes the stage's, the close date stays as it is, and the contact's status stays as it is.
8. The deal page shows its details, its expected revenue, a "Late" badge when late, and its timeline with a "Log activity" form.

### Activities and timelines

1. An activity belongs to one contact or one deal, chosen by where it's logged, and that never changes.
2. Fields: type (Note, Call or Email; default Note), description (required), when it happened (date and time, default now), and an optional follow-up date. An activity with a follow-up date has a Done checkbox. A follow-up shows on the dashboard until it's marked done.
3. Activities can be edited and deleted from the timeline. Stage changes can't be edited or deleted by hand. They go when their deal is deleted.
4. A deal's timeline shows its activities and stage changes, newest first.
5. A contact's timeline shows their own activities, plus the activities and stage changes of the deals where they are the main contact, newest first. Each deal entry is labelled with the deal's name, which links to the deal.
6. The deal entries in a contact's timeline follow the deal's current main contact. If a deal's main contact changes, all of that deal's history moves to the new contact's timeline, including entries from before they were involved. Activities logged on the contact itself never move.
7. Entries are ordered by when they happened. Ties go to the newest entry.
8. Timelines show 50 entries, then a "Show more" button.

### Dashboard

All figures come from the database and reflect every change straight away, such as a deal marked won or a new follow-up. "The last 12 months" means the current month and the 11 before it. Won and lost deals count in the month of their close date.

1. **Figures:** revenue won this month (and the change from last month), open pipeline value (and how many open deals), expected revenue over open deals, and win rate over the last 12 months (won deals as a share of won and lost). When last month had no revenue, the change says "No revenue last month". When nothing has closed in the last 12 months, the win rate says "No closed deals yet".
2. **Line chart:** revenue won each month, over the last 12 months.
3. **Bar chart:** deals won and deals lost each month, over the last 12 months.
4. **Pipeline visual:** the open stages, each with its total value and expected revenue.
5. **Sales funnel:** for deals created in the last 12 months, the total value that reached each stage from New to Won, and the share that moved on from each stage to the next.
   - A deal counts at every stage up to the furthest open stage in its stage history. A lost deal counts up to the stage it reached before it was lost.
   - A deal counts at Won only if it is won now, so the funnel's Won matches revenue won.
   - Values are each deal's current value, and shares are by value.
6. **Follow-ups:** two lists, Overdue (follow-up date before today) and Coming up (today to 7 days from now), each with its Done checkbox, its type and description, and a link to its contact or deal. Follow-ups further off appear here once they are within 7 days. Marking one done removes it from the list.
7. **Recent activity:** the 10 newest activities and stage changes across everything, each linking to its contact or deal. Activities dated in the future are left out.

The layout, and how each figure is drawn, follow mockup C, as described under "Chosen mockup".

### Pipeline

1. Six columns, one per stage, in order. Each column header shows the stage, the number of deals, their total value and their expected revenue, and an "Add deal" button that opens the deal form at that stage.
2. Above the board: the total value and expected revenue of all open deals, and how many of them are late.
3. Won and Lost show only deals closed in the last 90 days, and their headers say so. Their totals count the deals shown. Older closed deals are still in the Deals table and still count on the dashboard.
4. A card shows the deal's name, organization, value, close date and main contact, and a "Late" badge when late. Clicking a card opens the deal.
5. Dragging a card to another column changes its stage, with all the rules under Deals. Dragging within a column changes its place. A card can be dropped anywhere in a column and stays exactly there after a refresh.
6. A new deal, and a deal whose stage changes through the form, goes to the top of its column.
7. The card and every total move as soon as the card is dropped, before the server replies. Moves save one at a time, in the order they were made. If a save fails, the card goes back and a message says the move wasn't saved.
8. The board fits the height of the window. Each column scrolls on its own, with a thin scrollbar when its cards don't fit. Columns are at least 172 px wide, and the board scrolls sideways when six don't fit.
9. The board isn't paged. With thousands of open deals at once it would need a search box, which isn't built.

### Keyboard and accessibility

1. Every action works from the keyboard, in a sensible Tab order, with a clear focus ring on everything that takes focus. A "Skip to content" link comes first.
2. Dialogs hold focus while open, close with Esc, and return focus to the button that opened them.
3. On the pipeline, Space picks up the focused card, the arrow keys move it between columns (left and right) and places (up and down), Space drops it and Esc puts it back. Enter opens the deal. Screen readers hear each step, such as "Moved to Negotiation, place 2 of 5".
4. All text meets WCAG AA contrast (4.5:1, or 3:1 for large text) using the pairs in "Colors". Color is never the only signal: late and overdue items also say "Late" or "Overdue".
5. Each chart has a heading and a text summary for screen readers.

### Data, sample data and reset

1. On first start the database is created and filled with the sample data, so every screen looks alive the first time.
2. `npm run seed` asks "This replaces all your data with the sample data. Type yes to continue:". Anything other than `yes` cancels and changes nothing. `npm run seed -- --yes` skips the question, for scripts and tests.
3. The reset clears and refills the data in one transaction, so it works while the app is running. A browser refresh then shows the sample data.
4. Sample dates are worked out from the day the reset runs, so the data always looks current.

### Speed

1. The speed test data is 500 organizations, 1,500 contacts, 1,000 deals (about 400 open) and 2,000 activities. With it, every page shows its data within one second, including after a full browser refresh, and every API call answers within 200 ms.
2. Searching, sorting, paging and the dashboard figures are worked out in the database, not in the browser.

### Running it

1. `npm run dev` is the one command. On the first run it installs whatever is missing (the npm packages, and the Python packages and Python 3.12 through uv), which needs the internet once. Then it starts the backend and frontend and prints the address to open in Chrome. It needs Node.js 24 or later, uv and Google Chrome already installed.
   - It builds the frontend each time it starts and serves that production build, so a full browser refresh meets the one-second target in Speed. Vite's dev server loads each module separately and runs React's development build, which is too slow for a refresh with the speed test data.
   - `npm run dev -- --hot` serves the frontend from Vite's dev server instead, so frontend changes show as they're saved. It's for changing the code, and a refresh is slower there.
   - Ctrl+C stops both servers. If a port is already in use, it says which one and stops.
2. `docs/STATUS.md` says how to run, reset and test the app.

### Not built yet

- Sign-in, user accounts or several users, and a record of who did what
- Using Accountable from other computers
- Dark mode, and layouts for phones
- AI features
- Email, calendar or phone integrations
- Currencies other than US dollars
- Reports beyond the dashboard
- Tags or custom fields
- Changing the pipeline stages
- Importing or exporting data

## Design

### Architecture

- **Backend** (`backend/`): a FastAPI app that serves JSON under `/api`. SQLAlchemy Core defines the tables and builds every query. The database is a SQLite file at `backend/data/accountable.db`, which git ignores. Every connection switches on foreign keys (`PRAGMA foreign_keys = ON`), so deletes cascade as the data model says, plus WAL mode and a 5-second busy timeout. Each request runs in one transaction.
- **Times** are stored as local time with no timezone, since one computer runs everything. The API sends dates as `YYYY-MM-DD`.
- **No migrations yet:** the tables are created when the database is new. A change to a table means deleting the database file and starting again.
- **Business rules** live in `backend/accountable/rules.py` and nowhere else: stage defaults, close dates, contact status on a win, stage-change entries, main-contact checks and positions. The frontend shows what the backend returns, including the late and overdue flags, and gets the stages and their probabilities from `GET /api/meta`. Today's date comes from one function that tests can set.
- **Frontend** (`frontend/`): React, Vite and TypeScript. `npm run dev` serves a production build of the app with `vite preview` on port 5173, which passes `/api` to the backend on port 8000. With `--hot`, Vite's dev server takes its place on the same port.
- **Ports and settings:** the servers listen on `127.0.0.1` rather than `localhost`, because on Windows Node can resolve `localhost` to the IPv6 address while uvicorn only listens on IPv4. The tests use other ports and their own database, so they can run while the app is running.

| | The app | The tests |
|---|---|---|
| Backend | `127.0.0.1:8000` | `127.0.0.1:8100`, and `8101` for the restart test |
| Frontend | `127.0.0.1:5173` | `127.0.0.1:5180` (Vite's dev server) and `5181` (a production build, for the speed checks) |
| Database | `backend/data/accountable.db` | `tmp/e2e.db` and `tmp/restart.db` for Playwright, and a new file for each pytest test |

Two environment variables, each read in one place: `ACCOUNTABLE_DB` (the database file) and `ACCOUNTABLE_API_URL` (where the frontend server sends `/api`, default `http://127.0.0.1:8000`).

- **Libraries**, all widely used:

| Job | Library |
|---|---|
| Pages and addresses | React Router |
| Loading and saving data, instant pipeline moves | TanStack Query |
| Tables | TanStack Table, with sorting and paging done by the API |
| Drag and drop, with keyboard moves | dnd-kit |
| Charts | Recharts |
| Dialogs, menus, selects, messages | Radix UI |
| Comboboxes (the organization and main contact fields) | Downshift's `useCombobox`, because Radix UI has no combobox |
| Forms and checks | React Hook Form with Zod |
| Dates | date-fns |
| Styling | Tailwind CSS, with the brand tokens as its theme |
| Fonts, offline | Fontsource |
| Icons | Lucide |
| Sample and speed test data | Faker, with a fixed seed |
| Accessibility checks in tests | axe-core for Playwright |

### Data model

| Table | Columns | Rules |
|---|---|---|
| `organizations` | `id`, `name`, `website`, `industry`, `notes`, `created_at`, `updated_at` | `name` required |
| `contacts` | `id`, `name`, `email`, `phone`, `job_title`, `organization_id`, `status`, `created_at`, `updated_at` | `name` required. `organization_id` optional, cascade delete. `status` is `lead`, `qualified` or `customer`. |
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `value`, `probability`, `close_date`, `position`, `created_at`, `updated_at` | `organization_id` required, cascade delete. `contact_id` optional, set to null when the contact is deleted. `value` integer dollars, 0 or more. `probability` 0 to 100. `position` orders the cards within a stage: whole numbers, smaller is higher, and a move renumbers its target column. |
| `activities` | `id`, `type`, `contact_id`, `deal_id`, `description`, `occurred_at`, `follow_up_date`, `done`, `created_at`, `updated_at` | Exactly one of `contact_id` and `deal_id` is set, both cascade delete. `type` is `note`, `call` or `email`. |
| `stage_changes` | `id`, `deal_id`, `from_stage`, `to_stage`, `changed_at` | Cascade delete. `from_stage` is null for "Created at ...". Added only when a deal is created or changes stage, never by hand. |

The CHECK constraints hold the allowed values above. Indexes cover the foreign keys, `deals (stage, position)`, `deals (close_date)`, `activities (follow_up_date, done)` and the name columns used for search and sort.

### API

Lists take `q`, `sort`, `order`, `page` and `page_size` (default 25, at most 100) and return `{items, total, page, page_size}`. Only the columns in the Tables section can be sorted. A failed check returns 422 with a message for each field, and a missing record returns 404.

| Method and path | What it does |
|---|---|
| `GET /api/meta` | Today's date, the stages (each with its name, usual probability and whether it's open) and a new deal's defaults (stage, probability and close date). The deal form and the pipeline use it, so the frontend keeps no copy of the rules. |
| `GET /api/organizations` | List, with contact count, open deal count and open value |
| `GET /api/organizations/industries` | The industries already in use, each once, for the suggestions in the organization form |
| `POST /api/organizations` | Add |
| `GET`, `PATCH`, `DELETE /api/organizations/{id}` | Read, change, delete |
| `GET /api/organizations/{id}/delete-preview` | Counts of the contacts, deals and activities that would go |
| `GET /api/contacts` | List, filtered by `status` and `organization_id` |
| `POST /api/contacts`, `GET`, `PATCH`, `DELETE /api/contacts/{id}` | As above. The organization warning under Contacts counts the contact's deals with `GET /api/deals?contact_id=`. |
| `GET /api/contacts/{id}/delete-preview` | Activities that would go, deals that would stay |
| `GET /api/contacts/{id}/timeline` | Timeline entries, 50 at a time |
| `GET /api/deals` | List, filtered by `stage`, `organization_id`, `contact_id` and `late` |
| `POST /api/deals`, `GET`, `PATCH`, `DELETE /api/deals/{id}` | As above. `PATCH` takes only the fields that changed, so the stage rules know what was set by hand. A required field sent as null gets a 422. |
| `GET /api/deals/{id}/delete-preview` | Activities that would go |
| `GET /api/deals/{id}/timeline` | Timeline entries, 50 at a time |
| `POST /api/deals/{id}/move` | `{stage, before_id}`: moves the deal to `stage`, just above the deal `before_id`, or to the bottom when it's null |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Add, change (including Done), delete |
| `GET /api/pipeline` | Board totals and each column's deals and totals |
| `GET /api/dashboard` | Every dashboard figure, chart series and list |

### Screens

The app is designed for a 1440 x 900 window and works down to 1280 x 800. It is light mode only.

- **Frame:** a white sidebar panel on the left, floating 16 px in from the window's edges and staying in view as the page scrolls, with "Accountable" and the five links. The current link is a Midnight pill with white text and a Sea Green icon. Each page has a header with its title and one main button, such as "New deal", then its content in panels.
- **Table pages:** one panel with the search box and filters above the table, and the paging below it.
- **Record pages:** a header with the name, a badge (status or stage), the key facts and Edit and Delete buttons. Below it, a details panel and the related tables or timeline.
- **Forms:** open in a dialog. Save and Cancel are at the bottom, and Ctrl+Enter (Cmd+Enter on a Mac) saves. The organization and main contact fields search as you type.
- **Timeline entries:** an icon for the type (note, call, email or stage change), the description, the date and time, the follow-up date with its Done checkbox, and Edit and Delete on activities.
- **Dashboard and pipeline:** as in the Requirements, laid out as in mockup C below.

### Chosen mockup

Mockup C, "Midnight hero": `docs/mockups/mockup-c-midnight-hero.html`, with its screenshot `mockup-c-midnight-hero.png` beside it. The dashboard and pipeline follow its layout and look, and the other screens use the same frame, panels and type. Its names and figures are mockup data, not the sample data. The app differs from it on purpose in two places: the sidebar stays in view as the page scrolls, where the static mockup runs it down the whole page, and a pipeline column shows a thin scrollbar when its cards don't fit, where the mockup cuts them off.

**Dashboard**, from top to bottom:

1. The page header, with the date in Instrument Serif beside the title and "New deal" on the right.
2. **A Midnight hero panel**, the one bold element on the page. On the left: revenue won this month as a large figure, its change from last month in Sea Green with the number of deals won, and three smaller figures for open pipeline, expected revenue and win rate. On the right: the revenue won by month line chart.
3. **Three panels**, in a row at 1400 px wide and above. Below 1400 px, Open pipeline and Sales funnel sit side by side, with Deals won and lost underneath at full width, since three in a row are too narrow at 1280 px for the pipeline table and the funnel labels.
   - **Open pipeline:** a stage bar, then a small table of each open stage's deals, value and expected revenue, with an "All open" total.
   - **Sales funnel:** five stepped columns from New to Won, each topped with its value, with each stage's share of the stage before underneath.
   - **Deals won and lost:** paired bars for each month.
4. **A row of two panels:**
   - **Follow-ups:** a short table in two groups, Overdue and Coming up. Each row has its Done checkbox, type, description, linked record and due date.
   - **Recent activity.**

**Pipeline:**

- **A Midnight summary bar** with the open pipeline, expected revenue, the number of late deals and the "New deal" button.
- **Six columns** below it. Each is a panel tinted in its stage's light color, holding:
  - the stage name and count, the total value, and the expected revenue (or "Closed in the last 90 days");
  - an "Add deal" button;
  - the white cards.

### Visual design

The brand skill comes first. These tokens put it into practice.

**Colors**

Some brand color pairs fail WCAG AA. White text on Cerulean is 3.96:1 and on Raspberry 3.62:1, where AA needs 4.5:1 for normal text, and Sea Green, Marigold and Coral as text on a light background are only 1.5 to 2.4:1. So the five brand colors are used as fills with Midnight text on them (5.1 to 7.5:1). Where text has to be in a brand color, or white text has to sit on one, the darker shades below are used.

| Token | Value | Use |
|---|---|---|
| Page | `#F0F4F5` | Page background |
| Panel | `#FFFFFF` | Panels, cards, dialogs |
| Ink | `#073B4C` Midnight | Main text (12.1:1 on white) |
| Ink muted | `#4C727E` | Secondary text and labels (4.7:1 on the page background) |
| Ink on dark | `#CDD8DB` Sea Mist | Text on Midnight, such as the hero panel and the pipeline's summary bar (8.3:1). On Midnight, the main figures are white (12.1:1), secondary text is Lost grey (5.4:1) and Sea Green can be text (6.4:1). |
| Sea Green | `#06D6A0` | Primary buttons and accents, with Midnight text |
| Marigold | `#FFC145` | Fills, with Midnight text |
| Coral | `#F78C6B` | Fills, with Midnight text |
| Cerulean | `#118AB2` | Fills without text, and large text only with white |
| Raspberry | `#EF476F` | Late and overdue fills without text, and large text only with white |
| Lost grey | `#9DB0B6` | The Lost stage, with Midnight text |

Darker shades for text in a brand color, or for white text on a brand color. Each is at least 4.6:1 on the page background and 5.1:1 on white:

| Color | Text shade | Light tint, with Midnight text |
|---|---|---|
| Sea Green | `#037C5D` | `#CDF7EC` |
| Marigold | `#8A6825` | `#FFF3DA` |
| Coral | `#A15B46` | `#FDE8E1` |
| Cerulean | `#0F7799` | `#CFE8F0` |
| Raspberry | `#C43A5B` | `#FCDAE2` |
| Midnight (Won) | `#073B4C` | `#DAE2E4` |
| Lost grey | `#4C727E` (Ink muted) | `#E6EBED` |

- **Text on a tint is Midnight.** Ink muted drops below 4.5:1 on the darker tints, such as Cerulean's, so it isn't used there.
- **Stages:** the brand has five colors and the pipeline six stages, so: New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost grey. Raspberry is kept for late and overdue only. Won and Lost use the same colors in every chart, except on the Midnight hero, where Midnight can't show: there the revenue line is Sea Mist, and this month's point and value are Sea Green. Marigold and Coral are hard to tell apart for some readers, so a stage color always has its stage name next to it.
- **Contact status:** Lead Marigold tint, Qualified Cerulean tint, Customer Sea Green tint, each with Midnight text.
- **Badges:** a light tint with Midnight text and a small dot of the full color. "Late" and "Overdue" use the Raspberry tint.
- **Buttons:** main buttons are Sea Green with Midnight text. Other buttons have a light Sea Mist fill with Midnight text. Delete uses the Raspberry text shade with white text.
- **Focus ring:** 2 px all round in the Cerulean text shade, with a 2 px gap.

**Type**

The three fonts are bundled with the app through the Fontsource npm packages, so they load from the app itself, with no internet.

| Use | Font | Size |
|---|---|---|
| Page titles | Instrument Sans, semibold | 28 px |
| Panel headings | Instrument Sans, semibold | 16 px |
| Body, tables, forms | Instrument Sans | 14 px |
| Labels and small print | Instrument Sans, medium | 12 px |
| Money, counts, percentages | JetBrains Mono, tabular figures, right-aligned in tables | Same as the text around it |
| The hero's main figure | JetBrains Mono, semibold | 64 px |
| One accent line per screen at most, such as the dashboard's date line | Instrument Serif | 20 px |

**Surfaces and shapes**

- Panels have rounded corners and no outline: 14 px for panels and pipeline columns, 16 px for the sidebar and the pipeline's summary bar, 18 px for the hero and 10 px for cards. At most a faint shadow sets them apart from the page.
- No border on one edge, no line across the top of the page and no gradient fills. A late card shows its badge rather than a colored edge. The current sidebar link is a filled pill rather than an edge bar.
- Table rows have no lines between them. Rows are spaced, alternate rows are lightly shaded starting with the first, and the row under the pointer is tinted.
- Inputs have a light outline all round so they are easy to spot.

**Tone**

Short, plain labels: "New deal", "Save", "Log activity", "Mark done". No jargon and no exclamation marks. Messages say what happened and what to do: "Couldn't save the deal. Check the fields marked below."

### Sample data

The seed module builds the same data on every reset, using Faker with a fixed seed. Dates are counted from the day the reset runs. All names are made up, and email addresses use example domains.

- **15 organizations** across six industries: software, manufacturing, healthcare, retail, logistics and finance.
- **About 50 contacts:** about 20 leads, 12 qualified and 18 customers. A few leads have no organization.
- **About 45 deals:** open deals at every open stage, mostly due in the coming three months, with 4 late. Won and lost deals are spread over the past 12 months, and each won deal's main contact is a customer. Every deal has a stage history that leads to its current stage.
- **About 150 activities:** notes, calls and emails on contacts and deals. About 5 follow-ups are overdue, 6 are due in the next 7 days, a few are further off and some are done.

The speed test data (see Speed) is generated the same way, but larger. Only the tests use it.

### Testing

`npm test` runs every suite, and `AGENTS.md` says how to run each one. None of them touch `backend/data/accountable.db`. pytest and Vitest each fail the run if their unit tests cover less than 80% of the code: statements and branches together for the backend, and each of statements, branches, functions and lines for the frontend.

- **pytest** (`backend/tests/`): every business rule, every delete, search, sort and paging, the dashboard and pipeline figures against data with known answers, the seed and its confirm question, and the 200 ms target for every API call. Each test gets a new database file, with today fixed at Nov 29, 2026.
- **Vitest** (beside the code in `frontend/src/`): money and date formatting, the deal form's probability and close date behavior, the table state kept in the address, and every page, opened through the app's routes against a fake API (`frontend/src/test/sampleData.ts`) and used as a person would. It runs in a US timezone, so a date that lands a day early shows up.
- **Playwright Test, in Google Chrome** (`e2e/`): each requirement from a user's point of view, including a keyboard-only pipeline move, an axe-core contrast check on every page, form and dialog, a check that no page asks for anything outside `127.0.0.1`, and the speed checks against a production build. Any console error or uncaught page error fails the test.

### Checks

`npm run check` runs these in order and stops at the first that fails. `npm run check:quick` runs the same without the end-to-end tests, and `npm run format` fixes the formatting.

1. **Formatting:** Prettier for the code and config files (not Markdown), and ruff format for Python. Both allow 120 characters a line.
2. **Lint:** ESLint with the recommended rules of ESLint, typescript-eslint, React Hooks and jsx-a11y, plus react-refresh's rule that a component file exports only components. Any warning fails it. Then ruff check with its default rules. Both fail a function with a cyclomatic complexity over 15.
3. **Types:** `tsc` for the frontend and ty for the backend, where a warning fails it too.
4. **Secrets:** gitleaks over every commit on every branch and over the files on disk (`scripts/check-secrets.mjs`). `.gitleaks.toml` lets `.env` through, because git ignores it. So that stays true, the check fails if git doesn't ignore `.env` or has ever stored it.
5. **Tests:** `npm test`, with the 80% coverage minimum above.

Course material in `course/` and `community_contributions/` is left out of formatting and lint, so updates from the course merge cleanly.

TypeScript 7 runs `tsc`. It has no JavaScript API yet, so the `typescript` package name points to TypeScript 6's compatibility package, which typescript-eslint uses, as Microsoft recommends. ESLint stays on version 9 because eslint-plugin-jsx-a11y doesn't support 10.

### Hooks

- **Before each commit**, a git hook run by lefthook (`lefthook.yml`, set up by `npm install`) formats the staged files with Prettier and ruff and stages the result. Then it lints the staged files with ESLint and ruff check, runs `tsc` and ty over the whole project, and runs gitleaks over the staged changes, failing too if `.env` is staged. It stops at the first that fails. It leaves out the tests, and takes about 20 to 30 seconds.
- **Claude Code** has two hooks, set in `.claude/settings.json` with their scripts in `.claude/hooks/`:
  - When Claude finishes a turn, `npm run check:quick` runs. If it fails, Claude carries on with the end of the output, to fix it. That happens once in a row: the next time Claude finishes, it stops whatever the result. If no file has changed since the last run that passed, the checks don't run again.
  - Claude can't change `.env`. Edit and Write are blocked on any file named `.env`, and so is any Bash or PowerShell command that names `.env`, whatever it does with it.

### CI

On every push to any branch, GitHub Actions runs `.github/workflows/ci.yml`: one job, named `check`, on Ubuntu. It uses no secrets and can only read the repo.

1. It checks out every branch with all its history, installs gitleaks 8.30.1 after checking its SHA-256, and runs `scripts/check-secrets.mjs` before installing anything else. So a leaked secret, in any commit on any branch, fails the run straight away.
2. It installs Node 24 and the latest uv, then the packages with `npm ci` and `uv sync --locked`, which fail if `package-lock.json` or `uv.lock` is out of date.
3. It runs `npm run check`, with the end-to-end tests in the Google Chrome already on GitHub's runner.
4. If the run fails, it uploads Playwright's HTML report as `playwright-report`, with the traces and screenshots of the tests that failed. Playwright writes that report to `tmp/playwright-report/` only when `CI` is set, as it is on GitHub.
