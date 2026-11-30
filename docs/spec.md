# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design that the build can follow. The stack is in `docs/TECH_STACK.md` and the look follows the brand skill (`.claude/skills/brand/SKILL.md`). The dashboard and pipeline follow mockup C in `docs/mockups/`, as described under "Chosen mockup".

## Concerns

All seven proposals were agreed on Nov 29, 2026, and the rest of this spec follows them.

1. **Some brand color pairs fail WCAG AA.** White text on Cerulean is 3.96:1 and on Raspberry 3.62:1, and AA needs 4.5:1 for normal text. Sea Green, Marigold and Coral as text on a light background are only 1.5 to 2.4:1. Midnight text on Sea Green, Marigold and Coral passes (5.1 to 7.5:1).
   *Agreed:* use the five colors as fills, with Midnight text on them. Where text has to be in a brand color, or white text has to sit on one, use the darker shades in "Colors" below, which all pass on both white and the page background.
2. **Six stages, five brand colors.** The brand gives Sea Green, Marigold, Coral, then Cerulean and Raspberry, and the pipeline has six stages. Raspberry is also the alert color, which the app needs for late deals and overdue follow-ups.
   *Agreed:* New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight and Lost a muted grey. Raspberry is kept for late and overdue only.
3. **Google Fonts need the internet.** The brand fonts come from Google Fonts, and the intent says the app needs no internet connection.
   *Agreed:* bundle the three fonts with the app through the Fontsource npm packages, so they load from the app itself.
4. **A contact moving to another organization.** A deal's main contact must work at the deal's organization. If a contact's organization is changed or removed, the deals at their old organization would break that rule.
   *Agreed:* the contact form warns before saving ("Maya Chen is the main contact on 2 deals at Halden Foods. Saving removes them from those deals."), then those deals are left with no main contact.
5. **A contact's timeline follows the deal's current main contact.** The deal history in a contact's timeline is worked out from who the main contact is now. If a deal's main contact changes, all of that deal's history moves to the new contact's timeline, including entries from before they were involved. Activities logged on the contact itself never move.
   *Agreed:* accept this for the MVP. Keeping a record of past main contacts can come later.
6. **Stage changes are a fifth kind of record.** The intent lists four kinds of record, but stage-change entries ("Moved from Proposal to Negotiation") have to be stored somewhere, and the funnel needs them too.
   *Agreed:* store them in their own table. They show in timelines and recent activity, can't be edited or deleted by hand, and go when their deal is deleted.
7. **What "a few thousand records" means for the pipeline.** The board shows every open deal with no paging. With a few thousand records, a column can hold more than 100 cards.
   *Agreed:* test the speed with 500 organizations, 1,500 contacts, 1,000 deals (about 400 open) and 2,000 activities. The board stays unpaged and each column scrolls on its own. If you expect thousands of open deals at once, the board will need a search box, which is not in this spec.

## Requirements

"Today" is the date on the computer running Accountable. A deal is **open** when its stage is New, Qualified, Proposal or Negotiation, and **closed** when it is Won or Lost. A deal is **late** when it is open and its close date is before today.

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
3. Pages of 25 rows, with "1-25 of 340" and Previous and Next buttons.
4. Search, sort, filters and page are kept in the address, so refresh and Back keep them.
5. Each table has a "New ..." button that opens the add form. On a record page the form starts filled in with that record, such as the organization.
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

1. Fields: name (required), email (checked if given), phone, job title, organization (optional, chosen by typing to search) and status (Lead, Qualified or Customer; new contacts start as Lead).
2. Status can be changed by hand in any direction. Winning a deal moves its main contact from Lead or Qualified to Customer. Nothing else changes status.
3. Changing or removing a contact's organization follows concern 4.
4. The contact page shows their details, a link to their organization, the deals where they are the main contact, and their timeline with a "Log activity" form.

### Deals

1. Fields: name, organization, main contact, stage, value, probability and close date. Name, organization, stage, value and close date are required. Value is a whole number of dollars, 0 or more. Probability is 0 to 100. New deals default to stage New and a close date 30 days from today.
2. The main contact is optional. When there is one, the form only offers contacts at the chosen organization. The main contact field is disabled until an organization is chosen. Changing the organization clears a main contact who doesn't work there.
3. Each stage has a usual probability: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. When the stage changes, the probability becomes the new stage's, unless the same edit sets the probability by hand. In the form, choosing a stage fills in its probability straight away, and the field can then be changed.
4. When a deal moves to Won or Lost, its close date becomes today, unless the same edit sets the close date. In the form, choosing Won or Lost fills in today, and the date can then be changed.
5. When a deal moves to Won, its main contact becomes a customer if they were a lead or qualified.
6. Every stage change, made by dragging or through the form, adds a stage-change entry: "Moved from Proposal to Negotiation". A new deal gets "Created at Qualified".
7. Moving a deal out of Won or Lost back to an open stage is allowed. The probability becomes the stage's, the close date stays as it is, and the contact's status stays as it is.
8. The deal page shows its details, its expected revenue (value times probability), a "Late" badge when late, and its timeline with a "Log activity" form.

### Activities and timelines

1. An activity belongs to one contact or one deal, chosen by where it's logged, and that never changes.
2. Fields: type (Note, Call or Email; default Note), description (required), when it happened (date and time, default now), and an optional follow-up date. An activity with a follow-up date has a Done checkbox.
3. Activities can be edited and deleted from the timeline.
4. A deal's timeline shows its activities and stage changes, newest first.
5. A contact's timeline shows their own activities, plus the activities and stage changes of the deals where they are the main contact, newest first. Each deal entry is labelled with the deal's name, which links to the deal.
6. Timelines show 50 entries, then a "Show more" button.

### Dashboard

All figures come from the database and reflect every change straight away, such as a deal marked won or a new follow-up. "The last 12 months" means the current month and the 11 before it. Won and lost deals count in the month of their close date.

1. **Figures:** revenue won this month (and the change from last month), open pipeline value (and how many open deals), expected revenue (the sum of value times probability over open deals), and win rate over the last 12 months (won deals as a share of won and lost).
2. **Line chart:** revenue won each month, over the last 12 months.
3. **Bar chart:** deals won and deals lost each month, over the last 12 months.
4. **Pipeline visual:** the open stages, each with its total value and expected revenue.
5. **Sales funnel:** for deals created in the last 12 months, the total value that reached each stage from New to Won, and the share that moved on from each stage to the next. A deal counts at every stage up to the furthest one it reached. A lost deal counts up to the stage it reached before it was lost.
6. **Follow-ups:** two lists, Overdue (follow-up date before today) and Coming up (today to 7 days from now), each with its Done checkbox, its type and description, and a link to its contact or deal. Follow-ups further off appear here once they are within 7 days. Marking one done removes it from the list.
7. **Recent activity:** the 10 newest activities and stage changes across everything, each linking to its contact or deal.

The mockups decide the arrangement and how each figure is drawn.

### Pipeline

1. Six columns, one per stage, in order. Each column header shows the stage, the number of deals, their total value and their expected revenue, and an "Add deal" button that opens the deal form at that stage.
2. Above the board: the total value and expected revenue of all open deals, and how many of them are late.
3. Won and Lost show only deals closed in the last 90 days, and their headers say so. Their totals count the deals shown.
4. A card shows the deal's name, organization, value, close date and main contact, and a "Late" badge when late. Clicking a card opens the deal.
5. Dragging a card to another column changes its stage, with all the rules under Deals. Dragging within a column changes its place. A card can be dropped anywhere in a column and stays exactly there after a refresh.
6. A new deal, and a deal whose stage changes through the form, goes to the top of its column.
7. The card and every total move as soon as the card is dropped, before the server replies. If the save fails, the card goes back and a message says the move wasn't saved.
8. Each column scrolls on its own, and the board fits the height of the window.

### Keyboard and accessibility

1. Every action works from the keyboard, in a sensible Tab order, with a clear focus ring on everything that takes focus. A "Skip to content" link comes first.
2. Dialogs hold focus while open, close with Esc, and return focus to the button that opened them.
3. On the pipeline, Space picks up the focused card, the arrow keys move it between columns (left and right) and places (up and down), Space drops it and Esc puts it back. Enter opens the deal. Screen readers hear each step, such as "Moved to Negotiation, place 2 of 5".
4. All text meets WCAG AA contrast (4.5:1, or 3:1 for large text) using the pairs in "Colors". Color is never the only signal: late and overdue items also say "Late" or "Overdue".
5. Each chart has a heading and a text summary for screen readers.

### Data, sample data and reset

1. On first start the database is created and filled with the sample data.
2. `npm run seed` asks "This replaces all your data with the sample data. Type yes to continue:". Anything other than `yes` cancels and changes nothing. `npm run seed -- --yes` skips the question.
3. The reset clears and refills the data in one transaction, so it works while the app is running. A browser refresh then shows the sample data.
4. Sample dates are worked out from the day the reset runs, so the data always looks current.

### Speed

1. With the speed test data from concern 7, every page shows its data within one second, and every API call answers within 200 ms.
2. Searching, sorting, paging and the dashboard figures are worked out in the database, not in the browser.

### Running it

1. `npm run dev` is the one command. On the first run it installs whatever is missing (the npm packages, and the Python packages through uv), then starts the backend and frontend and prints the address to open in Chrome. It needs Node.js 24 or later, uv and Google Chrome already installed.
   - It builds the frontend each time it starts and serves that production build, so a full browser refresh meets the one-second target in Speed. Vite's dev server loads each module separately and runs React's development build, which made a refresh take 1 to 2.5 seconds with the speed test data.
   - `npm run dev -- --hot` serves the frontend from Vite's dev server instead, so frontend changes show as they're saved. It's for changing the code, and a refresh is slower there.
2. `docs/STATUS.md` documents the command once the app is built.

### Not in the MVP

As listed in `docs/intent.md`: sign-in and several users, dark mode, phone layouts, AI, integrations, other currencies, extra reports, tags and custom fields, editable stages, and import or export. The intent's open questions are left for later too: a record of who did what, and using Accountable from other computers.

## Design

### Architecture

- **Backend** (`backend/`): a FastAPI app that serves JSON under `/api`. SQLAlchemy Core defines the tables and builds every query. The database is a SQLite file at `backend/data/accountable.db`, which git ignores. The `ACCOUNTABLE_DB` environment variable can point it at another file, which is how the tests get their own. Foreign keys are switched on for every connection (`PRAGMA foreign_keys = ON`), so deletes cascade as the table below says.
- **Business rules** live in one backend module and nowhere else: stage defaults, close dates, contact status on a win, stage-change entries, main-contact checks and positions. The frontend shows what the backend returns, including the late and overdue flags. Today's date comes from one function that tests can set.
- **Frontend** (`frontend/`): React, Vite and TypeScript. `npm run dev` serves a production build of the app with `vite preview` on port 5173, which passes `/api` to the backend on port 8000. With `--hot`, Vite's dev server takes its place on the same port. The tests use other ports and their own database, so they can run while the app is running.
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
| `deals` | `id`, `name`, `organization_id`, `contact_id`, `stage`, `value`, `probability`, `close_date`, `position`, `created_at`, `updated_at` | `organization_id` required, cascade delete. `contact_id` optional, set to null when the contact is deleted. `value` integer dollars, 0 or more. `probability` 0 to 100. `position` orders the cards within a stage. |
| `activities` | `id`, `type`, `contact_id`, `deal_id`, `description`, `occurred_at`, `follow_up_date`, `done`, `created_at`, `updated_at` | Exactly one of `contact_id` and `deal_id` is set, both cascade delete. `type` is `note`, `call` or `email`. |
| `stage_changes` | `id`, `deal_id`, `from_stage`, `to_stage`, `changed_at` | Cascade delete. `from_stage` is null for "Created at ...". |

Indexes cover the foreign keys, `deals (stage, position)`, `deals (close_date)`, `activities (follow_up_date, done)` and the name columns used for search and sort.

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
| `POST /api/contacts`, `GET`, `PATCH`, `DELETE /api/contacts/{id}` | As above. The warning in concern 4 counts the contact's deals with `GET /api/deals?contact_id=`. |
| `GET /api/contacts/{id}/delete-preview` | Activities that would go, deals that would stay |
| `GET /api/contacts/{id}/timeline` | Timeline entries, 50 at a time |
| `GET /api/deals` | List, filtered by `stage`, `organization_id`, `contact_id` and `late` |
| `POST /api/deals`, `GET`, `PATCH`, `DELETE /api/deals/{id}` | As above. `PATCH` takes only the fields that changed, so the stage rules know what was set by hand. |
| `GET /api/deals/{id}/delete-preview` | Activities that would go |
| `GET /api/deals/{id}/timeline` | Timeline entries, 50 at a time |
| `POST /api/deals/{id}/move` | `{stage, before_id}`: moves the deal to `stage`, just above the deal `before_id`, or to the bottom when it's null |
| `POST /api/activities`, `PATCH`, `DELETE /api/activities/{id}` | Add, change (including Done), delete |
| `GET /api/pipeline` | Board totals and each column's deals and totals |
| `GET /api/dashboard` | Every dashboard figure, chart series and list |

### Screens

The app is designed for a 1440 x 900 window and works down to 1280 x 800. It is light mode only.

- **Frame:** a white sidebar panel on the left, floating 16 px in from the window's edges, with "Accountable" and the five links. The current link is a Midnight pill with white text and a Sea Green icon. Each page has a header with its title and one main button, such as "New deal", then its content in panels.
- **Table pages:** one panel with the search box and filters above the table, and the paging below it.
- **Record pages:** a header with the name, a badge (status or stage), the key facts and Edit and Delete buttons. Below it, a details panel and the related tables or timeline.
- **Forms:** open in a dialog. Save and Cancel are at the bottom, and Ctrl+Enter (Cmd+Enter on a Mac) saves. The organization and main contact fields search as you type.
- **Timeline entries:** an icon for the type (note, call, email or stage change), the description, the date and time, the follow-up date with its Done checkbox, and Edit and Delete on activities.
- **Dashboard and pipeline:** as in the Requirements, laid out as in mockup C below.

### Chosen mockup

Mockup C, "Midnight hero", was chosen on Nov 29, 2026: `docs/mockups/mockup-c-midnight-hero.html`, with its screenshot `mockup-c-midnight-hero.png` beside it. The dashboard and pipeline follow its layout and look, and the other screens use the same frame, panels and type. Its names and figures are mockup data, not the sample data.

**Dashboard**, from top to bottom:

1. The page header, with the date in Instrument Serif beside the title and "New deal" on the right.
2. **A Midnight hero panel**, the one bold element on the page. On the left: revenue won this month as a large figure, its change from last month in Sea Green with the number of deals won, and three smaller figures for open pipeline, expected revenue and win rate. On the right: the revenue won by month line chart.
3. **A row of three panels:**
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
- **Stages:** New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean, Won Midnight, Lost grey (concern 2). Won and Lost use the same colors in every chart, except on the Midnight hero, where Midnight can't show: there the revenue line is Sea Mist, and this month's point and value are Sea Green. Marigold and Coral are hard to tell apart for some readers, so a stage color always has its stage name next to it.
- **Contact status:** Lead Marigold tint, Qualified Cerulean tint, Customer Sea Green tint, each with Midnight text.
- **Badges:** a light tint with Midnight text and a small dot of the full color. "Late" and "Overdue" use the Raspberry tint.
- **Buttons:** main buttons are Sea Green with Midnight text. Other buttons have a light Sea Mist fill with Midnight text. Delete uses the Raspberry text shade with white text.
- **Focus ring:** 2 px all round in the Cerulean text shade, with a 2 px gap.

**Type**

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
- Table rows have no lines between them. Rows are spaced, alternate rows are lightly shaded, and the row under the pointer is tinted.
- Inputs have a light outline all round so they are easy to spot.

**Tone**

Short, plain labels: "New deal", "Save", "Log activity", "Mark done". No jargon and no exclamation marks. Messages say what happened and what to do: "Couldn't save the deal. Check the fields marked below."

### Sample data

The seed module builds the same data on every reset, using Faker with a fixed seed. Dates are counted from the day the reset runs. All names are made up, and email addresses use example domains.

- **15 organizations** across six industries: software, manufacturing, healthcare, retail, logistics and finance.
- **About 50 contacts:** about 20 leads, 12 qualified and 18 customers. A few leads have no organization.
- **About 45 deals:** open deals at every open stage, mostly due in the coming three months, with 4 late. Won and lost deals are spread over the past 12 months, and each won deal's main contact is a customer. Every deal has a stage history that leads to its current stage.
- **About 150 activities:** notes, calls and emails on contacts and deals. About 5 follow-ups are overdue, 6 are due in the next 7 days, a few are further off and some are done.

The speed test data (concern 7) is generated the same way, but larger. It's only used by the tests.

### Testing

`docs/plan.md` will list the tests. In short:

- **pytest:** every business rule, every delete, search, sort and paging, the dashboard and pipeline figures against data with known answers, the seed and its confirm question.
- **Vitest:** money and date formatting, the deal form's probability and close date behavior, and the main components.
- **Playwright Test, in Google Chrome:** each success criterion in `docs/intent.md` from a user's point of view, including a keyboard-only pipeline move, an axe-core contrast check on every page, no console errors on any page, and the speed check.
