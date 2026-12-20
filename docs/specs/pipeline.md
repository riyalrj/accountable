# Pipeline

The board. What a change of stage does to a deal, and how expected revenue is worked out, are in [deals.md](deals.md). How the board adds up its totals is in [architecture.md](architecture.md#how-it-fits-together), and how it saves moves is in [app.md](app.md#loading-and-saving-on-screen).

## Requirements

- **B1** Six columns, New, Qualified, Proposal, Negotiation, Won and Lost, with each deal as a card. A card shows the deal's name, organization, value, probability and close date, and opens the deal's page when clicked.
- **B2** A card can be dragged to any place in any column, including the empty space below the last card. It stays exactly where it was dropped after a refresh, unless a teammate has moved cards since.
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

## Layout

- **Board:** the page itself doesn't scroll. Each column is tinted with its stage's color and scrolls by itself, with its heading fixed at the top. Cards are all the same height, with a small filled square beside the value, probability and close date.
- **Large amounts on the board:** a card shows a short figure such as $1.25M from a million dollars, and a column's heading does from ten million, because the whole one doesn't fit. Pointing at it shows the whole figure.

## Data

`position` is in the `deals` table, in [deals.md](deals.md#data), and `before` is in `stage_changes`, in [activities.md](activities.md#data).

- **Position** is a card's place in its column, counted from 0 at the top. A move renumbers the columns it touches, in the same save as the stage change. The place is counted in the column as it's saved at that moment. If a teammate has changed the column since the board was loaded, the card can land beside different ones, and the board shows them once it loads again.
- **Before** holds what a move to Won or Lost on the board replaced: the deal's position, probability and close date, and who the main contact was and their status. Undo reads it from here. It goes ahead only if this is the deal's latest stage change, the close date is still the day of the move, in the team's time zone, and the main contact is the same person. It works the same when a teammate made one of the moves. If a later win keeps the contact a customer, their old status is handed on to that win's own `before`.

## API

These are under `/api`. The errors, and what else every request shares, are in [architecture.md](architecture.md#api).

| Request | What it does |
|---|---|
| `POST` `/deals/{id}/move` | Takes a stage and a position. Used by the board. Returns the deal, the id of the stage change, if there was one, and the name of the contact it made a customer, if it did. |
| `POST` `/stage-changes/{id}/undo` | Puts back what a move to Won or Lost changed, and removes the entry. |

- A position is counted after the card has been taken out of its old place. One past the end of the column means the end.
