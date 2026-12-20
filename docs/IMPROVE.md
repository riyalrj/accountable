# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Include what only cost time, such as a check that had to run again. Most of this isn't written down, so search the coding agent's record of every session on this change.
2. Count each mistake, with the list below. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, or to the message a check gives when it fails. Then bring the mistake back for a moment, to see that the correction works.
3. Remove anything out of date. Read AGENTS.md, docs/REVIEW.md, docs/STATUS.md and docs/TECH_STACK.md for this, and check what they say against the code.
4. Improve this file, so that the next round makes a better change. Add new mistakes to the list, and take off the ones that now have a correction. Keep this as the last step.

## Mistakes to watch for

These have no correction yet. If one happens again, it needs one.

- **The secret scan runs before the tests** (dark mode). A browser test left a copy of Chrome's profile in `test-results/`. `npm run check` passed, then the next check failed on the keys in it.
- **A library's own styles beat ours** (dark mode). The message library's styles are outside Tailwind's layers, so our classes lost to them without an error.
- **Unused code that the linters can't see:** an exported function (MVP) and a color in `index.css` (dark mode). They only look for unused names within a file.
- **A color read part-way through a fade** (CI). The accessibility tests now wait for fades to finish. Other tests that read a color may need to.
