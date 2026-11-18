# Goal

Find out why Gemini accepted setup but returned no translation in the live check, fix the provider and the app to match what actually works, and end with a live English to Arabic and Arabic to English translation recorded in `docs/live-check.md`. The owner authorizes live Gemini traffic for this task, up to 40 sessions in total. Do not stop to ask questions.

# What we know

From `docs/live-check.md`: setup was accepted four times. English speech with target `en` returned a source caption and audio at about 3 s. English speech with target `ar` and target `zh` returned nothing at all in 12 s, not even a source caption. The harness sends about 1.5 s of speech, then `audioStreamEnd`, then waits. No attempt used real Arabic or Mandarin speech. Four attempts are too few to tell a protocol problem from flakiness.

# Rules

- Read `AGENTS.md`, both research files and the current official Gemini Live and live-translation docs before changing anything. Follow the docs over the existing code and over this brief.
- Never print, log or commit the key, audio, or transcripts beyond the short sample sentences. Hard cap of 40 live sessions for the whole task, enforced in code, one session at a time, no retries in a loop. Unit and e2e tests must stay unable to reach the network.
- One commit per step below, all five checks before each commit, no push, no deploy.

# Step 1: see what the server sends

Add a diagnostic mode to the harness that records, per session, the ordered list of server message kinds received with timestamps (top-level keys and the keys inside `serverContent` only, never content), close codes and reasons, and `usageMetadata` numbers. Run English to Arabic three times unchanged. This tells us whether the server is silent or whether we are ignoring something it sends.

# Step 2: isolate the cause, one variable at a time

Use English to Arabic as the base case and change one thing per session, stopping as soon as a variant reliably works (two successes in a row):

1. A longer sample, 6 to 8 seconds of natural speech, two sentences.
2. Two seconds of silence frames after the speech, then `audioStreamEnd`.
3. No `audioStreamEnd`; keep streaming silence frames for the whole wait, the way an open microphone would.
4. A longer wait (30 s).
5. Target `es` or `fr` as a control, to see whether the problem is specific to Arabic and Mandarin.
6. `echoTargetLanguage` true.
7. Setup without `sessionResumption`.
8. The alternative setup layout from the official guide (transcription settings nested in `generationConfig`).
9. Anything else the current docs show that our setup lacks.

Write the result of every variant in a table in `docs/live-check.md`, including the ones that failed.

# Step 3: real Arabic and Mandarin speech

Windows has only English voices here. Get real samples without new accounts: first try saving the translated audio from a successful English to Arabic session as the Arabic sample, and the same for Mandarin (resample as needed, keep them short, commit them under `tests/fixtures/speech/` with a manifest note on how they were made). If that is not possible, try Gemini speech generation with the same key. Then run Arabic to English and Mandarin to English and record the returned language codes exactly as the server sends them.

# Step 4: make the app match

Whatever input pattern worked, check that the real app produces the same pattern in both modes: hold-to-talk (what is sent after release, and when) and Auto. If the app would have hit the same failure, fix `src/providers/gemini.ts` and `src/core/conversation.ts` with regression tests that reproduce the failing message sequence from fixtures. Keep capture gated before playback and the other invariants in `AGENTS.md`. Update the completion and timeout guards if the measured first-audio times show they are too tight.

# Step 5: report

Rerun `npm run live:check` once with the final code. Update `docs/live-check.md`, `docs/gemini-research.md`, `docs/acceptance.md` and add a dated section to `docs/run-report.md` under 30 lines: the cause in one sentence, what changed, the measured time to first translated audio, sessions used out of 40, what is still unverified. If nothing worked, say so plainly, list what was ruled out, and include any quota or billing signal the server gave. Never describe a result you did not observe.
