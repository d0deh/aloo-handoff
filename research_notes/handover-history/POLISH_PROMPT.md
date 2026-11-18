# Goal

Make the deployed Alo test build feel finished: Arabic output that is not Egyptian dialect, a faster reply, the reviewer's bugs fixed, and a last polish pass on every screen. One unattended run, ending with a redeploy to the existing Cloudflare Worker and proof on the live link. Do not stop to ask questions; choose the simplest option that fits, record it in `docs/run-report.md`, keep going.

# Authorizations

- Redeploy to the existing `alo-test` Worker with the guarded commands in `AGENTS.md`. Create nothing new in Cloudflare. Push to the existing remote.
- 40 more live Gemini sessions on top of the current budget, through the existing budget mechanism (extend it explicitly, never reset it), one at a time, no automatic retries.
- Leave the tester passcode as it is.
- Same secrecy rules as before: never print, log or commit keys, audio or ordinary transcripts.

# Rules

Read `AGENTS.md`, `DESIGN.md`, `docs/gemini-research.md` and the last section of `docs/run-report.md` first. Replace `PLANS.md` with the milestones below. A test for each behavior change, all five checks before each commit, one commit per milestone. Read the current official Gemini Live and live-translation docs before any protocol change, and trust them over the existing code and over this brief.

# Milestone 1: Arabic that is not Egyptian

The owner hears Egyptian dialect in the Arabic output, and an earlier live caption confirms it ("فين المدخل؟" instead of "أين المدخل؟"). The audience is Hajj and Umrah pilgrims in Saudi Arabia, from every Arabic-speaking country.

- Find every documented control that can affect the dialect and voice of the Arabic output for `gemini-3.5-live-translate-preview`: regional target codes (for example a Saudi or a Modern Standard code), voice or speech configuration, any instruction or style field the translate model accepts. List them with doc links in `docs/gemini-research.md`.
- Test them live, one variable at a time, on five fixed English sentences that expose dialect (where is, I want, how much, now, what is this). Judge dialect from the returned Arabic captions using a small committed list of marker words (Egyptian markers such as فين، عايز، ازاي، دلوقتي، ايه، كام versus standard or Gulf forms). Keep the sample captions for these five test sentences only.
- Target, in order of preference: Modern Standard Arabic; if the model cannot do that, Saudi or Gulf Arabic. Pick the setting that removes Egyptian markers most reliably without slowing the reply or breaking the returned language codes.
- Also check the other direction: Arabic speech in Saudi and Egyptian phrasing is still understood. Use the existing Arabic sample plus what you can generate.
- Wire the winning setting into the provider and the credential constraints, with tests. If Arabic in different dialects is worth offering later, note it in the report; do not add a picker now.
- If nothing changes the dialect, say so plainly with the evidence. Do not substitute another model.

# Milestone 2: faster reply

First translated audio arrives about 3.5 s after the speaker stops, and 2 s of that is the silence tail we add.

- Measure live how short the tail can be while short phrases still flush reliably: try 1500, 1000, 700 and 400 ms on a one-second phrase and a five-second phrase, three runs each at the candidates that work. Also test whether `audioStreamEnd` alone, or the documented activity-end signal with manual activity detection, flushes without any tail.
- Choose the fastest setting that succeeds in every run, keep a safety margin, and record time to first translated audio before and after.
- Check that hold mode and Auto mode both use it, and that the completion and no-output guards still fit the new timing.

# Milestone 3: bugs from the live review

1. Guard `setPointerCapture` in the hold button's pointer-down handler so a failure cannot stop the hold from starting; release, cancel and leaving the button must always end the hold. Test with a failing capture.
2. Consent and passcode dialogs must be truly modal: the page behind is inert, focus is trapped, Escape and Back behave, focus returns where it came from.
3. The passcode field needs an accessible label. While paused, blocked or waiting, each talk button's accessible name must match what it shows.
4. The processing notice in each panel names the provider actually in use.
5. The first page load logs a 401 in the console before sign-in. Make the signed-out check return a normal response so the console is clean.

# Milestone 4: finish pass

Use Impeccable. Go through the app the way a first-time user on a phone would, in Arabic and in English, on the live link after deploying the fixes above, and write down everything that feels unfinished before fixing anything (`docs/qa/finish-pass/notes.md`, blunt, under 50 lines). Look for:

- Waiting with no feedback: the 3 seconds between releasing the button and hearing the translation must look alive and intentional on both halves.
- Anything that jumps, flickers, reflows or changes size between states.
- Text that is cut off, wraps badly, or mixes Arabic and Latin awkwardly; numbers and Latin words inside Arabic lines.
- Controls that look tappable but are not, or the reverse; touch targets under 48 px.
- States a tester will hit in the first five minutes: microphone denied, no signal, provider error, daily limit reached, idle pause, an empty turn, a very long sentence, both people choosing the same language.
- The rotated half: is it as good as the near half, or the near half upside down with leftovers.
- The very first and very last moment: what the app looks like for the first second after tapping the home-screen icon, and what happens after End.

Fix everything on the list that can be fixed, with before and after captures. Keep the existing design rules and motion system. Then redeploy and rerun the deployed checks and one live conversation in each direction on the live link.

# Done when

- The live link has the new build and you have seen a live translation in each direction on it after the final deploy.
- All five checks pass on the final commit; the commit is pushed.
- `README.md`, `AGENTS.md`, `docs/acceptance.md` are current.
- `docs/run-report.md` has a new dated section under 50 lines: what dialect the Arabic output now uses and the evidence, reply time before and after, each bug's status, the finish-pass list with what was fixed and what was left, live sessions used, and what still needs a physical phone.
- Your final chat message starts with the link, then what changed in three lines, then anything that did not work. Never claim something you did not observe.
