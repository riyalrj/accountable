# Dashboard

How its figures are worked out, the funnel included, is in [deals.md](deals.md#figures). How follow-ups and timeline entries work is in [activities.md](activities.md).

## Requirements

- **H1** Four headline figures: revenue won this month and deals won this month, each with last month's below it, open pipeline value with the number of deals, and expected revenue.
- **H2** A line chart of revenue won for each of the last 12 months.
- **H3** A bar chart of deals won for each of the last 12 months.
- **H4** A pipeline visual: the open value at each of the four open stages, with the expected part of it shown inside.
- **H5** A sales funnel: the value that reached each stage from New to Won.
- **H6** The whole team's follow-ups not yet done, soonest date first, so overdue ones are at the top. Each shows its description, who or what it's for and its date, such as "3 days overdue", "Today" or "Dec 22". The first 8 show, with a button to show them all.
- **H7** The latest 10 entries across all contacts and deals, stage changes included, each linked to its record and with the name of who added it or made the move.
- **H8** The exact figure for any point, bar, block or funnel step shows on hover and from the keyboard.

## Layout

- **Dashboard, from the top:**
  - The open pipeline, which leads, with expected revenue beside it. Below them is a block for each open stage: its width is the stage's value, and the filled part is the expected revenue. A block is at least 150 pixels wide, so a small or empty stage can still be read.
  - Revenue won and deals won, each above its own chart, with the funnel running left to right below them. Follow-ups are alongside, and showing them all scrolls that list so the page keeps its height.
  - Recent activity, in two columns. Under each entry are the record's name and then the teammate's, in quieter text.
- **Charts:** the revenue line is Sea Green in its text shade, with the best month's figure written on it. Its last stretch is dashed, because this month isn't over. The deals won bars are in Won's color, Midnight in light mode and Sea Mist in dark mode, with the count on top, so they need no scale.

## API

This is under `/api`. The errors, and what else every request shares, are in [architecture.md](architecture.md#api).

| Request | What it does |
|---|---|
| `GET` `/dashboard` | Everything the dashboard shows, in one response. |
