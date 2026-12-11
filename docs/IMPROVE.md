# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. An instruction the person had to give in more than one prompt, such as "leave the commits to me", counts as a correction. Then compare with earlier changes: `docs/STATUS.md` lists what each one's review and walkthrough found.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date in AGENTS.md, docs/REVIEW.md, this file and `docs/STATUS.md`, and check that every file AGENTS.md and docs/REVIEW.md point to exists.
4. Write in `docs/STATUS.md` what went wrong and what you changed, so the next round can tell what has happened before.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
