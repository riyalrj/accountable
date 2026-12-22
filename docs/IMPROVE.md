# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Include what only cost time, such as a check that had to run again. Most of this isn't written down, so search the coding agent's record of every session on this change. Claude Code keeps one `.jsonl` file for each session in `~/.claude/projects/`, with the branch on every line as `gitBranch`. The summaries it writes when a session is compacted list the errors so far, and the check at the end of a turn sends back each failure as a message that starts with "Stop hook feedback".
2. Count each mistake, with the list below. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, or to the message a check gives when it fails. Then bring the mistake back for a moment, to see that the correction works. For a correction in words, put the mistake back without committing it, and have the reviewer or ui-check look at only that. Write it as new code: taken out of code that works, it gets caught as a weakened test, which proves nothing. Claude Code reads the files in `.claude/agents/` when a session starts, so to try a change to one in the same session, have a general agent read the file and follow it.
3. Remove anything out of date. Read AGENTS.md, docs/REVIEW.md, docs/STATUS.md and docs/TECH_STACK.md for this, and check what they say against the code.
4. Improve this file, so that the next round makes a better change. Add new mistakes to the list, and take off the ones that now have a correction. Keep this as the last step.

## Mistakes to watch for

These have no correction yet. If one happens again, it needs one.

- **A library's own styles beat ours** (dark mode). The message library's styles are outside Tailwind's layers, so our classes lost to them without an error.
- **Unused code that the linters can't see:** an exported function (MVP) and a color in `index.css` (dark mode). They only look for unused names within a file. That's twice, so it needs a correction now. knip finds unused exports and files, but adding it to the checks needs the person's OK.
- **The reviewer couldn't run `git diff`** (multi-user). The RTK hook in the person's own Claude Code settings rewrote it as `rtk git diff`, which the reviewer's hook refuses. It read whole files instead, so it couldn't compare them with `main` line by line.
- **A file saved in Windows' own encoding** (multi-user). A Python script that edited `test_records.py` wrote it as cp1252, so "Émile" stopped it loading. Open files with `encoding="utf-8"`.
- **A check and the code it guards read a value differently** (multi-user, found in review). The settings check split the database address at the last @, and the connection at the first, so a password with an @ passed the check, and part of it could appear in an error message.
- **Old results that can still be chosen** (multi-user, found in review). While the answer for new text was on its way, the search showed the last one, and Enter opened its first result.
