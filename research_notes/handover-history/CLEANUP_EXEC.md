# Cleanup: execute the reduced plan

The reviewer accepts your review of `CLEANUP_PLAN.md`. Steps 2, 3, 4 and 5 are dropped. Run Step 1 and Step 6 only, as below. Work on `redesign`. No behaviour, style, copy or deploy changes. Do not stop to ask questions.

## Step 1: repository weight (one commit)

Do the cheap version. Do not curate file by file.

- For each of the five large output trees under `docs/qa`, find which run directories are linked from a tracked doc, skill or `AGENTS.md` (one search per tree). Keep a linked run whole: its report, receipts and images together. Remove every unlinked run directory whole. Never keep part of a run.
- Change the default output path of every tool that writes tracked evidence (layout review and self-review captures, `scripts/live-check-runner.ts`, `scripts/deployed-check.mjs`) to an ignored directory, with an explicit flag to write a tracked report when one is wanted. Update the one line in each skill or doc that names the old path.
- `docs/live-check.md`: keep the most recent section that current docs rely on, and move nothing else; delete the older sections. If a doc links to an anchor you remove, point it at the run report instead.
- Leave the other docs as they are. No folding or rewriting.
- Add a narrow ignore pattern for root `*_PROMPT.md`, `CLEANUP_*.md` and `REVIEW.md`.

Afterwards run a link check over tracked markdown and fix any broken link you caused.

## Step 6: dead leftovers (one commit)

Only what you already proved unused: the `--on-voice` declarations, the six unused Home copy entries, the unused `APP_TITLE` export. Keep `--text-show`, the maskable icon, the storage migration and the unknown-voice measurement group. Add nothing to this list unless a reference search shows zero consumers, and say what you added.

## Budget

No subagents, no live sessions, no deploy, no screenshots. Touched tests while working; the five checks once, before the last commit; then push. If the browser suite fails on something these two steps could not have caused, rerun that case once and report it, do not chase it.

Final message at most 8 lines: files and megabytes removed from the tree, which runs were kept and why, the new default output paths, check results, anything left.
