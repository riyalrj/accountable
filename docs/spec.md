# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design. It follows `docs/TECH_STACK.md` and the brand skill (`.claude/skills/brand`). Where this spec and the intent disagree, the intent wins until the concerns below are answered.

## Concerns to answer first

Each concern comes with a proposed answer. The rest of this spec assumes the proposal. Change it here if you disagree.

1. **Two brand colors fail WCAG AA with their own text color.** Cerulean `#118AB2` with white text is 3.96:1 and Raspberry `#EF476F` with white text is 3.62:1. Normal text needs 4.5:1. All five accent colors also fail as text on the light background.
   *Proposal:* keep the brand colors for fills, dots, chart marks and large text. Where small white text sits on them (buttons, the Late tag), use darker shades: Cerulean `#0F7799` (5.10:1) and Raspberry `#C43A5B` (5.12:1). Colored text on light backgrounds uses the dark shades in section 3.8.

2. **Six pipeline stages, five brand colors.** The brand orders Sea Green, Marigold, Coral, Cerulean, Raspberry for things side by side, and Raspberry is also the alert color.
   *Proposal:* New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost Sea Mist (grey). Raspberry is kept for alerts only: late deals and overdue follow-ups.

3. **The Won and Lost columns grow forever.** With a few thousand deals, these two columns can hold thousands of cards, and dragging over that many cards gets slow.
   *Proposal:* the Won and Lost columns show deals closed in the last 90 days. The column footer says how many older deals there are and links to the Deals table filtered to that stage. That adds a stage filter to the Deals table, which the intent doesn't ask for. The four open columns show every deal.

4. **"How much value reaches each stage" can be read two ways:** the value sitting in each stage now, or the value that ever got as far as each stage.
   *Proposal:* the second, which is what a funnel usually shows. It covers deals created in the last 12 months. A deal counts at every stage up to the furthest one it reached, so a deal in Negotiation counts at New, Qualified, Proposal and Negotiation. For a lost deal, the furthest stage comes from its stage history. The funnel shows the conversion between each step.

5. **"One command" has prerequisites.** Node.js 24 or later and uv must already be installed, and the packages must be installed before the app can start.
   *Proposal:* `npm run dev` installs whatever is missing on its first run (npm packages and the Python environment), using a small Node script with no dependencies of its own. After installing Node.js and uv, `npm run dev` is the only command. The first run needs an internet connection, and later runs don't.

6. **Deals with no organization.** A deal needs an organization when it's added, but deleting an organization leaves its deals with none.
   *Proposal:* the organization is required when adding a deal. When editing, it can't be cleared, but a deal that already has no organization can be saved without choosing one. Its form and pages show "No organization" until one is chosen.

7. **Changing the stage from the edit form.** The intent says moving to Won or Lost sets the close date to today, and that it can be edited afterwards.
   *Proposal:* in the deal form, choosing a new stage fills in that stage's probability and, for Won or Lost, today's date. You can change either before saving, so last week's win can be logged in one step. Dragging on the pipeline and the Move menu always use the stage's probability and today's date.

8. **Close date is required.** The intent lists it as a field, and late deals depend on it.
   *Proposal:* required. A new deal defaults to 30 days from today. A deal is late when its stage is open (New to Negotiation) and its close date is before today.

9. **Money and its currency.** The brand says money is always shown with its currency. The app has one currency.
   *Proposal:* show amounts as `$45,000`. Form labels and table headings say "Value (USD)".

10. **What a contact's timeline holds.** The intent names the contact's activities and the activities on deals where they're the main contact.
    *Proposal:* the contact's timeline shows those two, plus the "became a customer" entry. Stage changes stay on the deal's timeline. Activities on a deal show on the timeline of whoever is the deal's main contact now.

## 1. Scope

**In the MVP:** the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four kinds of record, activities and follow-ups, automatic timeline entries, the delete rules, sample data, one command to run and one to reset, and keyboard access throughout. One person on one computer, light mode, laptop or desktop screen.

**Not in the MVP** (from the intent): sign-in, accounts or several users; dark mode or a phone layout; AI features; email, calendar or phone integrations; other currencies; reports beyond the dashboard; tags or custom fields; changing the stages; import or export.

**Kept open for later:** the API is plain JSON and the database code uses portable SQLAlchemy Core (no SQLite-only features), so the move to Supabase's Postgres is a change of connection. Monthly figures are grouped in Python, not with SQLite date functions, for the same reason.

## 2. Requirements

Requirement IDs are used by `docs/plan.md` and the tests.

### 2.1 Records

| ID | Requirement |
|---|---|
| R-ORG-1 | An organization has a name (required), website, industry and notes. |
| R-CON-1 | A contact has a name (required), email, phone, job title, an optional organization and a status: Lead, Qualified or Customer. New contacts default to Lead. |
| R-DEAL-1 | A deal has a name (required), an organization (required when added, see concern 6), an optional main contact, a stage, a value in whole US dollars (0 or more), a probability of close (0 to 100) and a close date (required, see concern 8). |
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

### 2.3 Record pages

| ID | Requirement |
|---|---|
| R-PAGE-1 | **Organization page:** its details, its contacts and its deals, with buttons to add a contact or a deal already linked to it, and Edit and Delete. |
| R-PAGE-2 | **Contact page:** details, status, organization (or "No organization"), the deals where they're the main contact, and their timeline with a form to log an activity. |
| R-PAGE-3 | **Deal page:** details, stage, value, probability, expected revenue, close date (with a Late tag if late), organization and main contact, and its timeline with a form to log an activity. |
| R-PAGE-4 | Timelines show newest first and load 50 entries at a time with a "Show older" button. |
| R-PAGE-5 | A link to a record that no longer exists shows "This deal doesn't exist. It may have been deleted." with a link back to the list. |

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
| R-PIPE-6 | Won and Lost columns show deals closed in the last 90 days (concern 3). |
| R-PIPE-7 | If saving a move fails, the card goes back and a message says "Couldn't move the deal. Try again." |

### 2.6 Dashboard

| ID | Requirement |
|---|---|
| R-DASH-1 | Headline figures: open pipeline (value and count), expected revenue of the open pipeline, revenue won this month (and deal count), win rate over the last 12 months. |
| R-DASH-2 | A line chart of revenue won per month and a bar chart of deals won per month, over the last 12 calendar months including this one. |
| R-DASH-3 | A pipeline visual: open value by stage, with each stage's count, value and expected revenue. |
| R-DASH-4 | A funnel of the value that reached each stage (concern 4). |
| R-DASH-5 | Recent activity: the 10 newest entries across activities, stage changes and "became a customer" entries, each linking to its record. |
| R-DASH-6 | Follow-ups: not done, grouped as Overdue, Today and Next 7 days, oldest first, with a count of later ones. Each can be marked done in place, and then leaves the list. |
| R-DASH-7 | The figures match the data and update after any change, such as a deal marked won or a new follow-up, the next time the dashboard is shown. |

The calculations are defined in section 3.6.

### 2.7 Sample data, running and keeping data

| ID | Requirement |
|---|---|
| R-RUN-1 | `npm run dev` starts the backend and frontend together on Mac, Linux and Windows, installs anything missing first (concern 5) and prints the address to open. |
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
| R-A11Y-2 | Text meets WCAG AA contrast (4.5:1, or 3:1 for large text). |
| R-A11Y-3 | Icon-only buttons have labels that name the record, for example "Edit Northwind Logistics". Sortable headings announce their sort order. |
| R-A11Y-4 | Charts have a text summary for screen readers and never rely on color alone: values are labeled or in the tooltip and summary. |

### 2.9 Formats and wording

| ID | Requirement |
|---|---|
| R-FMT-1 | Dates: `Dec 8, 2026`. Date and time: `Dec 8, 2026, 2:30 PM`. Chart months: `Dec` with the year under January and the first month. |
| R-FMT-2 | Money: `$45,000`, whole dollars. Chart axes may shorten to `$250k` and `$1.2M`. Percentages: `75%`. |
| R-FMT-3 | Wording follows the brand: plain business English, short labels, no jargon, no exclamation marks. |
| R-FMT-4 | "Today" is the computer's local date. Times are shown in local time. |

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
- `scripts/`: small Node scripts used by the npm commands (dependency check, starting both servers for tests).
- `data/`: the SQLite file, git-ignored.

The server owns every business rule (stage defaults, close dates, positions, customer conversion, delete effects, late flags, dashboard figures). The frontend repeats only what it needs to show a move instantly (the pipeline totals and the new probability), and the server's reply replaces it.

### 3.2 Libraries

| Need | Library | Why |
|---|---|---|
| Routing | React Router | Standard, keeps table state in the URL |
| Server data | TanStack Query | Caching, keeps the previous page while loading, optimistic updates for the board |
| Tables | TanStack Table (manual sorting and paging) | Headless, so it takes the brand styling; the server does the work |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) | Multi-column sorting, keyboard sensor and screen reader announcements. The newer `@dnd-kit/react` is still before 1.0 |
| Charts | Recharts | Line, bar and custom bar layouts for the funnel, SVG and easy to style |
| Dialogs, menus, selects, tooltips | Radix UI | Accessible primitives with focus handling |
| Search-as-you-type pickers | cmdk in a Radix popover | Picking from thousands of organizations or contacts |
| Forms | React Hook Form + Zod | Field errors and validation shared with the API's rules |
| Styling | Tailwind CSS 4 | Brand tokens as theme variables |
| Messages | Sonner | Short confirmation and error toasts, announced to screen readers |
| Icons | Lucide | Consistent line icons |
| Dates | date-fns | Date maths in local time |
| Fonts | Fontsource (`@fontsource-variable/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource-variable/jetbrains-mono`) | Fonts bundled with the app |
| Run both servers | concurrently | Works the same on every OS |
| Backend | FastAPI, Pydantic, SQLAlchemy Core, uvicorn | From the tech stack |
| Tests | Vitest, pytest, Playwright Test | From the tech stack |

### 3.3 Data model

All tables have `id` (integer primary key), `created_at` and `updated_at` (UTC). SQLite foreign keys are switched on for every connection (`PRAGMA foreign_keys = ON`), because SQLite ignores them otherwise and the delete rules depend on them.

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

Contacts have one name field, as in the intent, so sorting by name sorts by first name.

### 3.4 Server rules

All of these run in one database transaction per request.

- **Add a deal:** organization required (error "Choose an organization"). Probability defaults to the stage's figure. Close date defaults to today for Won or Lost, otherwise 30 days from today. Position goes to the top of its column (lowest position minus 1). Added at Won, R-DEAL-5 applies.
- **Edit a deal** (`PATCH`, only the fields sent): if the stage changes, record a stage change, apply the stage's probability and (for Won or Lost) today's date to any of those fields the request didn't include, move the deal to the top of the new column, and apply R-DEAL-5 for Won. The organization can't be set to empty if it has one (concern 6).
- **Move a deal** (`POST /api/deals/{id}/move` with `stage` and `before_id`): `before_id` is the card it's dropped above, or null for the bottom of the column. The new position is halfway between `before_id` and the card above it. If the gap gets too small (under 1e-6), the column is renumbered 1, 2, 3 and so on first. A move to another stage applies the stage rules above with the stage's probability and today's date. Hidden cards in Won and Lost keep their positions.
- **Customer conversion:** only when the main contact exists and isn't already a customer.
- **Late:** the API returns `is_late` on every deal so sorting, the table and the board agree.
- **Search:** SQLAlchemy `ilike` with `%term%`, which works on SQLite and Postgres. A few thousand rows scan in well under the 100 ms budget.
- **Sorting:** only the listed columns are accepted, with the id as a tie-breaker so paging is stable.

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
| `GET /api/contacts/{id}/timeline?offset&limit` | Timeline (concern 10) |
| `GET /api/deals?q&stage&sort&dir&page&size` | Table |
| `POST`, `GET`, `PATCH`, `DELETE /api/deals/{id}`, `GET .../delete-impact` | As above |
| `POST /api/deals/{id}/move` | Pipeline move |
| `GET /api/deals/{id}/timeline?offset&limit` | Activities and stage changes |
| `GET /api/pipeline` | Columns with cards, and the count of hidden older Won and Lost deals |
| `POST /api/activities`, `PATCH /api/activities/{id}`, `DELETE /api/activities/{id}` | Activities, including marking done |
| `GET /api/dashboard` | Everything the dashboard shows, in one call |
| `GET /api/health` | For the test runner to know the server is up |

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

**Layout.** A fixed left sidebar holds the wordmark and the five sections, with the current one marked. Each page has a header with its title and main action, then its content on the page background, in white panels. Designed for 1280 to 1920 px wide, and still works at 1024 px. Arrangement and visual detail are settled by the chosen mockup (section 3.11).

**Dashboard.** A suggested arrangement, for the mockups to improve on:

1. Header: a short greeting in Instrument Serif and today's date.
2. Four headline tiles (R-DASH-1). Numbers in JetBrains Mono.
3. Revenue won line chart (wide) next to the Follow-ups panel.
4. Deals won bar chart, the pipeline-by-stage visual (one bar split by stage, with a row per stage) and the funnel.
5. Recent activity.

Chart tooltips give the full figures, for example "Nov 2026: $245,000 from 4 deals". The current month is marked "so far".

**Tables.** Toolbar with search on the left and the "New ..." button on the right. The Contacts status filter sits beside the search as a segmented control. Money and percentages are right-aligned in JetBrains Mono. Row Edit and Delete are always-visible icon buttons. Empty results say "No deals match 'acme'." with a "Clear search" button. While a new page loads, the old rows stay in place (no flashing empty table).

**Forms** open in a dialog. Required fields are marked. Enter saves, Escape cancels. On success, a toast ("Deal saved.") and the list or page refreshes. Organization and contact fields are search-as-you-type pickers. The deal form's contact picker lists the chosen organization's contacts first, then others.

**Record pages.** A header with the name, the key facts as tags (status or stage, Late), and Edit and Delete. Below, two columns: details and linked records on one side, the timeline on the other. The timeline starts with the "Log activity" form: type as a three-way toggle, description, when (defaults to now), and an optional follow-up date.

**Timeline entries** show an icon for the type (note, call, email, stage change, became a customer), a title line, the description, and the date and time. Activities on a deal, shown on a contact's timeline, say "On deal: *name*" with a link. Follow-ups show "Follow up by Dec 12, 2026", "Overdue since Dec 1, 2026" (Raspberry) or "Done", and a "Mark done" button. Activities have Edit and Delete; automatic entries have neither.

**Pipeline.** Board header with the open totals (R-PIPE-3). Six columns side by side, scrolling sideways if needed, each with a colored stage dot, name, count, total value and expected revenue, an "Add deal" button, then the cards. Cards are white panels on the page background. A dragged card lifts with a shadow and the drop position shows as a gap. Selecting a card's name opens the deal.

**Not found and errors.** If the server can't be reached, a banner says "Can't reach the Accountable server. Check that it's running." Failed saves show a toast with the reason and keep the form open.

### 3.8 Visual design

**Colors**

| Token | Value | Use |
|---|---|---|
| `page` | `#F0F4F5` | Page background |
| `panel` | `#FFFFFF` | Panels, cards, dialogs |
| `ink` | `#073B4C` Midnight | Body text, headings (12.1:1 on white) |
| `ink-muted` | `#52707A` | Secondary text (5.3:1 on white, 4.8:1 on page) |
| `mist` | `#CDD8DB` Sea Mist | Lost stage, quiet fills, text on dark surfaces |
| `sea-green` | `#06D6A0` | Primary buttons (Midnight text, 6.4:1), New stage, chart series 1 |
| `marigold` | `#FFC145` | Qualified stage, chart series 2 (Midnight text, 7.5:1) |
| `coral` | `#F78C6B` | Proposal stage, chart series 3 (Midnight text, 5.1:1) |
| `cerulean` | `#118AB2` | Negotiation stage, information, chart series 4 |
| `raspberry` | `#EF476F` | Alerts: Late, Overdue |
| `sea-green-text` | `#047D5E` | Sea Green as text on light backgrounds |
| `marigold-text` | `#8A6825` | Marigold as text |
| `coral-text` | `#A15B46` | Coral as text |
| `cerulean-strong` | `#0F7799` | Cerulean behind white text, as text, and focus rings (5.1:1) |
| `raspberry-strong` | `#C43A5B` | Raspberry behind white text (delete buttons, Late tag) and as text (5.1:1) |

The `-text` and `-strong` shades are darker versions of the brand colors, made to pass 4.5:1 on both white and the page background (concern 1).

**Stages and statuses.** Stages as in concern 2. Contact status: Lead Coral, Qualified Marigold, Customer Sea Green. Tags use a light tint of the color (about 15% on white) with Midnight text and a solid dot of the full color, so they pass contrast whatever the color.

**Type.** Instrument Sans for everything (page titles 28 px semibold, panel titles 18 px semibold, body 14 to 15 px, nothing under 12 px). Instrument Serif only for the dashboard greeting and the sidebar tagline. JetBrains Mono with tabular figures for money, counts and percentages.

**Surfaces.** White panels with 12 px corners, no outline, and a soft shadow. No borders on one edge of a panel and no line across the top of the page. Table rows are separated by a light hover and spacing, not by divider lines. The sidebar is set apart by its background color. Flat color fills; gradients only if a chart needs one, and sparingly.

**Charts.** Revenue line in Sea Green, 3 px, with points. Deals won bars in Sea Green. Light grid lines in `mist`, axis labels in `ink-muted`.

### 3.9 Keyboard and accessibility

- A "Skip to content" link, landmarks for the sidebar and main content, one `h1` per page.
- Focus ring: 2 px `cerulean-strong` outline with a 2 px gap, on every focusable element. On dark surfaces, Sea Green.
- Dialogs, menus and pickers come from Radix and cmdk: focus moves in, is held while open, and returns to the button that opened it.
- Table headings are buttons with `aria-sort`. Rows are not click targets; the name link and the row buttons are.
- **Pipeline by keyboard:** Tab reaches each card. Enter on the name opens the deal. The card's actions button opens Move to, Move up, Move down, Move to top. Keyboard dragging through dnd-kit: Space picks the card up, arrow keys move it within and across columns, Space drops it, Escape cancels. Each step is announced, for example "Northwind renewal moved to Negotiation, position 2 of 5".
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

A separate, test-only option generates the large dataset in R-PERF-1 to check speed. It's not part of the user's commands.

### 3.11 Commands and settings

| Command | Does |
|---|---|
| `npm run dev` | Checks and installs dependencies (`npm install`, `uv sync`) if needed, then starts FastAPI on port 8000 and Vite on port 5173 together, and prints "Accountable is running at http://localhost:5173". |
| `npm run seed` | Replaces all data with fresh sample data and prints what it loaded. |
| `npm test` | Runs pytest, Vitest and the Playwright tests, and fails if any fail. The Playwright tests start their own servers on other ports with their own database. |

Settings by environment variable, with defaults: `ACCOUNTABLE_DB` (`data/accountable.db`), `ACCOUNTABLE_API_PORT` (8000), `ACCOUNTABLE_WEB_PORT` (5173).

**Chosen look:** to be recorded here after the mockups are compared.

### 3.12 Testing approach

`docs/plan.md` lists the tests. In outline:

- **Backend (pytest):** every rule in 3.4, every delete rule, stage defaults and close dates, positions and renumbering, customer conversion, search and sort on each table, the dashboard figures against hand-worked data, sample data invariants (every stage present, late deals, overdue follow-ups, won contacts are customers), and the speed check with the large dataset.
- **Frontend (Vitest):** date and money formats, board totals and the optimistic move, table state in the URL, form defaults when the stage changes.
- **End to end (Playwright, installed Chrome):** one test per success criterion in the intent, including a refresh and a server restart to prove data is kept, moving a card by mouse and by keyboard, and no console errors on any page.
- **By hand, in a real browser:** every section and every action, each screen checked against the brand and the chosen mockup (success criterion 9).
