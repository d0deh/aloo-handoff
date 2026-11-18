# Goal

Fix what the reviewer found on the redesign preview, then review your own work as a hostile tester and fix what you find. Work on the `redesign` branch. Redeploy `alo-next` and verify on the live preview. Leave `alo-test` and the tester passcode alone. Do not stop to ask questions; record decisions in `docs/run-report.md`.

Read `AGENTS.md` and the project skills first. A test for each behavior change, all five checks before each commit, one commit per part. 20 more live Gemini sessions are authorized through the existing budget mechanism.

# Part 1: reviewer's findings

1. **Rate limit locks out normal use.** Three starts per ten minutes, with every Resume and idle-pause recovery minting again, means a real conversation with a few gaps reaches "session limit" (the reviewer hit it after three starts). Raise the per-IP mint limit to 30 units per 10 minutes and keep the daily budget. Show the real remaining wait on the limit screen, from the server's `Retry-After`. Reconsider the three-minute idle pause for hold mode, where no audio is sent while idle: if an idle session costs nothing, lengthen it and say what you chose and why.
2. **Dead gap after playback.** On the live preview the talk buttons stayed blocked until about 10 s after release, for a translation whose caption was complete at 2.5 s. Measure, on the live preview, the time from end of translated playback to both buttons ready. Cut it as far as the echo and late-output guards safely allow, using the provider's completion signal. Report before and after.
3. **First word.** Verify with a non-looping speech sample that the first word of a held turn is never clipped, in Hold and in Auto, on the live preview. Fix if it is.
4. **Light theme Start button** blends to a muddy blue and brown. Make it as clean as the dark one, at AA contrast.
5. **First-run conversation.** Before any turn, each half shows only the privacy notice. Make each half invite the first press, and move the notice somewhere quieter without removing it.

# Part 2: review your own work

After Part 1 is deployed, act as a tester who wants to break the app and a designer who wants to embarrass it. Use the `alo-design-review` and `alo-rtl-audit` skills. Do not reuse your earlier conclusions; look again from the live preview.

- Walk every screen and state on the live preview at 320x568, 375x812 and 844x390, in Arabic and English, dark and light. Take fresh screenshots and look at each one.
- Try to break it: double-tap Start, press both talk buttons at once, release outside the button, rotate mid-turn, switch theme and language mid-conversation, go offline mid-turn and come back, deny the microphone then allow it, background the tab while speaking, press End during playback, mute then replay, a 60-second hold, ten fast taps, pick the same language twice, reload on every screen, use the browser Back button on every screen.
- Run one full live conversation of six turns alternating directions, and one in Auto mode. Note every moment where a user would be confused about whose turn it is or whether the app heard them.
- Read your own code changes from the last three runs for leftovers: dead code, unused assets and tokens, duplicated logic, commented-out blocks, tests that assert nothing, anything still named after the old design.

Write every flaw to `docs/qa/self-review.md` as a numbered list with severity (broken, confusing, ugly, untidy), where you saw it, and a screenshot path. Be blunt; an empty or flattering list is a failed review. Then fix everything marked broken or confusing, and as many of the rest as fit. Redeploy and recheck the ones you fixed.

# Done when

- The live preview has the final build and you have seen a live translation in each direction on it after the last deploy.
- All five checks pass on the final commit; pushed.
- `docs/run-report.md` has a new dated section under 40 lines: each Part 1 item with before and after, the count of flaws found in Part 2 by severity, which were fixed, which remain and why, and live sessions used.
- Your final chat message starts with the preview link, then the five worst remaining flaws in plain words. Never claim something you did not observe.
