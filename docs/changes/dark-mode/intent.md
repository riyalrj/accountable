# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice in this browser (localStorage), so the page opens straight in the chosen mode with no flash of light mode. No server or database change.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- Dark surfaces follow the brand: page `#04232E`, black panels and cards.
- The rest of the dark look (the Midnight band, the Won stage, which is Midnight and would vanish on black, tags and charts) is settled by a dark version of mockup C for the dashboard and the pipeline. The user approves it before the build starts, and the approved choices go into spec.md.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- Remembering the choice across browsers or computers.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. The existing axe checks (WCAG 2.2 A and AA, every page and dialog) also run in dark mode and pass.
