# Look and feel

Light and dark mode, and how the brand applies to every screen.

## Requirements

- **G7** The menu under your initials, on every screen, has a choice of theme: Light, Dark or System. Light and Dark put the app in that mode. System uses whichever mode the device is set to, and follows it if that changes while the app is open. Everything follows the theme, charts, dialogs and messages included, and the screen stays where it was.
- **G8** The theme is Light until another one is chosen. The choice is remembered in that browser after a refresh and a restart, and signing out, or loading or clearing the data, doesn't change it. The app opens straight in the right mode, without showing the other one first. The sign-in screen has no menu, but it's in the chosen theme too.

## Light and dark mode

- Every color is a token in `frontend/src/index.css`, with a light value and a dark one. Components use the token's name and never ask which mode is on, so none has a color of its own.
- The choice is kept in the browser's local storage. It's about the screen and not the business's records, so it isn't in the database or the API, and it belongs to the browser and not to the person. Another browser therefore starts in light mode, and another tab that's already open changes when it's refreshed. If the browser won't store it, the menu still works until the next refresh. A choice made with the old dark mode button still counts.
- The choice is read before the page is first drawn, so a dark screen never flashes white.
- The browser's own parts, such as scroll bars and the calendar on a date field, follow the mode too.

## Look and feel

The brand skill comes first. This is how it applies here. What's said here holds in both modes, unless it names one.

- **One idea throughout:** a shape in the stage's color is filled as far as the chance of winning. It's used for the dashboard's blocks, the board's column headings and cards, the Deals table, and the record pages, always with the figure beside it.
- **Page:** rounded panels with no outline. Space and the change of background separate things. No borders along one edge, and no gradients.

| Surface | Light mode | Dark mode |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels, cards, the search box and the circle with your initials | White | Black |
| Dialogs, menus, search results and a card being dragged | White | Midnight `#073B4C` |
| Messages and the figures shown on charts | Midnight with white text | Midnight with Sea Mist text |
| What's chosen: the current section, a filter, a type of activity, a theme | Midnight with white text | Sea Mist `#CDD8DB` with Midnight text |

- **Things that float:** in light mode a shadow lifts them. A shadow hardly shows in dark mode, so menus, search results, messages, chart figures and a card being dragged have a thin `#4A6A76` edge all the way round. Without it, a menu runs into the form it opens over, and a message fades into the Negotiation column. A dialog needs no edge, because the page behind it is darkened.
- **Type:** Instrument Sans for headings and text. JetBrains Mono for money, counts, percentages and dates. Instrument Serif at most once on a screen: the one line that explains how to read the blocks on the dashboard, or the squares on the board.
- **Buttons:** Sea Green with Midnight text for a screen's main action, and a quiet style for the rest. Delete is dark Raspberry with white text. Both colors are the same in dark mode.
- **Stage colors**, the same on the board, badges, pipeline visual and funnel, always with the stage's name beside them. They use the brand's first four colors for the open stages. Won and Lost change in dark mode, because Midnight almost disappears on black:

| | New | Qualified | Proposal | Negotiation | Won | Lost |
|---|---|---|---|---|---|---|
| Light mode | Sea Green `#06D6A0` | Marigold `#FFC145` | Coral `#F78C6B` | Cerulean `#118AB2` | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Dark mode | Sea Green `#06D6A0` | Marigold `#FFC145` | Coral `#F78C6B` | Cerulean `#118AB2` | Sea Mist `#CDD8DB` | `#4A6A76` |
| Tint in dark mode | `#02382A` | `#423212` | `#482920` | `#084054` | `#3A484E` | `#1F3038` |

- **Tints** are behind board columns and badges, and fill the part of a block or a card's square that isn't filled. In light mode they're the stage's color mixed with white. In dark mode they're mixed with black, and Cerulean's has less black than the others, because the usual mix comes out the same as the page background.
- **Contact status colors:** lead Coral, qualified Marigold, customer Sea Green. Qualified matches the stage of the same name.
- **Late and overdue:** Raspberry in its text shade, with the word and an icon. Nothing else uses Raspberry except delete and error messages, so it always means something needs attention.
- **Text shades**, all at least 4.5 to 1 on what's behind them: white and the page background in light mode, and black, the page background and Midnight in dark mode. The brand's colors are darkened for text in light mode and lightened in dark mode:

| Use | Light mode | Dark mode |
|---|---|---|
| Main text | Midnight `#073B4C` | Sea Mist `#CDD8DB` |
| Quieter text | `#4A6A76` | `#9AB0B8` |
| Sea Green as text or a thin line | `#04795B` | `#51E2BD` |
| Cerulean as text, or the ring around what has the focus | `#0D6E8E` | `#64B3CD` |
| Raspberry as text | `#C2274D` | `#F587A1` |

- **Text on a color** is the same in both modes: Midnight on Sea Green, Marigold and Coral, and white on Cerulean and Raspberry. White on the brand's own Cerulean (3.96 to 1) and Raspberry (3.62 to 1) is too faint for small text, so behind that they're `#0D6E8E` and `#C2274D`.
- **Charts:** never more than one vertical scale, with its money shortened but still in dollars, such as `$40K`, and faint gridlines. Bars have a small gap between them. In light mode, a figure shown on hover has a thin white edge, so it stands out where it crosses a dark bar.
- **Dates:** "Dec 22", with the year added when it isn't this one. Dates and times are in the team's time zone.
- **Words:** plain and short, no exclamation marks. Money always has its dollar sign.
- **Movement:** small and quick, and turned off for people whose computer asks for less motion.

## How the screens are laid out

The look started from mockup 2 in `docs/mockups/`, which the product owner chose. This is what was built.

Each layout is in its own area's file: the navigation in [app.md](app.md#layout), the sign-in screen and the menu in [sign-in.md](sign-in.md#layout), the search results in [search.md](search.md#layout), the dashboard and its charts in [dashboard.md](dashboard.md#layout), the tables and record pages in [records.md](records.md#layout), and the board in [pipeline.md](pipeline.md#layout).
