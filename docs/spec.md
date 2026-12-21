# Spec: Accountable

The spec describes the whole product as it stands today: the problem it solves, what it does and how it's built. This page is the summary. The detail is in `docs/specs/`, with one file for each area.

Read this page first, then only the area files your change touches. When a change alters what any of them says, it updates them too, and this page if the summary or the index is affected.

The stack is in `docs/TECH_STACK.md`, the brand is in `.claude/skills/brand/SKILL.md`, and how to run the app is in `docs/STATUS.md`.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies it deals with, who its contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next. When several people sell, each of them knows only their own part.

## The product

Accountable is a sales CRM for a small team, who share it on the web. Everyone signs in and works on the same records, and each record shows who added it. It does the everyday essentials of a CRM well, and it's meant to look sharp and be a pleasure to use, in a light or a dark theme. It's the first part of what will grow into a wider business management system.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, what has happened lately and what needs following up.
- **Organizations**: the companies the business deals with.
- **Contacts**: the people it deals with, including leads and customers.
- **Deals**: the potential sales, won and lost ones included.
- **Pipeline**: the same deals as cards on a board, with a column for each stage.

The top bar is on every screen once you've signed in. Besides the sections and today's date, it has a search box that finds any organization, contact or deal by name, and a menu under your initials with the theme and signing out.

It keeps four kinds of record:

| Record | What it is | What it holds |
|---|---|---|
| Organization | A company | Name, website, industry, notes |
| Contact | A person. A lead is a contact with the lead status, so there's no separate list of leads. | Name, job title, organization, email, phone, status (lead, qualified or customer) |
| Deal | A potential sale | Name, organization, main contact, stage, value, probability of close, close date (expected, or actual once it's won or lost) |
| Activity | Something that happened with a contact or a deal | Type (note, call or email), description, when it happened, and optionally a follow-up date and whether that's done |

Each one also keeps who added it and who last changed it.

It runs in two ways. The **shared app** is the one the team uses: it runs on Render, keeps its records in Postgres on Supabase, and people sign in with an email and a password. The **local app**, started with `npm run dev`, is for trying things out and for the tests: it runs on one computer with its own SQLite file and made-up teammates, and never touches Supabase. One time zone, the team's, `Asia/Kolkata`, decides what day it is for everyone.

## The areas

| File | What it covers | Requirements |
|---|---|---|
| [app.md](specs/app.md) | What every screen shares: the navigation, web addresses, saving and loading, several people at once, errors, empty screens, the keyboard, speed and screen size | G1 to G6, G9, N1 to N5 |
| [sign-in.md](specs/sign-in.md) | Signing in and out, giving your name, the menu under your initials, and who added and changed each record | U1 to U10 |
| [search.md](specs/search.md) | The search box in the top bar | F1 to F6 |
| [records.md](specs/records.md) | Organizations, contacts and deals: what each one needs, and their tables, each table's own search, forms, deleting and record pages | T1 to T8, P1 to P3, P5 |
| [deals.md](specs/deals.md) | The rules for stages, probability, close dates and late deals, and the figures every screen uses | D1 to D5 |
| [activities.md](specs/activities.md) | Notes, calls and emails, follow-ups, and the timelines on record pages | P4, A1 to A5 |
| [pipeline.md](specs/pipeline.md) | The board: its cards, totals, moves and Undo | B1 to B8 |
| [dashboard.md](specs/dashboard.md) | The headline figures, charts, funnel, follow-ups and recent activity | H1 to H8 |
| [look-and-feel.md](specs/look-and-feel.md) | The themes, light and dark mode, and how the brand applies: colors, type, wording and movement | G7, G8 |
| [data-commands.md](specs/data-commands.md) | The sample data, `npm run seed`, `npm run clear` and the copies they save | C1 to C5, S1 to S5 |
| [deployment.md](specs/deployment.md) | The local app and the shared app, `npm start`, the Supabase settings, the migrations and Render | R1 to R5 |
| [architecture.md](specs/architecture.md) | How the parts fit together, the settings for this computer, privacy, what all the data and the whole API share, the team's time zone, and the libraries | |

Each requirement has a number, which the code and the tests refer to. Keep a number's meaning when its wording changes, and give a new requirement a new number. The table shows which file each number is in.

## What it doesn't do

- Roles and permissions. Everyone can see, change and delete everything.
- A sign-up page, a password reset, signing in with Google or magic links, or changing your name once it's given.
- A full history of changes. It keeps who added a record, who last changed it and who moved a deal between stages.
- Giving a deal or a follow-up to a particular teammate.
- Showing a teammate's changes as they happen. They show when a screen is opened or refreshed.
- A time zone for each person.
- Moving records from the local app to the shared app, or loading or clearing the shared app's data with a command.
- A layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags, custom fields, or changes to the pipeline stages.
- Importing or exporting data.

### Known limits

- **The shared app's records have no backup.** Supabase's free plan doesn't make any, and `npm run seed` and `npm run clear` only copy the local file.
- **The free plans go to sleep.** Render's takes about a minute to wake after 15 minutes without visits. Supabase pauses a project after about a week with little use, and then the app doesn't work until someone restores the project in Supabase's dashboard.
- **Someone removed in Supabase can carry on for up to an hour,** until their sign-in next has to be renewed.
- **The app relies on sign-ups being turned off in Supabase,** and doesn't check that they are.
- **`npm start` uses the live data,** because there's one Supabase project.
- **The checks never try Postgres.** They run on SQLite, so the shared app has to be tried by hand with `npm start`.
- **Only Windows has been tested so far.** N3 still needs a run on a Mac and on Linux.
- **Copies of the database are never deleted automatically.** Clearing the local app's data still leaves earlier customer details in `data/backups/`.
- **Past midnight in the team's time zone, a screen that's already open keeps yesterday's "Late", "Today" and "overdue".** They change when it's opened again or refreshed. The date in the navigation changes by itself.
