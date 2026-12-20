# The whole app

What every screen shares. The button that switches between light and dark mode is in [look-and-feel.md](look-and-feel.md).

## Requirements

### Every section

- **G1** The five sections are always one click away, and the current one is marked. The app opens on the Dashboard.
- **G2** Every section and every record has its own web address, so refresh, Back and bookmarks work. The browser's tab is named after the screen. An address that doesn't exist, or a record that's been deleted, shows a page that says so, with a link to the Dashboard.
- **G3** Every change is saved as soon as it's confirmed, and is still there after a refresh and a restart. A short message says it's done, and the screen stays where it was. Deleting a record from its own page goes back to its table.
- **G4** If a save fails, the form stays open with what was typed and says what went wrong, beside the field if it's about one. If the backend can't be reached, the screen says so and what to check, with a button to try again. The same goes for a form's lists and for the delete message.
- **G5** Every screen makes sense with no records: it says what will appear there and, where it fits, has the button to add the first one.
- **G6** Everything can be reached and used from the keyboard, with a visible focus. A state such as late or overdue is always written as well as colored.

### Overall

- **N1** With 500 organizations, 500 contacts, 500 deals and 3,000 activities, a screen shows its data within 1 second, and a card move, search or sort responds within 0.1 seconds.
- **N2** It works with no internet connection once installed.
- **N3** It's made to run the same way on Mac, Linux and Windows, with the same commands.
- **N4** It's designed for screens 1280 pixels wide or more, where nothing scrolls sideways and all six pipeline columns fit.
- **N5** There are no errors in the browser's console.

## Layout

- **Navigation:** along the top, with the current section in a pill. On the right is today's date, then the button that changes the mode, at the very end. It's an icon, a moon in light mode and a sun in dark mode, and it's named for what it does: "Switch to dark mode" or "Switch to light mode". The name shows on hover.

## Loading and saving on screen

- After any save, everything loaded counts as out of date and whatever is on screen loads again. That keeps every figure right without tracking which screens a change affects.
- The board is the exception. It shows the saved deals with the moves still being saved applied on top. Moves are saved one at a time, in order, and the deals load again once none are waiting. Nothing on the board changes while a card is being dragged.
- If the backend doesn't answer, the screen keeps trying for about 5 seconds before it says so, because the app may still be starting.
- The forms check the common mistakes before saving. The backend checks everything again.
- Search, sorting and pages happen in the browser.
