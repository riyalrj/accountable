# Organizations, contacts and deals

What each record needs, and the tables, forms and record pages. The rules for a deal's stage, probability and close date are in [deals.md](deals.md), timelines are in [activities.md](activities.md), and finding a record from any screen is in [search.md](search.md).

## What each record needs

- Only a name is required for an organization or a contact. A deal needs a name and a value, and an activity needs a description.
- A new contact starts as a lead, and a new deal starts at New.
- A deal's main contact can work for a different organization, such as a consultant.

## Requirements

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
- **P5** All three pages say who added the record and when, such as "Added by Alex Rivera, Dec 2". If it's been changed since, they also say who last changed it and when. What counts as a change is in [sign-in.md](sign-in.md#who-added-and-changed-what).

The lists of linked records are plain lists of links, without search or sorting. A detail that's blank says "Not set". Websites open in a new tab, and a contact's email and phone number are links.

## Layout

- **Tables:** the screen's name and count, then the search box and the add button, with the status filter beside the name on Contacts.
- **Record pages:** details on the left, ending with who added and last changed the record in quieter text. A contact's deals are below them. On the right is the timeline, or an organization's deals and contacts.

## Data

The `deals` table is in [deals.md](deals.md#data). What every table shares is in [architecture.md](architecture.md#data).

| Table | Fields |
|---|---|
| `organizations` | id, name, website, industry, notes, created_at, created_by, updated_at, updated_by |
| `contacts` | id, name, email, phone, job_title, organization_id, status, created_at, created_by, updated_at, updated_by |

- **Links:** the database enforces T8. Organization and main contact links are emptied when the record they point to is deleted. Activities and stage changes are deleted with the contact or deal they belong to.
- **Who added and last changed it** are links to `people`, in [sign-in.md](sign-in.md#data).
- **Industry** is free text, with suggestions from the industries already used.
- **Website** gets `https://` added if it's missing, and only web addresses are accepted. **Email** has to look like an email address.

## API

These are under `/api`. The errors, and what else every request shares, are in [architecture.md](architecture.md#api).

| Request | What it does |
|---|---|
| `GET`, `POST` `/organizations`, `/contacts`, `/deals` | List all, or add one. The deals list serves both the table and the board. |
| `GET`, `PATCH`, `DELETE` `/organizations/{id}`, `/contacts/{id}`, `/deals/{id}` | One record with its linked records, the names of who added and last changed it, and the counts the delete message needs. `PATCH` takes only the fields that changed. |
