# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

The toggle is one icon button at the right end of the navigation bar, beside today's date: a moon in light mode and a sun in dark mode. Its name says what it does, such as "Switch to dark mode", for screen readers and on hover.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- In dark mode, panels and cards are black, as the brand skill says. Anything that floats above them, such as dialogs, menus, messages and the figures shown on charts, is Midnight `#073B4C` with Sea Mist text, because a shadow doesn't show on black.
- In dark mode, Won is Sea Mist `#CDD8DB` and Lost is a muted blue-gray, about `#4A6A76`, because Midnight almost disappears on black. The deals won bars change with Won. The other four stages keep their colors.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
