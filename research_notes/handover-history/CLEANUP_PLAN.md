# Cleanup plan: review first, do not execute

**This run is a review of the plan below. Change no files, run no tests, make no commits.** The reviewer wrote the plan from a size survey and from memory of the last week, not from a full read, so parts of it may be wrong. Your job is to check it against the code and say where.

## Why

A week of fast changes by two authors left the product small but the repository heavy. The aim is to remove what no longer earns its place, without changing anything a user can see or hear. Behaviour changes are out of scope, however tempting.

## The plan, in the order it would run

Each step is one commit. A step is dropped, not forced, if its evidence does not hold.

**Step 1. Repository weight (no code).**
- `docs/qa` holds about 25,750 tracked files, and `docs/live-check.md` is about 12,900 lines. Keep the audit report, the screenshots the current docs link to, and the latest evidence per check; remove the rest from the tree (history keeps it). Stop the layout-review and self-review tools from writing tracked files by default.
- Fold finished one-off docs (`polish-dialect`, `polish-tail`, `fix-live`, `layout-live`, `live-check-incident`, the three research notes) into `docs/engineering.md` as short notes, or delete them where `run-report.md` already says it.
- The prompt files in the repo root are untracked and stay that way; add them to `.gitignore`.

**Step 2. The OpenAI path.**
`src/browser/openai-transport.ts` (241 lines), `src/providers/openai.ts` (159), its tests, research doc, CSP entries, `.env.example` keys and the provider choice on `/debug`. There is no key, and the model cannot speak Arabic, so no user can reach it. Proposal: remove it and the provider abstraction that exists only to serve two providers. Say what it would cost to bring back.

**Step 3. Speaking modes.**
Tap-to-talk is the only mode users see. Auto survives behind `/debug` with its own guards (late-output guard, empty-Auto pause, a test matrix). Proposal: **keep Auto**, because `AGENTS.md` lists its invariants and the owner may want it back; but find Auto-only code and tests that duplicate Tap coverage. If you believe Auto should go entirely, make the case with line counts and do not assume approval.

**Step 4. Where the tap rules live.**
The latch (tap or hold, speech detection, timeouts) started as view code in `src/app/conversation-view.tsx` and now partly lives in `src/core/tap.ts`. Proposal: all decisions in `src/core/tap.ts` as a pure function of time, levels and transcript events, with the component only wiring pointer events and timers. Constants in one place. No timing value changes.

**Step 5. Two ways to speak Arabic.**
Live audio and the Saudi speech route now run side by side with fallback, retry, replay and measurement code on each. Look for the same rule implemented twice (interruption, late-output dropping, replay, mute) and propose one implementation both paths call.

**Step 6. Dead leftovers.**
Unused CSS tokens and rules from the two earlier designs, unused copy keys in the ten languages, old names (Tarjimak, Alo), the legacy measurement group, storage migrations for formats no installed tester can still have, unused assets and scripts, tests that assert nothing or test removed features.

**Not to be touched:** the turn logic in `src/core/conversation.ts` beyond deleting provably dead branches, the playback buffer, any audio invariant in `AGENTS.md`, visual style, copy, `alo-test`, the passcode.

## What the reviewer wants back

For each step, in at most six lines:

1. **Verdict:** agree, agree with changes, or disagree.
2. **Evidence:** file paths and line counts you checked. "Read in code" or "searched for references" must be stated; do not guess.
3. **What the plan got wrong** about the code, if anything.
4. **Risk:** what could break that the tests would not catch.
5. **Size:** lines and files removed, roughly, and how much of your allowance the step would cost (small, medium, large).

Then, in at most ten lines:

- Anything worth removing that the plan missed, with evidence.
- The order you would run the steps in, and which ones you would drop.
- Which steps need the full five checks and which need only touched tests.

Be direct. If a step is not worth its risk, say so; a plan that shrinks after your review is a good result.

## Budget for this review

No subagents. Search and read only what each step names; do not read `docs/qa` or the large docs, count them. No test runs, no live sessions, no builds. Reply in chat only, under 60 lines; write no files.
