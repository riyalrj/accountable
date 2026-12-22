# Search

The search box in the top bar, which finds a record by its name and opens it. Each table also has its own search box, which looks through every column of that table. That one is T2, in [records.md](records.md).

## Requirements

- **F1** A search box in the top bar, on every screen, finds any organization, contact or deal by its name.
- **F2** It matches any part of a name and ignores capitals, including accented ones, so "café" finds "CAFÉ". Spaces before and after what's typed are ignored. Every character stands for itself, so "%" finds only names with a % in them. It gives the same results on the local app and the shared app.
- **F3** Results show as you type, from the first character, in a list under the box. They're grouped into organizations, contacts and deals, with up to 5 in each group. If a group has more, its heading says so, such as "Contacts, 5 of 12". Names that start with what was typed come first, then the rest, both in name order. Until the results for what's typed arrive, the last ones stay in the list so it doesn't jump, but none of them can be chosen, so Enter can't open one for what was typed before. Once the box has been emptied, such as by opening a result, they don't come back.
- **F4** Under each name is what tells it apart from others like it: an organization's industry, a contact's job title and organization, or a deal's organization and stage. Choosing a result opens its page and empties the box.
- **F5** If nothing matches, the list says so: Nothing is called "harbour". If the search can't be done, it says that instead, with a button to try again.
- **F6** It all works from the keyboard. The first result is picked out, the arrow keys move between results, Enter opens one and Escape closes the list. Screen readers are told how many were found, once the results for what's typed arrive.

What's typed isn't kept in the web address, and it's gone after a refresh.

## Layout

- **The box** is between the sections and the date, in the panel color, with a magnifying glass and the word "Search". Its name for screen readers is "Search organizations, contacts and deals", so it can't be confused with a table's own. It takes the room that's left, up to 280 pixels. At 1280 pixels wide that's between about 185 and 265, depending on how long the date is.
- **The list** is wider than the box, at 380 pixels, and lines up with its right edge. It floats over the page like a menu. A deal's stage is a small square in its color with its name beside it. The tint behind a badge would hardly show here in dark mode. It sits in the page just after the box, inside the top bar's area, so screen readers come to it next.
- **When the search can't be done,** "Try again" is the one entry in the list, so Enter runs it from the box, and so does a click.

## API

This is under `/api`. The errors, and what else every request shares, are in [architecture.md](architecture.md#api).

| Request | What it does |
|---|---|
| `GET` `/search?q=` | Up to 5 organizations, 5 contacts and 5 deals, with what's shown under each name and how many match in all. Blank text finds nothing, and more than 200 characters is refused. |

- The backend compares the names itself and doesn't leave it to the database, because SQLite and Postgres treat capitals differently. SQLite, for example, only knows the ones from A to Z.
- The browser waits until typing pauses for 0.2 seconds before it asks. An answer that arrives late never replaces a newer one.
