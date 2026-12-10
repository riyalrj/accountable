# Plan: dark mode

This plan builds the change in `docs/changes/dark-mode/intent.md`. The spec describes the result: decisions 11 to 13, R-MODE-1 to R-MODE-4, the mode toggle in 3.7 and the token tables in 3.8.

- **References.** R-... and decision numbers point to `docs/spec.md`. SC1 to SC4 are the intent's success criteria.
- **Plan decisions.** Where the spec leaves a choice open, this plan makes it and marks it **Plan decision**. Each one goes into the spec in the phase that builds it.
- **No new dependencies.** The toggle, the stored choice and the contrast maths in the tests together come to about 100 lines. Libraries like `next-themes` are built for server rendering, which this app doesn't do.
- **No server change.** Nothing in `backend/` changes.

## 1. Files that change

### Docs

| File | New or changed | What changes |
|---|---|---|
| `docs/mockups/c-midnight-band-dark.html` | New | Mockup C's dashboard and pipeline in dark mode, using the dark values in spec 3.8, with the toggle at the foot of the rail. One card menu is open and one chart tooltip is showing, so the `raised` surface can be judged. Has its own dark colors; `shared/base.css` and mockups A, B and C don't change |
| `docs/mockups/c-midnight-band-dark-dashboard.png`, `c-midnight-band-dark-pipeline.png` | New | Screenshots of the dark mockup at 1440×900 |
| `docs/spec.md` | Changed | Any choice the user changes when approving the mockup (decision 12, 3.8). The plan decisions below: the stylesheet linked from `index.html`, the extra tokens, the new tests in 3.12 |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | New | SC3 |
| `docs/STATUS.md` | Changed | What's built, what was checked, the last full check |

Not changed: `docs/TECH_STACK.md` (no new library), `AGENTS.md`, `README.md`, `backend/`, `package.json`.

### `frontend/`

| File | New or changed | What changes |
|---|---|---|
| `index.html` | Changed | A short inline script in `<head>` reads `accountable-theme` from `localStorage` inside `try`/`catch` and sets `data-theme="dark"` on `<html>` (decision 11). Below it, a `<link rel="stylesheet">` to `/src/styles.css` (Plan decision 1) |
| `src/main.tsx` | Changed | Drops `import './styles.css'` (now linked from `index.html`). The Toaster's style uses `raised` for its background and the shadow token |
| `src/styles.css` | Changed | `@theme static` (Plan decision 2) with every token in spec 3.8 at its light value, then a `[data-theme='dark']` block with the dark values and `color-scheme: dark`. Every class in the file uses tokens only: `.band` uses `band`, `.btn-primary` uses `on-accent` and `sea-green-hover`, `.btn-quiet:hover` uses `hover`, `.btn-danger:hover` uses `raspberry-hover`, focus rings use `focus`, `.popover` uses `raised`, `.field-error` uses `raspberry-text`. Tags mix their color into `panel` by a token amount (Plan decision 4) |
| `src/lib/theme.ts` | New | `THEME_KEY`, `currentTheme()` (reads `data-theme` on `<html>`), `setTheme(mode)` (sets the attribute and stores the choice; a storage error is caught and ignored) |
| `src/components/layout/ModeToggle.tsx` | New | The "Dark mode" toggle button: Lucide `Moon` above the label, `aria-pressed`, moon in Sea Green when pressed (spec 3.7) |
| `src/components/layout/Rail.tsx` | Changed | The rail's inner column fills the window height (`h-screen`, flex column), with the toggle pinned at its foot. `bg-ink` becomes `bg-band` for the current section and the wordmark tile |
| `src/lib/stages.ts` | Changed | Stage and status colors become token references: `color: 'var(--color-stage-won)'`, `onFill: 'var(--color-on-stage-won)'`, and so on. Negotiation's heading fill stays `cerulean-strong` (Plan decision 5) |
| `src/components/charts/chartParts.tsx`, `RevenueChart.tsx`, `DealsWonChart.tsx`, `StageBar.tsx` | Changed | The hex constants become `var(--color-...)` strings: `grid`, `track`, `cursor`, `chart-hover`, `ink`, `ink-muted`, and `panel` for the hollow current-month point and column (Plan decision 3) |
| Text in `cerulean-strong` or `raspberry-strong` | Changed | Moves to `cerulean-text` or `raspberry-text` (decision 13): `Muted.tsx`, `DealList.tsx`, `dialogs/Field.tsx`, `table/RowActions.tsx`, `timeline/TimelineEntry.tsx`, `NotFound.tsx`, `ContactPage.tsx`, `DealPage.tsx`, `DealsPage.tsx`, `pipeline/DealCard.tsx`, `pipeline/PipelineColumn.tsx`, `dashboard/FollowUps.tsx` |
| Other literal colors | Changed | `ConfirmDelete.tsx`, `FormDialog.tsx` (overlay `bg-ink/45` becomes `bg-overlay`), `DashboardBand.tsx` (Raspberry dots), `PipelinePage.tsx` (the band bar's track), `timeline/icons.tsx` (tint mixed into `panel` by a token amount), `timeline/ActivityDialog.tsx` (checkbox accent), `pickers/Picker.tsx` (highlighted option outline uses `focus`) |
| `src/test-setup.ts` | Changed | After each test, clears `localStorage` and removes `data-theme` from `<html>` |
| `src/test/contrast.ts` | New | Test helper: WCAG relative luminance and contrast ratio, and an sRGB mix to match `color-mix()` |
| `src/lib/theme.test.ts`, `src/components/layout/ModeToggle.test.tsx`, `src/styles.test.ts`, `src/colors.test.ts` | New | See Proof |
| `src/lib/stages.test.ts`, `src/pages/dashboard/dashboard.test.tsx` | Changed | See Proof |

### `e2e/`

| File | New or changed | What changes |
|---|---|---|
| `mode.spec.ts` | New | The toggle, remembering, no flash, blocked storage, every surface following the mode. See Proof |
| `look.spec.ts` | Changed | Every page and dialog runs in light and dark: axe, screenshots (`<name>-<width>-<mode>.png`) and the sideways-scrolling checks. Adds axe with a card menu open and a picker list open, in both modes (Plan decision 7) |
| `helpers.ts` | Changed | `startIn(page, mode)`: stores the mode with `page.addInitScript` before the page loads |

### Plan decisions

1. **The stylesheet is linked from `index.html`.** Today `styles.css` is imported by `main.tsx`, so in `npm run dev` the page has no CSS at all until the app's JavaScript runs: the window shows white first. A dark page would flash white on every load. A `<link>` in `<head>` blocks the first paint until the tokens are loaded, and the inline script above it has already set `data-theme`. Vite processes a stylesheet linked from `index.html` the same way, Tailwind included.
2. **`@theme static`.** By default Tailwind 4 only writes out the theme variables it sees used in class names. Tokens referenced only as `var(--color-stage-won)` inside TypeScript strings could be left out, leaving those colors blank. `static` writes every token.
3. **Charts take `var(--color-...)` strings.** Recharts passes them through to SVG attributes, and the browser resolves them, so the charts change mode at once with no re-render and no reading of computed styles.
4. **Tokens the spec doesn't list yet:** the tint amounts (`--tint-tag` 15% / 25%, `--tint-icon` 22% / 30%, from spec 3.8), the white washes on the band (`band-wash` and `band-wash-hover` for `.btn-on-dark`, `band-track` for the pipeline band's bar), and the segmented control's shadow. All are the same as today in light mode. They go into spec 3.8 in phase 2.
5. **Stage tokens:** `stage-<key>` for dots, bars and tag tints, and `on-stage-<key>` for text on the heading fill. Negotiation's heading fill is `cerulean-strong` in both modes, so it needs no token of its own.
6. **The `data-theme` attribute is the one source of truth on the page.** The inline script sets it from storage; React reads it when the toggle first draws and writes it when clicked. Radix dialogs, menus and toasts render in portals under `<body>`, so they follow the attribute on `<html>` with no extra code.
7. **axe also checks an open card menu and an open picker list.** The intent asks for every page and dialog. Menus and pickers sit on the new `raised` surface, which has the lowest contrast in dark mode (spec 3.8), so they're checked too.
8. **The light mode proof is a one-off comparison, not stored baselines.** Screenshots differ between Windows and CI's Linux (fonts, anti-aliasing), so stored baseline images would fail in CI. Instead, phase 2 takes screenshots of every screen before and after, on the same computer with the same data, and compares them byte for byte. The result goes in `docs/STATUS.md`.

## 2. Order of work

Each phase ends with `npm run check:quick` passing. The build doesn't start until the user approves the dark mockup.

### Phase 1: The dark mockup (approval gate)

1. Copy mockup C to `docs/mockups/c-midnight-band-dark.html` and give it the dark values from spec 3.8: page `#04232E`, black rail, panels and cards, the Midnight band, Won in Sea Mist, Lost in slate, tags at 25% on black with Sea Mist text, chart grid and track `#173540`, menus and tooltips on `raised` `#0C3341`. Draw the toggle at the foot of the rail, pressed.
2. Save the two screenshots at 1440×900, as for mockup C.
3. Show the user the screenshots and the file, with the choices the intent leaves to the mockup: the band, the Won stage, tags and charts.
4. **Stop until the user approves.** Any change they ask for goes into the mockup, decision 12 and spec 3.8 before phase 2.

### Phase 2: Tokens, with light mode unchanged

1. Before changing any code, take the "before" screenshots: a throwaway Playwright script in the scratchpad (not committed) against `npm run dev` on freshly seeded data, with the browser clock fixed (`page.clock`) so the greeting and dates don't move. Every page at 1440×900 and 1024×768, the New deal and delete dialogs, an open card menu, an open picker list, a chart tooltip and a toast.
2. Rewrite `styles.css` as `@theme static` with every token from spec 3.8 and Plan decision 4, at today's light values. No dark values yet.
3. Replace every literal color in the components and in the classes in `styles.css` with tokens, as listed in Files that change. Move text from the `-strong` shades to `-text`, the band and overlay from `ink` to `band` and `overlay`, and the charts and stages to `var(--color-...)`.
4. Add `colors.test.ts` and the light half of `styles.test.ts`; update `stages.test.ts`.
5. Take the "after" screenshots and compare. Every file must be identical. If one differs, find which token or class caused it and fix it; don't accept a small difference.
6. Add the new tokens to spec 3.8.

### Phase 3: Dark values and opening without a flash

1. Add the `[data-theme='dark']` block with every dark value, `color-scheme: dark`, and the dark shadows.
2. Add `lib/theme.ts`, the inline script and the stylesheet link in `index.html` (Plan decision 1), and remove the import from `main.tsx`.
3. Finish `styles.test.ts` (dark values and contrast) and add `theme.test.ts`.
4. Run the screenshot comparison again: light mode must still be identical, since the stylesheet now loads differently.
5. Check dark mode by eye by setting `localStorage` by hand in the browser, against the dark mockup.
6. Add Plan decision 1 to spec decision 11.

### Phase 4: The toggle

1. Add `ModeToggle` and pin it to the foot of the rail.
2. Add `ModeToggle.test.tsx`.
3. Add `e2e/mode.spec.ts`.
4. Check the rail at 1024×768 and 1440×900: the toggle stays at the bottom of the window while a long page scrolls, and nothing else in the rail moves.

### Phase 5: Every surface, checked in dark mode

1. Extend `look.spec.ts` to both modes and add the menu and picker checks (Plan decision 7). Fix whatever axe finds by changing token values, then update spec 3.8 to match.
2. Go through R-MODE-3's list by eye in dark mode against the dark mockup: the rail, bands, panels, tables, forms and the native date and time pickers, dialogs, menus, pickers, toasts, the server banner (stop the API to see it), both Recharts charts and their tooltips, the funnel, the stage bars, tags, timeline icons and the pipeline headings.
3. Look at axe's "needs review" contrast items for the dark run (text it couldn't measure, such as over `color-mix()` fills). Each one is either covered by `styles.test.ts` or checked by hand, and noted in `docs/STATUS.md`.

### Phase 6: Proof and finish

1. Save the four SC3 screenshots to `docs/changes/dark-mode/`: the dashboard and the pipeline in each mode, at 1440×900, from freshly seeded sample data.
2. Walk through the app by hand in both modes, the way a salesperson would (spec 3.12), with the console watched: switch modes on each section, reload, open every dialog, menu and picker, drag a card, mark a follow-up done, hover the charts.
3. Update spec 3.12 with the new tests, and check the rest of the spec still matches what was built.
4. `npm run check` passes (SC1).
5. Update `docs/STATUS.md`.

## 3. Risks

1. **A flash of light mode, or of a blank white page, on load.** In `npm run dev` the CSS arrives through JavaScript, so even with `data-theme` set early, the first paint has no colors. *Mitigation:* Plan decision 1, and an end-to-end test that holds back the app's JavaScript and checks the page is already dark.
2. **Light mode changes by accident** while every color moves to a token. A slightly wrong token, a changed shadow or a different `color-mix()` base would be hard to spot by eye. *Mitigation:* light mode is finished and compared byte for byte (phase 2) before any dark value exists, and compared again after the stylesheet moves (phase 3). `styles.test.ts` pins every light value to spec 3.8.
3. **Tailwind leaves out tokens it doesn't see used** (Plan decision 2). A missing stage token would leave a heading with no fill. *Mitigation:* `@theme static`, and `mode.spec.ts` reads the computed colors of the stage headings and tags in both modes.
4. **Colors scattered outside the tokens** come back over time, through a hex value in a chart prop or an inline style. *Mitigation:* `colors.test.ts` fails on any color literal outside the token blocks.
5. **Contrast that axe can't measure.** axe skips SVG text in the charts, and may mark text over `color-mix()` fills (tags, icon squares) as "needs review" instead of failing it. *Mitigation:* `styles.test.ts` works out every text and fill pair in spec 3.8 in both modes, tags and tints included; phase 5 checks axe's "needs review" items.
6. **Storage that throws** (a locked-down or private browser) could break the page before it draws, since the inline script runs first. *Mitigation:* `try`/`catch` in the script and in `setTheme`; unit and end-to-end tests with storage that throws.
7. **The storage key is written twice**, in the inline script and in `theme.ts`. *Mitigation:* a unit test reads `index.html` and checks it uses `THEME_KEY`.
8. **The toggle doesn't fit at the foot of the rail** at 768 px tall, or the rail scrolls with the page. *Mitigation:* `mode.spec.ts` checks the toggle is inside the window at both sizes after scrolling to the bottom of a long page.
9. **Slower test runs.** `look.spec.ts` runs twice as many pages. It took about a minute of the 4.4 minute Playwright run, so expect about one more minute. Acceptable for SC4.

### Decided against

- **Tailwind's `dark:` variant on each component.** It puts a second color in every class that has one, which is the scattered overrides the intent rules out.
- **Reading the tokens with `getComputedStyle` for the charts** and redrawing them when the mode changes. `var()` strings do the same with no code.
- **Syncing the mode between open tabs.** Not asked for; another tab picks up the choice when it reloads.
- **A separate `localStorage` read in React.** It could disagree with what the inline script already drew (Plan decision 6).

## 4. Proof

### Unit tests (Vitest, `frontend/src/`)

**`lib/theme.test.ts`** (R-MODE-2)
- `currentTheme()` is light when `<html>` has no `data-theme`, and dark when it's `dark`.
- `setTheme('dark')` sets `data-theme="dark"` on `<html>` and stores `dark` under `accountable-theme`; `setTheme('light')` removes the attribute and stores `light`.
- With `localStorage.setItem` throwing, `setTheme` still changes the attribute and doesn't throw.
- `index.html`'s inline script uses the same key as `THEME_KEY`, reads it inside `try`, and only accepts `dark`.

**`components/layout/ModeToggle.test.tsx`** (R-MODE-1, R-MODE-2)
- The "Dark mode" toggle is in the Sections navigation on every route: the dashboard, the three tables, the three record pages, the pipeline and the not-found page (fake API).
- It starts not pressed. A click presses it, sets `data-theme="dark"` and stores `dark`; a second click undoes both and stores `light`.
- Enter and Space each switch it, and focus stays on it.
- It starts pressed when `<html>` already has `data-theme="dark"`, as the inline script leaves it.
- With storage throwing, it still switches both ways, and nothing is logged.

**`styles.test.ts`** (R-MODE-4, R-A11Y-2, decisions 12 and 13). Reads `styles.css` and parses its two token blocks.
- Every token in spec 3.8 has its listed light value, so light mode keeps today's colors, and its listed dark value.
- Every token set in the dark block exists in the light block.
- Text contrast, in both modes, at least 4.5:1: `ink`, `ink-muted` and the five `-text` tokens on `panel`, `page` and `raised`; `on-accent` on Sea Green, Marigold and Coral; white on `cerulean-strong` and `raspberry-strong`; `mist` and white on `band`; each `on-stage-<key>` on its heading fill.
- Tags: for every stage and status, the tag text on its tint (the color mixed into `panel` by `--tint-tag`) is at least 4.5:1 in both modes.
- Non-text contrast at least 3:1: `focus` on `panel` and `raised`, `control` on `panel`, in both modes.
- Won and Lost in dark mode, as decision 12 sets them: Won is Sea Mist with Midnight text and Lost is `#52707A` with white text.

**`colors.test.ts`** (the intent's "colors in one place")
- No `.ts` or `.tsx` file in `src/` outside the tests holds a color literal (hex, `rgb()`, `rgba()`, `hsl()`, or a named color in a style).
- In `styles.css`, color literals appear only in the two token blocks.

**`lib/stages.test.ts`** (changed): each stage's and status's color, fill and text are the matching tokens; Negotiation's heading fill is `cerulean-strong`.

**`pages/dashboard/dashboard.test.tsx`** (added to): the revenue and deals-won charts draw their grid, axis labels and marks with `var(--color-...)` values (R-MODE-3).

Coverage stays at 80% or more for the frontend.

### End-to-end tests (Playwright, `e2e/`)

**`mode.spec.ts`** (new)
- **The toggle works and is remembered after a reload (SC2, R-MODE-1, R-MODE-2).** A fresh browser opens in light mode: the page is `#F0F4F5` and the toggle isn't pressed. Clicking it turns the page `#04232E` and the rail and panels black, without a reload (a value set on `window` before the click is still there). After a reload it's still dark and pressed. Moving to another section keeps it dark. Switching back to light and reloading opens light.
- **Opens straight in the chosen mode (decision 11).** With dark stored, the test holds back `/src/main.tsx` and loads the page. Before any app code has run (`#root` still empty), `<html>` already has `data-theme="dark"` and a `#04232E` background. The same test with nothing stored finds `#F0F4F5`.
- **A browser that won't store the choice (R-MODE-2).** With `localStorage` throwing, the app opens in light mode, the toggle switches to dark and back, there are no console errors, and a reload opens light.
- **On every page, at the foot of the rail (R-MODE-1, spec 3.7).** On each page, at 1440×900 and 1024×768, the toggle is visible and its bottom edge is near the bottom of the window, also after scrolling to the end of a long page. Tab reaches it, and Enter and Space each switch it.
- **Everything follows the mode (R-MODE-3).** In dark mode, measured from computed styles: the rail, a panel, a pipeline card and a dialog are black; the band is Midnight; the card menu, a picker list, a chart tooltip and a toast are `#0C3341`; the chart grid lines are `#173540`; the Won heading is Sea Mist with Midnight text and the Lost heading `#52707A` with white text; a date field and `<html>` have `color-scheme: dark`.

**`look.spec.ts`** (changed; SC4, R-MODE-4)
- Each of the eight pages passes axe (WCAG 2.2 A and AA) at 1440 px and is saved at both sizes, in light and in dark mode.
- No page scrolls sideways, and no pipeline column does, at 1440 and 1024 px, in both modes.
- The New deal dialog, the delete dialog and the not-found page pass axe in both modes.
- An open card menu and an open organization picker list pass axe in both modes (Plan decision 7).

Every other end-to-end test runs as before, in light mode, and must still pass.

### By hand

- **Light mode is unchanged (intent constraint):** the before-and-after screenshots in phases 2 and 3 are identical, file for file. The result goes in `docs/STATUS.md`.
- **Dark mode matches the approved mockup:** phase 5, screen by screen.
- **The walkthrough in both modes:** phase 6, with the console clean.
- **SC3:** the four screenshots are in `docs/changes/dark-mode/`.

### Done means

1. `npm run check` passes (SC1).
2. The new toggle-and-reload test in `mode.spec.ts` passes (SC2).
3. The dashboard and pipeline screenshots, light and dark, are in `docs/changes/dark-mode/` (SC3).
4. The axe checks on every page and dialog pass in dark mode as well as light (SC4).
5. Light mode's screenshots are identical before and after.
6. `docs/spec.md` describes what was built, and `docs/STATUS.md` says what was done and checked.
