# Deals

The rules for a deal's stage, and the figures worked out from deals. The Deals table, form and record page are in [records.md](records.md), and the board is in [pipeline.md](pipeline.md).

## Requirements

### Deals and stages

These rules hold wherever the change is made: the board, the table, or the deal's page. "Today" is the date in the team's time zone, the same day for everyone, as [architecture.md](architecture.md#data) explains.

- **D1** When a deal's stage changes, its probability becomes the new stage's usual one. A probability set by hand stays until the next change of stage. Won and Lost are always 100% and 0%.

| New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|
| 10% | 25% | 50% | 75% | 100% | 0% |

- **D2** Moving to Won or Lost sets the close date to today. It can be edited afterwards, but it can't be blank or in the future. Moving out of Won or Lost keeps the date, so once that day has passed the deal shows as late until the date is edited.
- **D3** Moving to Won sets the main contact's status to customer, and so does adding a deal straight into Won. Moving out of Won doesn't change it back, and no other stage changes a contact's status.
- **D4** In the form, choosing a stage fills in its probability, and for Won or Lost today's date, where you can see them before saving. Choosing the original stage again brings back the deal's own values. A value you change in the form is the one that's saved, apart from the fixed probabilities for Won and Lost.
- **D5** An open deal whose close date is before today is late. It's marked "Late" beside its close date, wherever that's shown.

## Figures

Every screen uses these definitions.

- **Open deal:** one at New, Qualified, Proposal or Negotiation.
- **Expected revenue:** value times probability, added up over the deals, then rounded to the nearest dollar with halves rounded up. It's rounded once, at the end. The dashboard's figure and the one at the top of the board cover open deals only. A Won column's expected revenue equals its total, and a Lost column's is $0.
- **Revenue won and deals won in a month:** won deals whose close date is in that month. The 12 months include this one, which is part-way through. This month is the one it is in the team's time zone.
- **Funnel:** deals that are open now, or were won or lost in the last 12 months, at today's value.
  - A deal counts at every stage up to the furthest open stage it has been in, even if it skipped some or has moved back since.
  - A won deal counts at every stage including Won. A deal moved back out of Won doesn't count at Won.
  - A lost deal counts up to the furthest open stage it was in. If it was added straight into Lost, it counts at New.
  - The funnel's Won figure therefore equals the 12 months of the revenue chart added up.

## Data

`position` is explained in [pipeline.md](pipeline.md#data). What every table shares is in [architecture.md](architecture.md#data).

| Table | Fields |
|---|---|
| `deals` | id, name, organization_id, contact_id, stage, value, probability, close_date, position, created_at, created_by, updated_at, updated_by |

- **Value** is a whole number of US dollars from 0 to 999,999,999, with no cents. **Probability** is a whole number from 0 to 100.
- **Who added and last changed it** are links to `people`, in [sign-in.md](sign-in.md#data).

## API

Deals are listed, added, changed and deleted with the requests in [records.md](records.md#api), and moved on the board with the ones in [pipeline.md](pipeline.md#api). All of them are under `/api`. The errors, and what else every request shares, are in [architecture.md](architecture.md#api).

| Request | What it does |
|---|---|
| `GET` `/stages` | Each stage's name, order and usual probability, and whether it's open, so they're defined in one place. |

- A `PATCH` that changes the stage applies D1 and D2, unless it also gives a probability or close date. Won and Lost always save 100% and 0%.
