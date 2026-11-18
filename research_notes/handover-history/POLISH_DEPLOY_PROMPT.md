# Goal

Ship the reviewer's small polish pass to the `alo-next` preview. Work on `redesign`. Leave `alo-test` and the passcode alone. Do not stop to ask questions.

# State

- `redesign` is at `d1f13c6` (Riyadh Gulf Arabic instruction), already pushed and deployed.
- One uncommitted change: the block appended at the end of `src/app/conversation.css` (flat half-disc voice field in the upright view, first prompts placed above their buttons, opacity-only fade-in for new captions and the listener card). The owner approved the look. Do not restyle it.
- A check run from the reviewer's session may still hold port 3000. Stop it first.

# Do

1. Run the five checks once. If browser tests fail because of the appended CSS, fix the cause without changing how it looks at 375x812; at 320 px you may tighten spacing. If a test describes the old centred first-turn prompts or the old voice field, update the test.
2. Commit, push, then deploy with the guarded commands in `docs/redesign-preview.md` (`npm run build:cloudflare -- --target alo-next`, then `node scripts/cloudflare-build.mjs deploy --target alo-next`). Secrets are already on the Worker; do not re-upload them.
3. Run the deployed headers check.

# Budget

No subagents, no self-review, no screenshot matrix, no live Gemini sessions. No doc changes beyond three lines in `docs/run-report.md`. Final message at most 6 lines: the preview link, checks result, anything you changed, anything not confirmed.
