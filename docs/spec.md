# Spec: Accountable

The spec describes the whole product as it stands today: the problem it solves, what it does and how it's built. This page is the summary. The detail is in `docs/specs/`, with one file for each area.

Read this page first, then only the area files your change touches. When a change alters what any of them says, it updates them too, and this page if the summary or the index is affected.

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

## The areas

| File | What it covers | Requirements |
|---|---|---|
| [app.md](specs/app.md) | What every screen shares: the navigation, web addresses, saving and loading, errors, empty screens, the keyboard, speed and screen size | G1 to G6, N1 to N5 |
| [records.md](specs/records.md) | Organizations, contacts and deals: what each one needs, and their tables, search, forms, deleting and record pages | T1 to T8, P1 to P3 |
| [deals.md](specs/deals.md) | The rules for stages, probability, close dates and late deals, and the figures every screen uses | D1 to D5 |
| [activities.md](specs/activities.md) | Notes, calls and emails, follow-ups, and the timelines on record pages | P4, A1 to A4 |
| [pipeline.md](specs/pipeline.md) | The board: its cards, totals, moves and Undo | B1 to B8 |
| [dashboard.md](specs/dashboard.md) | The headline figures, charts, funnel, follow-ups and recent activity | H1 to H8 |
| [look-and-feel.md](specs/look-and-feel.md) | Light and dark mode, and how the brand applies: colors, type, wording and movement | G7, G8 |
| [data-commands.md](specs/data-commands.md) | The sample data, `npm run seed`, `npm run clear` and the copies they save | C1 to C4, S1 to S4 |
| [architecture.md](specs/architecture.md) | How the parts fit together, the settings, privacy, what all the data and the whole API share, and the libraries | |

Each requirement has a number, which the code and the tests refer to. Keep a number's meaning when its wording changes, and give a new requirement a new number. The table shows which file each number is in.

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
