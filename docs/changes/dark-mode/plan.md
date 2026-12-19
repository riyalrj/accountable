# Plan: dark mode

How to build what's in `docs/changes/dark-mode/intent.md` and `docs/spec.md`. G7 and G8 are the spec's requirement numbers, and its "Light and dark mode" and "Look and feel" sections have the colors. The brand is in `.claude/skills/brand/SKILL.md`.

Most of the work is in the colors that exist today. Several do two jobs: white is the color of a panel and also of text on a dark pill, and Midnight is the main text and also the pill itself. Dark mode needs those to go different ways. So the plan first gives each color one job without changing how anything looks, then adds the dark values.

## Files that change

Only the frontend changes. The backend, the API, the database and the packages stay as they are.

### New

| File | What it's for |
|---|---|
| `frontend/src/components/mode-button.tsx` | The button: its icon and name, switching the mode, and keeping the choice |
| `frontend/src/components/mode-button.test.tsx` | Its unit tests |
| `e2e/mode.spec.ts` | The end-to-end tests for G7 and G8 |
| `docs/changes/dark-mode/*.png` | `dashboard-light`, `dashboard-dark`, `pipeline-light` and `pipeline-dark`, for the intent's third success criterion |

### Where the mode is set

| File | What changes |
|---|---|
| `frontend/index.html` | Links to `src/index.css`, so the styles are there for the first draw. A few lines of script before it read the saved choice and mark the page as dark. |
| `frontend/src/main.tsx` | No longer imports `index.css`, because the page links to it |
| `frontend/src/index.css` | Every color gets a light and a dark value, and one job. The tints for stages and statuses all move here. |
| `frontend/src/components/layout.tsx` | Shows the button after today's date. The current section and the messages use the new color names. |

### Where a color gets its new name

| Files | What they use now, and what they'll use |
|---|---|
| `panel`, `record-table`, `search-box`, `states` and `board/board-column` in `components/`, and `pages/not-found` | White becomes `panel`. The board's scroll bar color moves to `index.css`. |
| `ui/dialog`, `ui/popover` | White becomes `floating`. The dark layer behind a dialog becomes `overlay`. Dialogs get a shadow of their own, because the one they share with menus gains the edge. |
| `board/board-card` | `panel`, and `floating` with an edge while it's dragged |
| `ui/tooltip` | Midnight with white text becomes `message` and `on-message`, with `figure-edge` round it |
| `activity-form`, `pages/contacts` | Midnight with white text becomes `chosen` and `on-chosen` |
| `ui/button` | White becomes `panel`, and Sea Mist on hover becomes `hover`. Text on Sea Green becomes `midnight`. Delete gets its own color, apart from Raspberry text. The hover colors written in the file move to `index.css`. |
| `ui/input` | Its hover color moves to `index.css` |
| `filled-shape`, `entry` | The color mixes written in the files move to `index.css`. The tick on a Sea Green circle becomes `midnight`, and the main text color while a done one is pointed at. |
| `charts/deals-won-bars` | The bars use `won` |
| `charts/revenue-line` | Its white points become `panel`, and the line down from a point becomes `guide` |
| `charts/pipeline-blocks` | A figure inside the filled part is `midnight`, or white for Negotiation as it is now. One above the filled part uses the main text color. |

The funnel, the badges, the timelines and the other forms already take everything from `index.css`, so they follow without a change.

### Checks and documents

| File | What changes |
|---|---|
| `eslint.config.js` | A rule that stops a color being written in a component: a hex code, a color function such as `color-mix`, the words "white" or "black" as a value, or Tailwind's `dark:`. It's how "colors stay in one place" is kept true after this change. |
| `e2e/accessibility.spec.ts` | Its checks of every screen, form and message run in both modes, with a few more states |
| `docs/STATUS.md` | Says dark mode is built |
| `docs/spec.md` | Already describes dark mode. It changes only if something is built differently. |

## Order of work

There are five phases. Each one ends with something that works and `npm run check:quick` passing, so it's a good place to commit. The product owner makes the commits. Write each phase's tests along with its code, and use the brand skill in every phase.

### How it works

- **One line for each color.** CSS has a function for this: `--color-panel: light-dark(#fff, #000)` gives the first value in light mode and the second in dark. Both values sit side by side, so a missing one is easy to see.
- **One switch.** The page is marked `data-mode="dark"` on its `<html>` element, or not marked at all. That mark sets the browser's `color-scheme`, which decides which value every color takes and also turns the scroll bars and the date calendar dark. Nothing else in the app needs to know the mode, apart from the button, which needs it for its icon and name.
- **One place for the choice:** `accountable-mode` in local storage. Anything other than `dark` means light.

This was tried on the running app before writing the plan, with nothing changed in the repo. Tailwind keeps both values as written. With the stylesheet linked and the app's own code held back, the first draw came after 0.2 seconds in the right color. Today nothing is drawn until the app's code has run, so a dark screen would open white. Six pictures in light mode, with the stylesheet linked and as it is now, were identical.

### The colors

These are all the colors in `index.css` after the change. The spec gives most of them. The ones marked * are details it leaves open, and their dark values come from the trial in the design step.

| Name | Light mode | Dark mode | Used for |
|---|---|---|---|
| `page` | `#f0f4f5` | `#04232e` | The page, and the fields and quiet buttons on a panel |
| `panel` | White | Black | Panels, cards, and the hover on the page's own links |
| `floating` | White | `#073b4c` | Dialogs, menus, a card being dragged |
| `message`, `on-message` | `#073b4c`, white | `#073b4c`, `#cdd8db` | Messages and the figures on charts |
| `chosen`, `on-chosen` | `#073b4c`, white | `#cdd8db`, `#073b4c` | The current section, a filter, a type of activity |
| `edge` | See-through | `#4a6a76` | Round menus, messages and a dragged card, 1.5 pixels |
| `figure-edge` | White | `#4a6a76` | Round a chart's figure, 2 pixels as now |
| `shadow` * | As now | Black at 50% | Under everything that floats |
| `overlay` * | As now | Black at 60% | The page behind a dialog |
| `ink` | `#073b4c` | `#cdd8db` | Main text |
| `quiet` | `#4a6a76` | `#9ab0b8` | Quieter text |
| `green-ink` | `#04795b` | `#51e2bd` | Links, ticks, the revenue line |
| `cerulean-ink` | `#0d6e8e` | `#64b3cd` | The focus ring, the bar that's pointed at |
| `alert` | `#c2274d` | `#f587a1` | Raspberry as text |
| `alert-wash` * | `#fbe9ed` | `#42141f` | Behind an error |
| `green-wash` * | `#e1f3ee` | `#05281f` | Under the revenue line |
| `line` * | `#e2e9eb` | `#17333d` | Gridlines |
| `guide` * | `#cdd8db` | `#0f5068` | From a point on the revenue line down to its month |
| `hover` * | `#cdd8db` | `#0f5068` | A quiet button that's pointed at |
| `field-hover` * | `#e6edef` | `#063040` | A field that's pointed at |
| `scrollbar` * | `#a9bbc1` | `#6a858f` | The board's scroll bars |
| `won`, `lost` | `#073b4c`, `#cdd8db` | `#cdd8db`, `#4a6a76` | The two stages that change |
| `circle` * | `#6a858f` | The same | Round a follow-up still to do |
| `delete`, `delete-hover` | `#c2274d`, `#a81f41` | The same | The Delete button |
| `green-hover` | `#05c291` | The same | The main button that's pointed at |
| `white`, `midnight`, `mist`, `green`, `marigold`, `coral`, `cerulean` | The brand's | The same | Stage and status colors, and text on them |

- **Tints.** Light mode has three strengths today: 26% for columns, badges and blocks, 32% for the empty part of a card's square, and 24% for a timeline icon. Won, Lost and an empty Lost square are exceptions. All of that stays in light mode. Dark mode uses the spec's one tint for each stage everywhere, and each status takes the tint of the stage it shares a color with.
- **Contrast.** Main, quieter and Raspberry text on the error background are 10.7, 6.9 and 6.6 to 1, and main and quieter text on a pointed-at field are 9.6 and 6.2. Quieter text on `hover` is only 3.9, so text there has to be the main color, as it is now.
- **Names.** It's `floating` because the app already has a shadow called `float`, and a color with that name would compete for the same class, `shadow-float`.

### Phase 1: pictures of light mode before anything changes

Nothing checks today that light mode keeps its look, and phase 2 touches most of its colors.

1. Write a script in `tmp/`, which git ignores, that opens the app on spare ports with its own database and takes pictures at 1440 pixels wide, with movement turned off.
2. Cover:
   - The five sections, a record page of each kind and the not-found page.
   - A form, a form with errors, an open menu, the delete message, a chart's figure, a point on the revenue line, a short message and one with Undo, and a card being dragged.
   - What changes when it's pointed at: each kind of button, a field, a table row, a section's name, a filter and a follow-up's circle, done and not done.
   - Every section with no records, and one with the backend stopped.
3. Run it twice, and check that both runs match exactly.

**Done when:** two runs of the unchanged app give identical pictures.

### Phase 2: one job for each color

Light mode only. Nothing should look different.

1. Rename and split the colors in `index.css` as in the table, with light values only, and move the tints and hover colors there.
2. Change the components in the second table of [Files that change](#files-that-change).
3. Add the ESLint rule last, once nothing breaks it.

**Done when:** every picture from phase 1 is identical, and the rule fails on a color added to a component on purpose.

### Phase 3: dark mode that can be switched on

Covers G7 and G8.

1. Add the dark values, and the mark on the page that chooses them.
2. Link the stylesheet from `index.html`, with the script that reads the choice before it. If the browser refuses to read local storage, the app opens in light mode.
3. Add the button at the right end of the navigation, close to the date. Its icon and name follow the spec, and the name is both its label and its `title`, like the app's other icon buttons. It stays the same button when it's pressed, so the keyboard focus stays on it. If the choice can't be saved, it still switches.
4. Write `mode-button.test.tsx` and `mode.spec.ts`.

**Done when:** both sets of tests pass, and light mode's pictures are identical apart from the right end of the navigation.

### Phase 4: every screen in dark mode

1. Go through everything in phase 1's list in dark mode, at 1280 and 1440 pixels wide, and fix what's missed. Look hardest at:
   - Anything still white or pale, and anything that has sunk into the black or the page.
   - A menu open over a form, and a message and a dragged card over the Negotiation column.
   - The board's scroll bars, and the calendar and its icon on a date field.
   - A block on the dashboard too empty to hold its figure, and a row, field and button that's pointed at.
   - The moment of switching. Some parts fade and others change at once. If that can be seen, stop the fades while the mode switches.
2. Run the accessibility checks in both modes.

**Done when:** `accessibility.spec.ts` passes in both modes, and every dark screen agrees with the spec's colors.

### Phase 5: finish

1. Compare light mode's pictures once more.
2. Run `npm run check`, and fix what it finds.
3. Take the four screenshots for the intent with the sample data, the dashboard as a whole page, and look at each one.
4. Check `docs/spec.md` against what was built, and update `docs/STATUS.md`. If `npm run check` now takes noticeably longer, correct the time in `AGENTS.md`.

**Done when:** all three success criteria in the intent are met, and the app is ready for the product owner's check at the end of [Proof](#proof).

## Risks

### What could go wrong

Most likely and most costly first.

| Risk | What we do about it |
|---|---|
| **Light mode changes by accident.** Nearly every color gets a new name, including ones that only show on hover. | Phase 2 changes nothing else, and its pictures have to match exactly. |
| **A color is missed and stays light in dark mode.** Some are easy to overlook, such as the white in the revenue line's points, which isn't written as a class or a code. | The ESLint rule finds colors left in components. The tests check each kind of surface, and phase 4 goes through every screen by eye. |
| **Text fades into its background.** Main text turns pale in dark mode, also where it sits on Sea Green, Marigold or Coral. | Text on those uses `midnight`, which never changes. The contrast checks run in both modes. |
| **The app opens white, then turns dark.** | The styles and the choice are in place before the first draw. A test holds back the app's own code and checks the background without it. |
| **Shapes disappear.** Axe checks text and not shapes, so a gridline, a ring or a tint that can't be seen passes. | The dark values were measured, and most were seen on screen in the design step. Phase 4 starts with the ones that weren't: `field-hover`, `scrollbar`, `guide`, `figure-edge`, and the squares on the board's cards, which were a little lighter in the trial. |
| **An older browser doesn't know `light-dark()`.** It needs Chrome 123, Firefox 120 or Safari 17.5, all from 2024 or earlier. Without it the app would have no colors. | Accept it. Tailwind already needs browsers from 2023 or later. If it's ever a problem, the dark values can move to a second block in the same file. |
| **Another project uses the same storage.** Local storage belongs to the address, and `localhost:5173` is Vite's usual one. | The name includes the app's. On another port, the app starts in light mode. |
| **The pictures differ for other reasons.** The sample data is dated from the day it's loaded. | Compare on the same day. If the build runs past midnight, take the first set again from the commit before the build. |
| **The new button upsets other tests**, because it's one more stop for the Tab key and one more button on every screen. | Run the whole end-to-end suite in phase 3 as well as at the end. |

### What this could break

- The date in the navigation moves left to make room for the button. Nothing below the navigation moves.
- No data is at risk. Nothing here reads or writes the database.

### What we decided against

- **A library for the mode**, such as `next-themes`. This takes one small component and a few lines in `index.html`, so there's no case for a dependency.
- **Tailwind's `dark:` classes.** They would spread dark colors across every component, which the intent rules out.
- **A second block of dark values.** A color missed from it would keep its light value without anyone noticing.
- **Following a change in another open tab.** The spec says it changes when refreshed.
- **Keeping the pictures as a permanent test.** Windows and GitHub's Linux draw text differently, and the dates in the sample data move every day. The tests check the colors instead.

## Proof

`npm run check` runs everything here except the last two lists. A requirement counts as done when its tests pass and it has been seen working in the browser.

### Unit tests, with Vitest

| File | What it proves |
|---|---|
| `mode-button.test.tsx` (new) | It starts as "Switch to dark mode". Pressing it marks the page as dark, keeps the choice and changes its name, and pressing it again puts everything back. The focus stays on it. On a page that opened dark, it starts as "Switch to light mode". If the choice can't be saved, it still switches. |
| `app.test.tsx` | The button is there when the backend can't be reached. |

The other unit tests check what's shown and what's saved, so they should pass unchanged. No backend test changes.

### End-to-end tests, with Playwright

They press the button to change the mode, as a person would, and don't write to local storage themselves.

| File | What it proves |
|---|---|
| `mode.spec.ts` (new) | **G7:** the button is on all five sections, a record page of each kind and the not-found page, and the mode carries across them. Switching on Contacts with a search, a filter and the page scrolled down leaves all three as they were. It works from the keyboard. |
| | **G8, the default:** the app opens in light mode, even on a computer set to dark. |
| | **G8, remembered:** dark is still there after a refresh, in a new tab and after the browser is closed and opened again, and after `npm run clear` and `npm run seed`. Going back to light is remembered too. |
| | **G8, the first draw:** with the app's own code held back, the background is already the dark one. |
| | **Colors:** in each mode, the page, a panel, a card, a dialog, a menu, a dragged card, a message, a chart's figure, the current section, a chosen filter and the Won bars have the spec's colors, and the browser's own parts are told the mode. |
| | **Storage refused:** the app opens without an error, and the button still works. |
| `accessibility.spec.ts` | Everything it checks today, in both modes: every screen, record page, form, delete message and the Undo message. New in both modes: an open menu, a form with errors, a chart's figure, a chosen filter and a card that's been picked up. |
| `layout.spec.ts` | Nothing scrolls sideways at 1280 and 1440 pixels wide. It doesn't change, and it now covers the navigation with the button in it. |

The first-draw test should only delay the app's code. If it answers for the page itself, Chrome blocks Vite's own connection, and the test fails on the console error.

### Where each point is proved

| Point | Proof |
|---|---|
| G7 | `mode`, `mode-button` |
| G8 | `mode`, `mode-button` |
| Light mode looks as it does today | The pictures in phases 2, 3 and 5, and the light colors in `mode` |
| Colors stay in one place | The ESLint rule |
| Text has enough contrast in dark mode | `accessibility` |
| Charts, dialogs and messages follow | `mode`, `accessibility` |
| No new dependencies | Neither `package.json` file changes |
| Success criteria 1 and 2 in the intent | `npm run check`, which includes `mode` |
| Success criterion 3 | The four screenshots |

### Checked by hand during the build

- Light mode's pictures from before and after, which have to be identical apart from the right end of the navigation.
- Every screen in dark mode, as listed in phase 4.

### Checked by the product owner

1. Start the app. It opens in light mode and looks the way it did, with a moon at the right end of the navigation.
2. Switch to dark mode, and go through all five sections and a record page of each kind.
3. On the dashboard, point at the charts, the blocks and the funnel.
4. On the board, drag a card across the Negotiation column to Won, and look at the message before you press Undo.
5. Open a deal's form, a list in it and the calendar on its date. Then start deleting a deal, and cancel.
6. Refresh, then close the browser and open the app again. It should open dark, without a white flash.
7. Switch back to light mode, and refresh.
