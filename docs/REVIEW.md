# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what those documents say, with nothing missing and nothing extra. The spec is `docs/spec.md` and the area files in `docs/specs/`. Use its index to find every area the change touches, and read those files in full.
- **Described in the spec:** flag any code that does something neither `docs/spec.md` nor an area file describes. Flag any area file the change should have updated but didn't, and a summary or index in `docs/spec.md` that no longer matches the area files.
- **Follows STANDARDS.md:** the code in the change follows the coding standards in `docs/STANDARDS.md`.
- **The other documents are true:** `AGENTS.md`, `docs/TECH_STACK.md` and `docs/STATUS.md` are still right after the change. Try what they claim, such as what a rule stops or how long a check takes.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

For each one, say why the checks didn't catch it, so that the fix covers that too.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.

Code that breaks a standard in `docs/STANDARDS.md` is a nit, unless it causes a bug. Then it's Important.
