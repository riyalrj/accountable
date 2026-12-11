# Spec: Accountable

This file describes Accountable as it is today: the problem it solves, what it does and how it's built. Read it before anything else.

- **It's the authority on what the product does.** Where the code and this spec disagree, one of them is wrong, and the change that finds it fixes it.
- **Each change keeps it current.** A change's intent and plan sit in `docs/changes/<branch name>/`. The change updates this spec on its branch, so once it merges, the spec describes the product with that change in it.
- **It follows** `docs/TECH_STACK.md` and the brand skill (`.claude/skills/brand`). The brand takes priority over any general design guidance.
- **Numbers stay put.** Code and tests refer to the requirement IDs (R-...), the numbered design decisions and the section numbers below. A new item takes the next free number, and a removed item's number isn't reused.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it's a complete sales CRM for one person, running on their own computer, that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

**Who uses it:** one salesperson at a small B2B software company, on their own computer every day. The rest of the sales team joins later. No other systems are connected.

**Five sections:**

- **Dashboard**, the landing page: how sales are going at a glance. Revenue and deals won over the last 12 months, the open pipeline and its expected revenue, a sales funnel, recent activity, and the follow-ups that are due or overdue.
- **Organizations:** the companies we do business with, each with its contacts and deals.
- **Contacts:** the people we deal with, from leads to customers, each with their organization and a timeline of everything that has happened with them.
- **Deals:** the potential sales, with their stage, value and close date, each with its details and timeline. Late deals stand out.
- **Pipeline:** the deals as cards on a board, one column per stage, moved by dragging, by keyboard or from a menu.

**Four kinds of record:** organizations, contacts, deals and activities (notes, calls and emails, with optional follow-ups). Stage changes, and contacts becoming customers, are recorded by themselves. Section 2.1 has the details.

**Light and dark mode:** a toggle at the foot of the sidebar switches every page between the two. Light is the default, and the browser remembers the choice.

## Design decisions

These choices shape the rest of the spec. Code and tests refer to them by number.

1. **Two brand colors fail WCAG AA with their own text color.** Cerulean `#118AB2` with white text is 3.96:1 and Raspberry `#EF476F` with white text is 3.62:1. Normal text needs 4.5:1. All five accent colors also fail as text on the light background.
   *Decision:* keep the brand colors for fills, dots, chart marks and large text. Where small white text sits on them (buttons, the Late tag), use darker shades: Cerulean `#0F7799` (5.10:1) and Raspberry `#C43A5B` (5.12:1). Colored text on light backgrounds uses the dark shades in section 3.8.

2. **Six pipeline stages, five brand colors.** The brand orders Sea Green, Marigold, Coral, Cerulean, Raspberry for things side by side, and Raspberry is also the alert color.
   *Decision:* New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost Sea Mist (grey). Raspberry is kept for alerts only: late deals and overdue follow-ups.

3. **The Won and Lost columns would grow forever.** With a few thousand deals, these two columns could hold thousands of cards, and dragging over that many cards gets slow.
   *Decision:* the Won and Lost columns show deals closed in the last 90 days. The column footer says how many older deals there are and links to the Deals table filtered to that stage, which is why the Deals table has a stage filter. The four open columns show every deal.

4. **A funnel can show two things:** the value sitting in each stage now, or the value that ever got as far as each stage.
   *Decision:* the second, which is what a funnel usually shows. It covers deals created in the last 12 months. A deal counts at every stage up to the furthest one it reached, so a deal in Negotiation counts at New, Qualified, Proposal and Negotiation. For a lost deal, the furthest stage comes from its stage history. The funnel shows the conversion between each step.

5. **Starting the app has prerequisites.** Node.js 24 or later and uv must already be installed, and the packages must be installed before the app can start.
   *Decision:* `npm run dev` installs whatever is missing on its first run (npm packages and the Python environment), using a small Node script with no dependencies of its own. After installing Node.js and uv, `npm run dev` is the only command. The first run needs an internet connection, and later runs don't.

6. **Deals with no organization.** A deal needs an organization when it's added, but deleting an organization leaves its deals with none.
   *Decision:* the organization is required when adding a deal. When editing, it can't be cleared, but a deal that already has no organization can be saved without choosing one. Its form and pages show "No organization" until one is chosen.

7. **Changing the stage from the edit form.** Moving a deal to Won or Lost sets its close date to today, and the date can be edited afterwards (R-DEAL-4).
   *Decision:* in the deal form, choosing a new stage fills in that stage's probability and, for Won or Lost, today's date. You can change either before saving, so last week's win can be logged in one step. Dragging on the pipeline and the Move menu always use the stage's probability and today's date.

8. **Close date is required.** Late deals depend on it.
   *Decision:* required. A new deal defaults to 30 days from today. A deal is late when its stage is open (New to Negotiation) and its close date is before today.

9. **Money and its currency.** The brand says money is always shown with its currency. The app has one currency.
   *Decision:* show amounts as `$45,000`. Form labels and table headings say "Value (USD)".

10. **What a contact's timeline holds.** What happens with a contact includes the activities on their deals as well as the ones logged on them.
    *Decision:* the contact's timeline shows their own activities, the activities on deals where they're the main contact, and the "became a customer" entry. Stage changes stay on the deal's timeline. Activities on a deal show on the timeline of whoever is the deal's main contact now.

11. **Remembering light or dark mode.** The choice could be kept in the browser or in the database.
    *Decision:* in the browser's `localStorage`, under `accountable-theme` (`light` or `dark`). A short script in `index.html` reads it before the page is drawn, so a dark page never flashes light first, and the server doesn't change. `styles.css` is linked from `index.html` rather than imported by the app's JavaScript, so the first paint waits for the colors instead of showing a blank white page. The choice doesn't follow the user to another browser or computer. The device's own light or dark setting is ignored: the app opens in light mode until the toggle is used.

12. **Midnight in dark mode.** Midnight is the Won stage and the page band. On the black panels of dark mode, Midnight is only 1.7:1 against the panel, so Won's dots, column heading and tags would almost disappear.
    *Decision:* the band stays Midnight in both modes, with the same white and Sea Mist text on it. In dark mode, Won takes Sea Mist (Midnight text on it, 8.3:1) and Lost takes slate `#52707A` (white text on it, 5.3:1). So in both modes Won stands out most from the panel and Lost the least. Stage names always sit beside their colors (R-A11Y-4), so Sea Mist meaning Lost in light mode and Won in dark mode never relies on color alone.

13. **Colors with more than one job.** In light mode, Midnight is the body text, the band, and the text on Sea Green, Marigold and Coral fills. `cerulean-strong` and `raspberry-strong` are fills behind white text and also colored text. In dark mode those jobs need different colors: body text turns Sea Mist while the band stays Midnight, and colored text gets lighter while fills behind white text stay the same.
    *Decision:* one token per job, each with a light and a dark value (section 3.8): `ink` for text, `band` for the band, `on-accent` for text on bright fills, `cerulean-text` and `raspberry-text` for colored text, and `focus` for focus rings. Each new token's light value is the color that job uses today, so light mode looks exactly as it did before dark mode.

## 1. Scope

**What Accountable does today:** the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four kinds of record, activities and follow-ups, automatic timeline entries, the delete rules, sample data, one command to run and one to reset, keyboard access throughout, and a light and a dark mode. One person on one computer, laptop or desktop screen, US dollars.

**What it doesn't do yet:** sign-in, user accounts or several users sharing the data; a record of who did what; use from anywhere but the computer it runs on; following the device's light or dark setting, or remembering the mode across browsers; a phone layout; AI features; email, calendar or phone integrations; other currencies; reports beyond the dashboard; tags or custom fields; changing the stages; import or export.

**Ready for later:** Supabase will provide sign-in and the database, and the app will be deployed to Render. The API is plain JSON and the database code uses portable SQLAlchemy Core (no SQLite-only features), so the move to Supabase's Postgres is a change of connection. For the same reason, monthly figures are grouped in Python, not with SQLite date functions, and text sorts use `lower()` and put empty values last explicitly, since SQLite and Postgres differ on both.

## 2. Requirements

Code, tests and each change's plan refer to these IDs.

### 2.1 Records

| ID | Requirement |
|---|---|
| R-ORG-1 | An organization has a name (required), website, industry and notes. |
| R-CON-1 | A contact has a name (required), email, phone, job title, an optional organization and a status: Lead, Qualified or Customer. New contacts default to Lead. A lead is a contact with the Lead status, so there's no separate list of leads. |
| R-DEAL-1 | A deal has a name (required), an organization (required when added, see decision 6), an optional main contact, a stage, a value in whole US dollars (0 or more), a probability of close (0 to 100) and a close date (required, see decision 8). |
| R-DEAL-2 | Stages, in order: New, Qualified, Proposal, Negotiation, Won, Lost. The first four are open. Usual probabilities: 10, 25, 50, 75, 100, 0. |
| R-DEAL-3 | When a deal's stage changes, its probability becomes the new stage's usual figure unless a probability is given with the change. A probability set by hand stays until the stage changes. |
| R-DEAL-4 | When a deal moves to Won or Lost, its close date becomes today unless a close date is given with the change. It can be edited afterwards. |
| R-DEAL-5 | When a deal reaches Won (by moving or by being added at Won) and its main contact isn't a customer, the contact becomes a customer and an entry is added to their timeline: "Became a customer when *deal name* was won". Moving the deal out of Won later changes nothing on the contact. |
| R-DEAL-6 | Every change of stage adds an entry to the deal's timeline: "Moved from Proposal to Negotiation". It also shows in the dashboard's recent activity. Adding a deal is not a stage change. |
| R-DEAL-7 | A deal is late when its stage is open and its close date is before today. Late deals stand out in the Deals table and on their pipeline card. |
| R-ACT-1 | An activity has a type (Note, Call or Email), the contact **or** the deal it relates to (exactly one), a description (required), when it happened (date and time, default now), an optional follow-up date and a done flag. The done flag only applies when there's a follow-up date. |
| R-ACT-2 | Activities can be logged from any contact or deal page, and edited and deleted from the timeline. |

### 2.2 Tables (Organizations, Contacts, Deals)

| ID | Requirement |
|---|---|
| R-TAB-1 | Every table has a search box, sortable column headings (click to sort, click again to reverse), a "New ..." button, and Edit and Delete buttons on each row. |
| R-TAB-2 | Tables page through results, 25 rows by default (25, 50 or 100), showing "1-25 of 2,431". |
| R-TAB-3 | Search is case-insensitive and matches anywhere in the text. Organizations: name, industry, website. Contacts: name, email, phone, job title, organization name. Deals: name, organization name, main contact name. |
| R-TAB-4 | Search, sort, page and filter are kept in the address, so a refresh or the Back button returns to the same view. |
| R-TAB-5 | The record's name in each row links to its page. |
| R-TAB-6 | Contacts can be filtered by status: All, Leads, Qualified, Customers, each with its count. |
| R-TAB-7 | Deals can be filtered to one stage (decision 3) or to late deals (the dashboard's alert link, section 3.7). |

### 2.3 Record pages

| ID | Requirement |
|---|---|
| R-PAGE-1 | **Organization page:** its details, its contacts and its deals, with buttons to add a contact or a deal already linked to it, and Edit and Delete. |
| R-PAGE-2 | **Contact page:** details, status, organization (or "No organization"), the deals where they're the main contact, and their timeline with a form to log an activity. |
| R-PAGE-3 | **Deal page:** details, stage, value, probability, expected revenue, close date (with a Late tag if late), organization and main contact, and its timeline with a form to log an activity. |
| R-PAGE-4 | Timelines show newest first and load 50 entries at a time with a "Show older" button. |
| R-PAGE-5 | A link to a record that no longer exists shows "This deal doesn't exist. It may have been deleted." with a link back to the list. An address that matches no page shows "Page not found" with a link to the dashboard. |

### 2.4 Deleting

| ID | Requirement |
|---|---|
| R-DEL-1 | Deleting always asks first, names the record, says what happens to linked records with their counts, and says it can't be undone. Cancel has focus when the dialog opens. |
| R-DEL-2 | Deleting an organization keeps its contacts and deals and leaves them with no organization. |
| R-DEL-3 | Deleting a contact keeps the deals where they were the main contact, with no main contact. The contact's own activities and timeline entries are deleted. |
| R-DEL-4 | Deleting a deal deletes its activities and its stage-change entries. A "became a customer" entry on a contact's timeline stays and keeps the deal's name as text. |

Dialog text, for example:

- *Delete Northwind Logistics?* Its 4 contacts and 3 deals will be kept, with no organization. This can't be undone.
- *Delete Priya Shah?* The 12 activities logged on this contact will be deleted. The 2 deals where Priya Shah is the main contact will be kept, with no main contact. This can't be undone.
- *Delete Northwind renewal?* Its 5 activities and 3 stage changes will be deleted too. This can't be undone.

### 2.5 Pipeline

| ID | Requirement |
|---|---|
| R-PIPE-1 | One column per stage, in stage order. Cards show the deal name, organization, main contact, value, probability and close date. A late card shows a Late tag and its close date in Raspberry. |
| R-PIPE-2 | Dragging a card to another column changes its stage (with R-DEAL-3 to R-DEAL-6). Dragging within a column changes its place. A card can be dropped anywhere in a column and stays exactly there, including after a refresh. |
| R-PIPE-3 | The board header shows the total value, expected revenue and count of the open deals. Each column header shows its own count, total value and expected revenue. All figures change the moment a card is dropped, before the server replies. |
| R-PIPE-4 | Each column has an "Add deal" button that opens the deal form with that stage chosen. A new deal goes to the top of its column. A deal whose stage is changed from its form also goes to the top of the new column. |
| R-PIPE-5 | Every card can be moved without dragging, through its actions menu: Move to (each stage), Move up, Move down, Move to top. Keyboard dragging also works (section 3.9). |
| R-PIPE-6 | Won and Lost columns show deals closed in the last 90 days (decision 3). Their footer links to the older ones: "See 12 older deals". |
| R-PIPE-7 | If saving a move fails, the card goes back and a message says "Couldn't move the deal. Try again." |

### 2.6 Dashboard

| ID | Requirement |
|---|---|
| R-DASH-1 | Headline figures: open pipeline (value and count), expected revenue of the open pipeline, revenue won this month (and deal count), win rate over the last 12 months. |
| R-DASH-2 | A line chart of revenue won per month and a bar chart of deals won per month, over the last 12 calendar months including this one. |
| R-DASH-3 | A pipeline visual: open value by stage, with each stage's count, value and expected revenue. |
| R-DASH-4 | A funnel of the value that reached each stage (decision 4). |
| R-DASH-5 | Recent activity: the 10 newest entries across activities, stage changes and "became a customer" entries, each linking to its record. |
| R-DASH-6 | Follow-ups: not done, grouped as Overdue, Today and Next 7 days, oldest first, with a count of later ones. Each can be marked done in place, and then leaves the list. |
| R-DASH-7 | The figures match the data and update after any change, such as a deal marked won or a new follow-up, the next time the dashboard is shown. |

The calculations are defined in section 3.6.

### 2.7 Sample data, running and keeping data

| ID | Requirement |
|---|---|
| R-RUN-1 | `npm run dev` starts the backend and frontend together on Mac, Linux and Windows, installs anything missing first (decision 5) and prints the address to open. |
| R-RUN-2 | The app works with no internet connection. Fonts are bundled, nothing loads from a CDN. |
| R-RUN-3 | Every change is saved to the database when it's made and survives a refresh and a restart. |
| R-RUN-4 | When the database doesn't exist yet, the backend creates it and loads the sample data. |
| R-RUN-5 | `npm run seed` replaces all data with fresh sample data. It works while the app is running; the browser shows the new data after a refresh. |
| R-RUN-6 | Sample data is realistic, covers every screen and state (section 3.10), and its dates are relative to the day it's loaded. |
| R-RUN-7 | Tests use a database of their own and never touch the user's data. |

### 2.8 Speed and access

| ID | Requirement |
|---|---|
| R-PERF-1 | With 3,000 organizations, 6,000 contacts, 5,000 deals and 50,000 activities, table search, sort and paging respond in under 100 ms at the API and update the screen in under 300 ms from the last keystroke. |
| R-PERF-2 | At that size the pipeline stays usable: about 1,000 open cards across four columns, with drag and drop that keeps up with the pointer. |
| R-A11Y-1 | Everything can be done by keyboard. Focus is always visible and never trapped, except inside an open dialog. |
| R-A11Y-2 | Text meets WCAG AA contrast (4.5:1, or 3:1 for large text), in light and dark mode. |
| R-A11Y-3 | Icon-only buttons have labels that name the record, for example "Edit Northwind Logistics". Sortable headings announce their sort order. |
| R-A11Y-4 | Charts have a text summary for screen readers and never rely on color alone: values are labeled or in the tooltip and summary. |

### 2.9 Formats and wording

| ID | Requirement |
|---|---|
| R-FMT-1 | Dates: `Dec 8, 2026`. Date and time: `Dec 8, 2026, 2:30 PM`. Chart months: `Dec` with the year under January and the first month. |
| R-FMT-2 | Money: `$45,000`, whole dollars. Chart axes may shorten to `$250k` and `$1.2M`. Percentages: `75%`. |
| R-FMT-3 | Wording follows the brand: plain business English, short labels, no jargon, no exclamation marks. |
| R-FMT-4 | "Today" is the computer's local date. Times are shown in local time. |

### 2.10 Light and dark mode

| ID | Requirement |
|---|---|
| R-MODE-1 | Every page has a "Dark mode" toggle at the foot of the sidebar. It switches the whole app between light and dark mode at once, without reloading the page. |
| R-MODE-2 | Light mode is the default. The choice is remembered in this browser and survives a refresh and a restart, and the page opens in the chosen mode without showing the other one first (decision 11). If the browser won't store it, the app opens in light mode and the toggle still works until the page is reloaded. |
| R-MODE-3 | Everything follows the mode: the sidebar, bands, panels, tables, forms and their date pickers, dialogs, menus, pickers, toasts, the server banner and the charts. |
| R-MODE-4 | Dark mode meets the same contrast and chart rules as light mode (R-A11Y-2, R-A11Y-4). |

## 3. Design

### 3.1 Architecture

```
Browser (React, Vite dev server :5173)
   |  /api/* proxied
   v
FastAPI (uvicorn :8000)  ->  SQLAlchemy Core  ->  SQLite file data/accountable.db
```

- `frontend/`: React + TypeScript + Vite, an npm workspace.
- `backend/`: FastAPI app, database tables, business rules, sample data. `pyproject.toml` and `uv.lock` at the repo root.
- `e2e/`: Playwright Test against the installed Google Chrome.
- `scripts/`: small Node scripts used by the npm commands (dependency check, starting both servers, starting the test servers).
- `data/`: the SQLite file, git-ignored.
- `docs/`: this spec, the stack, the status, the review policy, the mockups, and a folder per change in `docs/changes/`.

Both servers listen on `127.0.0.1` only, and the Vite proxy targets `127.0.0.1`.

The server owns every business rule (stage defaults, close dates, positions, customer conversion, delete effects, late flags, dashboard figures). The frontend repeats only what it needs to show a move instantly (the pipeline totals and the new probability), and the server's reply replaces it.

### 3.2 Libraries

The libraries, with the reason for each, are listed in `docs/TECH_STACK.md`. In short: React Router, TanStack Query, TanStack Table, TanStack Virtual (long pipeline columns), dnd-kit, Recharts (the revenue and deals-won charts), Radix UI, cmdk, React Hook Form with Zod, Tailwind CSS 4, Sonner, Lucide, date-fns and Fontsource on the frontend; FastAPI, Pydantic, SQLAlchemy Core and uvicorn on the backend.

### 3.3 Data model

All tables have `id` (integer primary key), `created_at` and `updated_at` (UTC). The backend creates any missing tables when it starts. There are no migrations yet; they come with the move to Postgres.

**Connections.** Every SQLite connection switches on foreign keys (`PRAGMA foreign_keys = ON`, because SQLite ignores them otherwise and the delete rules depend on them), uses WAL and waits up to 5 seconds for a lock. Writes start with `BEGIN IMMEDIATE`, so a second writer waits its turn. These settings live only in the connection hook in `backend/db.py`.

**Dates and times.** Close dates and follow-up dates are stored and sent as `YYYY-MM-DD` and read as local dates. Times (`occurred_at`, `changed_at`, `created_at`, `updated_at`) are stored as UTC without a zone and sent with a `Z`. `backend/clock.py` is the one place the server asks for today or now, so tests can fix it.

**organizations**

| Column | Type | Notes |
|---|---|---|
| name | text, required | max 200, indexed |
| website | text | optional, stored as typed, shown as a link |
| industry | text | optional, free text with suggestions from existing values |
| notes | text | optional, max 5,000 |

**contacts**

| Column | Type | Notes |
|---|---|---|
| name | text, required | indexed |
| email, phone, job_title | text | optional; email checked for format |
| organization_id | FK organizations | nullable, ON DELETE SET NULL, indexed |
| status | text | `lead`, `qualified`, `customer`; indexed |

**deals**

| Column | Type | Notes |
|---|---|---|
| name | text, required | indexed |
| organization_id | FK organizations | nullable in the table (for R-DEL-2), required by the API on create; ON DELETE SET NULL |
| contact_id | FK contacts | nullable, ON DELETE SET NULL |
| stage | text | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| value | integer | whole US dollars, 0 to 100,000,000 |
| probability | integer | 0 to 100 |
| close_date | date | required |
| position | real | order within the stage column, lower is higher up |

Indexes: `(stage, position)`, `close_date`, `organization_id`, `contact_id`.

**activities**

| Column | Type | Notes |
|---|---|---|
| type | text | `note`, `call`, `email` |
| contact_id | FK contacts | ON DELETE CASCADE |
| deal_id | FK deals | ON DELETE CASCADE |
| description | text, required | max 5,000 |
| occurred_at | datetime | when it happened |
| follow_up_date | date | nullable |
| done | boolean | default false |

A check constraint makes exactly one of `contact_id` and `deal_id` set. Indexes: `contact_id`, `deal_id`, `(done, follow_up_date)`, `occurred_at`.

**stage_changes**: `deal_id` (FK, ON DELETE CASCADE), `from_stage`, `to_stage`, `changed_at`. Indexes: `deal_id`, `changed_at`.

**status_changes**: `contact_id` (FK, ON DELETE CASCADE), `from_status`, `to_status`, `deal_id` (FK, ON DELETE SET NULL), `deal_name` (text, kept if the deal goes), `changed_at`. Only the automatic change to Customer is recorded (R-DEAL-5).

Contacts have one name field, so sorting by name sorts by first name.

### 3.4 Server rules

All of these run in one database transaction per request.

- **Add a deal:** organization required (error "Choose an organization"). Probability defaults to the stage's figure. Close date defaults to today for Won or Lost, otherwise 30 days from today. Position goes to the top of its column (lowest position minus 1). Added at Won, R-DEAL-5 applies.
- **Edit a deal** (`PATCH`, only the fields sent): if the stage changes, record a stage change, apply the stage's probability and (for Won or Lost) today's date to any of those fields the request didn't include, move the deal to the top of the new column, and apply R-DEAL-5 for Won. The organization can't be set to empty if it has one (decision 6).
- **Move a deal** (`POST /api/deals/{id}/move` with `stage` and `before_id`): `before_id` is the card it's dropped above, or null for the bottom of the column. The new position is halfway between `before_id` and the card above it. If the gap gets too small (under 1e-6), the column is renumbered 1, 2, 3 and so on first. A move to another stage applies the stage rules above with the stage's probability and today's date. Hidden cards in Won and Lost keep their positions.
- **Customer conversion:** only when the main contact exists and isn't already a customer.
- **Late:** the API returns `is_late` on every deal so sorting, the table and the board agree.
- **Search:** SQLAlchemy `icontains` (`%term%`, with `%` and `_` in the term escaped), which works on SQLite and Postgres. A few thousand rows scan in well under the 100 ms budget.
- **Sorting:** only the listed columns are accepted. Text sorts ignore case, empty values sort last, and the id breaks ties so paging is stable.

### 3.5 API

JSON under `/api`. Lists return `{ "items": [...], "total": n }`. Validation errors return 422 with a message per field, shown next to the field in the form. Missing records return 404.

| Method and path | Purpose |
|---|---|
| `GET /api/organizations?q&sort&dir&page&size` | Table: name, industry, website, contact count, open deal count, open value |
| `POST /api/organizations` | Add |
| `GET /api/organizations/{id}` | Page: details, contacts, deals |
| `PATCH /api/organizations/{id}` | Edit |
| `DELETE /api/organizations/{id}` | Delete (R-DEL-2) |
| `GET /api/organizations/{id}/delete-impact` | Counts for the dialog |
| `GET /api/organizations/options?q` | Up to 20 matches for pickers |
| `GET /api/industries` | Existing industries, for suggestions |
| `GET /api/contacts?q&status&sort&dir&page&size` | Table, plus counts per status for the filter |
| `POST`, `GET`, `PATCH`, `DELETE /api/contacts/{id}`, `GET .../delete-impact` | As for organizations |
| `GET /api/contacts/options?q&organization_id` | Picker; that organization's contacts first |
| `GET /api/contacts/{id}/timeline?offset&limit` | Timeline (decision 10) |
| `GET /api/deals?q&stage&late&sort&dir&page&size` | Table. `stage` is one stage; `late=true` gives late deals only (R-TAB-7) |
| `POST`, `GET`, `PATCH`, `DELETE /api/deals/{id}`, `GET .../delete-impact` | As above |
| `POST /api/deals/{id}/move` | Pipeline move |
| `GET /api/deals/{id}/timeline?offset&limit` | Activities and stage changes |
| `GET /api/pipeline` | Columns with cards, and the count of hidden older Won and Lost deals |
| `POST /api/activities`, `GET`, `PATCH`, `DELETE /api/activities/{id}` | Activities, including marking done |
| `GET /api/dashboard` | Everything the dashboard shows, in one call |
| `GET /api/health` | For the test runner to know the server is up |

Fixed paths such as `/options` and `/delete-impact` are declared before `/{id}`, so they aren't read as an id.

Sortable columns: organizations `name, industry, website, contacts, open_deals, open_value`; contacts `name, status, organization, job_title, email, phone`; deals `name, organization, contact, stage, value, probability, close_date`. Defaults: name A to Z for organizations and contacts, close date newest first for deals. Stage sorts in stage order.

### 3.6 Dashboard figures

- **The 12 months:** this calendar month and the 11 before it, in local time.
- **Revenue won per month:** sum of `value` of Won deals whose close date falls in the month. **Deals won per month:** their count.
- **Open pipeline:** deals in New to Negotiation: count, total value, and expected revenue = sum of `value * probability / 100`, rounded to the dollar.
- **Pipeline by stage:** the same three figures per open stage.
- **Won this month:** revenue and count of Won deals closed this month.
- **Win rate:** Won / (Won + Lost) by count, for deals closed in the 12 months. Shows "No closed deals yet" when both are zero.
- **Funnel:** for deals created in the 12 months, the furthest stage reached is the highest of the current stage (unless Lost) and every `from_stage` and `to_stage` in its stage history (Lost excluded). Each step from New to Won shows the total value of deals whose furthest stage is at or past it, and the percentage that carried on to the next step.
- **Follow-ups:** activities with a follow-up date, not done, due on or before today + 7 days, oldest first. Overdue is before today.
- **Recent activity:** the 10 newest of activities that have happened (`occurred_at` up to now), stage changes and status changes.

### 3.7 Screens

**Layout.** The look follows mockup C, and its dark version in dark mode (section 3.11). A fixed rail on the left, 100 px wide and in the panel color, holds the wordmark and the five sections, each an icon above its name, with the mode toggle at its foot. The current section is filled in Midnight with white text and a Sea Green icon, in both modes. Every page starts with a Midnight band holding its title and main action (on record pages: the name, its tags, Edit and Delete). Below the band, the content sits on the page background in panels. Designed for 1280 to 1920 px wide, and still works at 1024 px: no page scrolls sideways at 1024 px or wider, and only the pipeline board scrolls sideways, inside itself, when its columns don't fit.

**Mode toggle.** At the foot of the rail, kept at the bottom of the window, in the same icon-above-name style as the sections: a moon icon above "Dark mode". In a window too short for the whole rail (about 530 px, such as a laptop zoomed to 150%), the rail runs on below the window instead, and its foot is reached by scrolling to the end of the page. It's a toggle button (`aria-pressed`), so a screen reader hears "Dark mode, toggle button, pressed" when dark mode is on, and the moon turns Sea Green. A click, Enter or Space switches the mode at once (R-MODE-1).

**Dashboard**, from the top:

1. The Midnight band:
   - the greeting in Instrument Serif;
   - the weekday and date;
   - two alert links with Raspberry dots. "4 follow-ups are overdue" jumps to the Follow-ups panel. "4 deals are past their close date" opens the Deals table filtered to late deals (R-TAB-7). Each link is hidden when its count is zero;
   - the "New deal" button;
   - the four headline figures (R-DASH-1) in JetBrains Mono. Won this month is shown in Sea Green, and the win rate has a meter.
2. Open pipeline by stage next to the funnel:
   - Open pipeline by stage: a segmented bar, then a table with each stage's deals, value, expected revenue and share, and a total.
   - The funnel: centered bars, with "78% carried on" between steps.
3. Revenue won (line chart, with the 12-month total) next to Deals won (column chart, with the 12-month count).
4. Follow-ups next to Recent activity. Recent activity shows its icons in tinted squares. A stage change is tinted with the new stage's color, and "became a customer" with Sea Green.

Chart tooltips give the full figures, for example "Nov 2026: $245,000 from 4 deals". The current month is marked "so far".

**Tables.**
- Toolbar with search on the left and the "New ..." button on the right. The Contacts status filter sits beside the search as a segmented control.
- Money and percentages are right-aligned in JetBrains Mono. Row Edit and Delete are always-visible icon buttons.
- Below 1280 px, cells use 8 px padding, and emails and websites wrap after the `@` or before a dot, so no table scrolls sideways.
- Empty results say "No deals match 'acme'." with a "Clear search" button. A table with no records at all says "No deals yet." If the list can't load, it says "Couldn't load the deals. Check that the server is running."
- While a new page loads, the old rows stay in place (no flashing empty table), and the next page starts loading as soon as the search, sort or page changes.
- Rows are memoized, and each row's Edit and Delete dialogs build their form only when opened, which keeps search and sort within R-PERF-1.

**Forms** open in a dialog. Required fields are marked. Enter saves, Escape cancels. On success, a toast ("Deal saved.") and the list or page refreshes.

**Pickers.** Organization and contact fields are search-as-you-type pickers. After typing, the first match is highlighted, so Enter picks it; Enter pressed before the results for the typed text arrive waits for them, then picks the first match. While results load, the list is dimmed and marked busy. The deal form's contact picker lists the chosen organization's contacts first, then others.

**Record pages.** A Midnight band with the name, the key facts as tags (status or stage, Late), and Edit and Delete. Below, two columns: details and linked records on one side, the timeline on the other. The timeline starts with the "Log activity" form: type as a three-way toggle, description, when (defaults to now), and an optional follow-up date.

**Timeline entries** show an icon for the type (note, call, email, stage change, became a customer), a title line, the description, and the date and time. Activities on a deal, shown on a contact's timeline, say "On deal: *name*" with a link. Follow-ups show "Follow up by Dec 12, 2026", "Overdue since Dec 1, 2026" (Raspberry) or "Done", and a "Mark done" button. Activities have Edit and Delete; automatic entries have neither.

**Pipeline.**
- **Band:** a Midnight band holds the title, the open totals (R-PIPE-3), the "New deal" button, and a thin bar showing open value by stage.
- **Columns:** six side by side, scrolling sideways if needed. Each heading is a block filled with its stage color, showing the name and count. Negotiation uses `cerulean-strong`, so its white text passes. Below the heading come the total value and expected revenue ("Last 90 days" for Won and Lost), an "Add deal" button, then the cards. Won and Lost end with the "See 12 older deals" link when there are older ones (R-PIPE-6).
- **Long columns:** each column draws only the cards in view and six more either side, with padding standing in for the rest, and measures each card's real height (TanStack Virtual). Every card can still be reached by scrolling and by keyboard, and dropped anywhere. The browser's own find (Ctrl+F) only finds the cards that are drawn; the Deals table search covers that.
- **Cards:** panels on the page background. Each leads with the value and probability, then the deal name, organization and main contact, and ends with the close date and the actions button. A long organization name is cut short with "..." and never widens the column. The whole card can be focused and shows the focus ring.
- **Dragging:** a dragged card lifts with a shadow, and the drop position shows as a gap. The drop target is found by column first, then the closest card in that column.
- **Saving a move:** the board and its totals change at once. If the save fails, the board goes back to how it was, shows the message in R-PIPE-7 and reloads. The server's board replaces the one on screen only when no other move is waiting, so a slow reply can't undo a newer move.
- Selecting a card's name opens the deal.

**Not found and errors.** If the server can't be reached (no reply, or a 502, 503 or 504 from the Vite proxy), a banner says "Can't reach the Accountable server. Check that it's running." Failed saves show a toast with the reason and keep the form open.

### 3.8 Visual design

**Light and dark mode.** Every color is a token in `frontend/src/styles.css`, with a light value and a dark value. No component sets a color of its own: the charts, toasts and inline styles use the tokens too. Dark mode is `data-theme="dark"` on the `<html>` element, which swaps the token values and sets `color-scheme: dark`, so the browser's own controls (date and time pickers, checkboxes, scrollbars) turn dark as well. Dark mode uses the brand's dark surfaces: a `#04232E` page with black panels and cards.

**Colors.** Contrast ratios are for text on the surfaces it sits on. In dark mode, `raised` is the lowest of them.

*Surfaces*

| Token | Light | Dark | Use |
|---|---|---|---|
| `page` | `#F0F4F5` | `#04232E` | Page background, and quiet fills inside panels (quiet buttons, segmented controls, row hover) |
| `panel` | `#FFFFFF` | `#000000` | Panels, cards, dialogs, the rail, form fields |
| `raised` | `#FFFFFF` | `#0C3341` | Menus, picker lists, chart tooltips and toasts, which can open over a panel or a dialog. Also the chosen option of a segmented control, which would vanish on a black track in dark mode |
| `band` | `#073B4C` Midnight | `#073B4C` Midnight | The page band, the current section and the wordmark tile in the rail (decision 12) |
| `hover` | `#E3EAEC` | `#0E3A49` | Quiet buttons on hover |
| `overlay` | Midnight at 45% | Midnight at 85% | Behind dialogs |

*Text*

| Token | Light | Dark | Use |
|---|---|---|---|
| `ink` | `#073B4C` Midnight | `#CDD8DB` Sea Mist | Body text, headings. Light 12.1:1 on white. Dark 14.4:1 on black, 11.2:1 on page, 9.2:1 on `raised` |
| `ink-muted` | `#52707A` | `#94ABB2` | Secondary text. Light 5.3:1 on white, 4.8:1 on page. Dark 8.7:1 on black, 6.8:1 on page, 5.6:1 on `raised` |
| `mist` | `#CDD8DB` Sea Mist | `#CDD8DB` Sea Mist | Text on the band (8.3:1) |
| `white` | `#FFFFFF` | `#FFFFFF` | Text on the band, on `cerulean-strong` and `raspberry-strong` fills, and on the dark Lost heading |
| `on-accent` | `#073B4C` Midnight | `#073B4C` Midnight | Text on Sea Green, Marigold and Coral fills, such as primary buttons (6.4:1, 7.5:1, 5.1:1) |
| `control` | `#7A949C` | `#7A949C` | Field borders and the done circle. Light 3.2:1 on white, dark 6.5:1 on black |
| `focus` | `#0F7799` | `#06D6A0` Sea Green | Focus rings. Light 5.1:1 on white, dark 11.1:1 on black and 7.1:1 on `raised` |

*Brand fills, the same in both modes*

| Token | Value | Use |
|---|---|---|
| `sea-green` | `#06D6A0` | Primary buttons, New stage, chart series 1 |
| `marigold` | `#FFC145` | Qualified stage, chart series 2 |
| `coral` | `#F78C6B` | Proposal stage, chart series 3 |
| `cerulean` | `#118AB2` | Negotiation stage, information, chart series 4 |
| `raspberry` | `#EF476F` | Alerts: Late, Overdue |
| `cerulean-strong` | `#0F7799` | Cerulean behind white text (5.1:1) |
| `raspberry-strong` | `#C43A5B` | Raspberry behind white text: delete buttons, the Late tag, the server banner (5.1:1) |
| `sea-green-hover` | `#05C493` | Primary buttons on hover |
| `raspberry-hover` | `#AD3150` | Delete buttons on hover |

*Colored text*

| Token | Light | Dark | Dark contrast (black, page, `raised`) |
|---|---|---|---|
| `sea-green-text` | `#047D5E` | `#51E2BD` | 13.0, 10.1, 8.3 |
| `marigold-text` | `#8A6825` | `#FFD47D` | 15.0, 11.7, 9.6 |
| `coral-text` | `#A15B46` | `#F9AF97` | 11.6, 9.0, 7.4 |
| `cerulean-text` | `#0F7799` | `#64B3CD` | 8.9, 6.9, 5.7 |
| `raspberry-text` | `#C43A5B` | `#F587A1` | 8.9, 6.9, 5.7 |

In light mode the `-text` shades are darker versions of the brand colors, made to pass 4.5:1 on both white and the page background (decision 1). In dark mode they're lighter versions, as the brand asks, and pass 4.5:1 on black, the page and `raised`.

*Charts*

| Token | Light | Dark | Use |
|---|---|---|---|
| `grid` | `#E3EAEC` | `#173540` | Chart grid lines |
| `track` | `#E6ECEE` | `#173540` | The empty part of bars and meters on a panel |
| `cursor` | `#CDD8DB` | `#52707A` | The line that follows the pointer on the revenue chart |
| `chart-hover` | Midnight at 4% | Sea Mist at 6% | The column under the pointer on the deals-won chart |

*On the band, the same in both modes, since the band stays Midnight*

| Token | Value | Use |
|---|---|---|
| `band-wash` | White at 10% | Quiet buttons on the band (`.btn-on-dark`) |
| `band-wash-hover` | White at 18% | The same on hover |
| `band-track` | White at 15% | The empty part of the bar in the pipeline band |

*Shadows*

The shadows are tokens too: soft and Midnight-tinted in light mode, black and stronger in dark mode.

| Token | Light | Dark | Use |
|---|---|---|---|
| `shadow-panel` | `0 1px 2px` Midnight 4%, `0 12px 30px -20px` Midnight 22% | `0 1px 2px` black 30%, `0 12px 30px -20px` black 60% | Panels and dialogs |
| `shadow-card` | `0 1px 2px` Midnight 6%, `0 6px 14px -8px` Midnight 16% | `0 1px 2px` black 35%, `0 6px 14px -8px` black 50% | Pipeline cards |
| `shadow-lifted` | `0 18px 40px -12px` Midnight 35%, `0 2px 6px` Midnight 12% | `0 18px 40px -12px` black 70%, `0 2px 6px` black 50% | A card being dragged |
| `shadow-pop` | `0 8px 28px` Midnight 18%, `0 1px 3px` Midnight 12% | `0 8px 28px` black 50%, `0 1px 3px` black 40% | Menus, picker lists, chart tooltips, toasts and the skip link |
| `shadow-segment` | `0 1px 3px` Midnight 15% | `0 1px 3px` black 50% | The chosen option of a segmented control |

Coral and Marigold sit close together for normal vision, and Marigold is lighter than a chart palette would usually allow. They're the brand's colors, so they stay, and every colored mark has its name or figures beside it in text.

**Stages and statuses.** Stages as in decision 2. Each stage's color and the text that sits on it are tokens (`stage-won` and `on-stage-won`, and so on). Only Won and Lost change in dark mode (decision 12):

| Stage | Light: fill, text on it | Dark: fill, text on it |
|---|---|---|
| New | Sea Green, Midnight | the same |
| Qualified | Marigold, Midnight | the same |
| Proposal | Coral, Midnight | the same |
| Negotiation | Cerulean (`cerulean-strong` behind text), white | the same |
| Won | Midnight, white | Sea Mist, Midnight (8.3:1) |
| Lost | Sea Mist, Midnight | slate `#52707A`, white (5.3:1) |

Contact status, in both modes: Lead Coral, Qualified Marigold, Customer Sea Green.

Tags mix a tint of their color into the panel color, with a solid dot of the full color: 15% on white with Midnight text in light mode, and 25% on black with Sea Mist text in dark mode (8.3:1 or more for every stage and status). So they pass contrast whatever the color. The tinted icon squares in Recent activity and on timelines mix their color in the same way: 22% on white, and 30% on black. The amounts are tokens too, `tint-tag` and `tint-icon`. The Late tag is `raspberry-strong` with white text in both modes.

**Type.** Instrument Sans for everything (page titles 28 px semibold, panel titles 18 px semibold, body 14 to 15 px, nothing under 12 px). Instrument Serif only for the dashboard greeting (56 px). JetBrains Mono with tabular figures for money, counts and percentages. Text keeps a line height of 1.45 at every size.

**Surfaces.**
- Panels (white, or black in dark mode) with 16 px corners, no outline, and a soft shadow. Cards have 12 px corners. In dark mode the shadows barely show, so panels stand apart from the page by their color.
- The Midnight band at the top of each page has 18 px corners, in both modes. Text on it is white or Sea Mist, and focus rings on it are Sea Green.
- The sidebar is a rail in the panel color on the page background.
- Menus, picker lists, chart tooltips and toasts use `raised`, so in dark mode they stand apart from a black panel or dialog they open over. Dialogs are panels over the `overlay`.
- No borders on one edge of a panel, and no line across the top of the page.
- Table rows are separated by a light hover and spacing, not by divider lines.
- Flat color fills. Gradients only if a chart needs one, and sparingly.

**Charts.**
- The revenue and deals-won charts use Recharts. The funnel, the stage bar on the dashboard and the bar in the pipeline band are plain HTML, so their labels and the "78% carried on" pills are real text.
- Revenue: a Sea Green line, 3 px, with round joins, points and a 10% Sea Green wash below it.
- Deals won: Sea Green columns, at most 24 px wide, with rounded tops.
- The current month is a hollow point and a hollow column, filled with the panel color.
- Charts too narrow for twelve month names label every other month.
- Grid lines in `grid`, axis labels in `ink-muted`, value labels in `ink`. Recharts takes its colors from the tokens, so the charts follow the mode.

### 3.9 Keyboard and accessibility

- A "Skip to content" link, landmarks for the sidebar and main content, one `h1` per page.
- Focus ring: 2 px `focus` outline with a 2 px gap, on every focusable element: `#0F7799` in light mode and Sea Green in dark mode. On the band, Sea Green in both modes.
- Dialogs, menus and pickers come from Radix and cmdk: focus moves in, is held while open, and returns to the button that opened it.
- Table headings are buttons with `aria-sort`. Rows are not click targets; the name link and the row buttons are.
- **Pipeline by keyboard:** Tab reaches each card. Enter on the name opens the deal. The card's actions button opens Move to, Move up, Move down, Move to top. Keyboard dragging through dnd-kit: Space picks the card up, arrow keys move it within and across columns, Space drops it, Escape cancels. Each step is announced, for example "Northwind renewal moved to Negotiation, position 2 of 5". Move to top from far down a column scrolls back up and returns focus to the card's actions button.
- Pipeline cards carry `aria-posinset` and `aria-setsize`, so a screen reader hears "5 of 250" even though most cards in a long column aren't drawn.
- Toasts and table result counts are announced through a polite live region.
- Each chart has a visually hidden summary or table with the same figures.

### 3.10 Sample data

The user sells software for a small B2B software company. The data is generated by code with a fixed random seed, so every load looks the same apart from the dates, which count back and forward from the day it's loaded.

- **About 24 organizations** across at least eight industries (logistics, healthcare, manufacturing, retail, financial services, education, hospitality, construction, legal), with websites and some notes. All names are made up.
- **About 70 contacts:** roughly 25 leads, 15 qualified and 30 customers, including about 5 with no organization.
- **About 60 deals** from $5,000 to $150,000: about 22 won spread over the last 12 months (one to three a month, trending up so the line chart has a story), about 9 lost, and about 30 open across New to Negotiation with close dates in the coming months, 4 of them late.
- **Stage history** for every deal that matches its path through the stages and its dates, so timelines and the funnel look real.
- **About 250 activities** across contacts and deals over the past year, including about 4 overdue follow-ups, 6 due in the next 7 days, a few later and many done.
- The main contact of every won deal is a customer, with the matching "became a customer" entry.

`npm run seed` clears and refills the tables in one transaction instead of deleting the file, so it works while the app has the database open (R-RUN-5).

A separate, test-only option (`node scripts/test-server.mjs api --large`) generates the large dataset in R-PERF-1 for the speed tests. It's not one of the user's commands.

### 3.11 Commands and settings

| Command | Does |
|---|---|
| `npm run dev` | Checks and installs dependencies (`npm install`, `uv sync`) if needed, then starts FastAPI on port 8000 and Vite on port 5173 together, and prints "Accountable is running at http://localhost:5173". Ctrl+C stops both. |
| `npm run seed` | Replaces all data with fresh sample data and prints what it loaded. |
| `npm test` | Runs every test: pytest, then a type check and Vitest, then Playwright. All three parts run even after one fails, and the command fails if any test fails. A `test.only` left in a file fails it too. |
| `npm run test:api`, `npm run test:web`, `npm run test:e2e` | One part each. Playwright has three projects: `e2e`, `reset` and `perf` (for example `npx playwright test --project=perf`). |
| `npm run check` | Runs every check in turn, even after one fails, then lists each with pass or FAIL and exits non-zero if any failed: Prettier, ESLint, ruff format, ruff check, tsc, ty, gitleaks, then the three test parts. Unit test coverage under 80% fails the API or frontend part. |
| `npm run check:quick` | The same, without the Playwright tests. |
| `npm run format` | Fixes the formatting: Prettier, then ruff's import order and ruff format. |

Settings by environment variable, with defaults: `ACCOUNTABLE_DB` (`data/accountable.db`), `ACCOUNTABLE_API_PORT` (8000), `ACCOUNTABLE_WEB_PORT` (5173).

The Playwright tests start their own servers with their own databases in the system temp folder: ports 8101 and 5174 for the end-to-end tests, 8102 and 5175 for the speed tests on the large dataset, and 8103 for the restart test. Their Vite servers skip Vite's lock (`--bypass-lock`), so they run alongside `npm run dev`.

**Chosen look:** mockup C, Midnight band, chosen on Dec 8, 2026. The files are `docs/mockups/c-midnight-band.html`, with the screenshots `c-midnight-band-dashboard.png` and `c-midnight-band-pipeline.png` beside it.
- Sections 3.7 and 3.8 describe the look.
- Where the mockup and the spec differ, the spec wins.
- The mockup's figures and names are sample data for show only.
- **Dark mode** follows the dark version of mockup C, `docs/mockups/c-midnight-band-dark.html`, with the screenshots `c-midnight-band-dark-dashboard.png` and `c-midnight-band-dark-pipeline.png` beside it. It was approved before dark mode was built, and its colors are the dark values in section 3.8.
- Mockups A (Classic) and B (Today rail) stay in `docs/mockups/` for reference.
- The record pages and tables have no mockup; they follow its band and panel style.

### 3.12 Testing approach

- **Backend (pytest, `backend/tests/`):** every test gets a new temporary database and a clock fixed at Tuesday, Dec 8, 2026, 10:00 local time. The tests cover every rule in 3.4, every delete rule, stage defaults and close dates, positions and renumbering, customer conversion, search and sort on each table, the dashboard figures against hand-worked data, sample data invariants (every stage present, late deals, overdue follow-ups, won contacts are customers), and the speed check with the large dataset.
- **Frontend (Vitest, `frontend/src/**/*.test.{ts,tsx}`):** a type check runs first. Everything runs in the `America/Los_Angeles` time zone so a date shifted by a day shows up. The pure functions are tested directly: date and money formats, board totals and the optimistic move, table state in the URL, form defaults when the stage changes. The pages are tested in jsdom with Testing Library, as a user would use them, against a fake API (`src/test/fakeApi.ts`) that answers `fetch` and keeps what was sent: tables, forms and their errors, pickers, delete dialogs, record pages and timelines, the dashboard, the pipeline's menu moves, drags, announcements and failed moves, and the mode toggle (light by default, switching, storing the choice, and a browser that won't store it). For dark mode, `styles.test.ts` reads `styles.css` and checks every token's light and dark value against 3.8 and the contrast of every text and fill pair in both modes, tags and tints included, which axe can't measure inside charts or over `color-mix()` fills. `colors.test.ts` fails on any color written outside the token blocks, Tailwind's own palette classes (such as `text-gray-500`) included, and `theme.test.ts` checks that the script in `index.html` uses the same storage key as the app.
- **Coverage:** `npm test` measures unit test coverage, with coverage.py for the API (statements, `backend/` apart from its tests) and V8 for the frontend (lines, statements, functions and branches in `src/`). Either one under 80% fails the run.
- **Checks:** `npm run check` runs the formatters and linters before the tests: Prettier and ESLint (the recommended JavaScript, TypeScript, React Hooks and jsx-a11y rules), ruff format and ruff check (ruff's defaults), a cyclomatic complexity limit of 15 per function in both (ESLint `complexity`, ruff `C901`), tsc and ty, and gitleaks over the working tree and every commit. gitleaks allows a key only in the git-ignored `.env` and in `.venv/`; the check also fails if `.env` is tracked or in any commit.
- **Hooks:** before each commit, a lefthook pre-commit hook formats the staged files, then runs ESLint, ruff check, tsc, ty and gitleaks on what's staged (no tests). In Claude Code, `npm run check:quick` runs when Claude finishes a turn, and a failure is sent back to Claude once to fix. Claude Code also can't change `.env`: edits to it are blocked, and so are shell commands that name it.
- **CI:** every push to any branch runs one GitHub Actions job, `check`: the secrets check first, then `npm run check` on Linux with the runner's Google Chrome. A failed run keeps the Playwright HTML report for 14 days.
- **End to end (Playwright, `e2e/`, installed Chrome):** one worker, on the tests' own servers. Every test fails on a console error, a page error or a request that leaves the computer, and creates its own records with unique names. The tests cover every section and action, a refresh and a server restart to prove data is kept, the reset command, moving a card by mouse, by keyboard and from its menu, the mode toggle and its choice surviving a reload (`mode.spec.ts`: the page already dark before the app's code runs, a browser that won't store the choice, the toggle at the foot of the rail on every page at both sizes and reached by scrolling in a 400 px tall window, the computed colors of each surface in dark mode, and the stage headings and tags in both modes), axe (WCAG 2.2 A and AA) on every page and dialog, an open card menu and an open picker list, in light and in dark mode, no sideways scrolling at 1440 and 1024 px, and the speed limits on the large dataset, each checked as the median of five tries.
- **By hand, in a real browser:** before a change is called done, someone uses what it touches the way a salesperson would, checks each screen in both modes against the brand and the chosen mockups, and watches the console for errors. Passing tests is necessary, but it isn't enough.
