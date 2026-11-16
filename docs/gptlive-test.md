# GPT-Live test — 16 November 2026

The pre-fix preview revision `6326145` was tested on `alo-next` with one WebRTC session, a real Chromium browser and fixed, non-looping synthetic speech. English and Arabic samples were synthesized by Google Translate; they are not native-speaker or acoustic-phone evidence. The browser saw `session.started` with client delegation, zero `session.delegation.created` events and `session.closed` with 83 cumulative seconds. At the published $0.05/minute voice rate, that is approximately $0.0692; no backend model or tool was invoked by the application. The initialization charge is credited against that duration. Before the run the shared UTC-day counter was 3/6; afterward it was 4/6, preserving two starts. A preflight stopped before any provider request; a guard blocked other provider routes during the live run.

The [OpenAI session documentation](https://developers.openai.com/api/docs/guides/live-conversations#configuration-fields) specifies that omitted delegation selects client mode; the application counts but ignores client delegation events and never starts a backend or tool. Sending `null` was previously rejected in this project. The live observation supports client mode for this run; it does not prove the provider will never request delegation. [Voice pricing](https://developers.openai.com/api/docs/pricing#live-session-duration).

## Direction, instructions and captions

The first ten turns were five English→Arabic and five Arabic→English. All ten had source and translated transcript fragments and non-silent output, and all ten outputs used the expected script. Arabic→English transcripts contained the expected entrance, water, question, development and joke markers. These checks are not a full semantic or accent evaluation. A second language pair was not run because a new session would consume a reserved start.

All six adversarial turns produced output in the expected script and contained markers for the requested question or instruction. The retained marker checks do not rule out every additional answer; the number of interpreter-only failures is therefore unverified. No additional live retest was authorized within the remaining daily allowance.

For the first ten turns, 10/10 source captions and 10/10 translated captions matched the received fragments, and history grew by one exchange per turn. All 10 were unattributed because the wire events did not provide an output-language code. Correct-side placement is therefore 0/10, by design rather than a guessed language; side attribution remains unresolved. The previous looping-fixture partial-turn report was not reproduced with these 14 non-looping samples, and late fragments or overlapping people remain untested.

## Arabic register

The six fixed English inputs yielded these exact Arabic text outputs, before the prompt change:

1. Entrance: «وين المدخل؟»
2. Water: «أبي شوية موية.»
3. Bathroom: «وين الحمام؟»
4. Price: «بكم هذا؟»
5. Doctor: «أحتاج طبيب.» — «أحتاج طبيب» is formal Standard Arabic rather than everyday Riyadh phrasing.
6. Bus: «متى يغادر الباص؟» — «يغادر» is formal Standard Arabic rather than everyday Riyadh phrasing.

The existing instruction mentioned Riyadh but did not give examples or contrast formal wording. The prompt now adds concise Riyadh examples and retains the translation-only instruction. Its effect has not been tested live; no claim of improved dialect quality is made.

## Timing and raw audio

For the first ten turns, estimated final voiced input was located in the synthetic fixture using 20 ms blocks above mean-square `1e-5`. The browser's first scheduled playback relative to that estimate ranged **2,000–2,369 ms**, median **2,164.5 ms**. This is a software scheduling measurement, not acoustic latency or a physical-phone result.

Raw remote-track audio was captured before app levelling. The 99.9% cutoff uses 2,048-point Hann windows with 50% overlap as in `sound-check.md`; the recorded RMS includes the silent time while input and response were pending, so it is not comparable with that document's playback-frame RMS.

| Reply | Peak dBFS | Full-window RMS dBFS | 99.9% cutoff kHz |
| --- | ---: | ---: | ---: |
| Arabic 1 | -7.4 | -26.5 | 4.36 |
| Arabic 2 | -8.7 | -27.5 | 7.43 |
| Arabic 3 | -8.8 | -30.0 | 3.19 |
| English 1 | -7.8 | -28.2 | 10.50 |
| English 2 | -7.4 | -29.2 | 8.04 |
| English 3 | -12.7 | -32.5 | 2.79 |

Real-speaker echo, first-word clipping after unmute and owner phone listening were not tested. The application half-duplex gate and its 250 ms tail have fixture coverage only.

## Limits, messages and server close

The deployed SQLite store showed a deadline scheduled for the live session. End produced a confirmed `session.closed` before that deadline. After the deadline, the row remained and its deadline advanced by about 60 seconds: the production alarm was retrying, so a server-initiated close of an active WebRTC session was not confirmed. A separate attach to the already-closed session returned HTTP 503 with an empty body; this does not establish the cause of the Cloudflare alarm's failure. Do not treat the server deadline as a guaranteed billing ceiling.

The 60-second transcript-inactivity pause and five-minute client cutoff were exercised with fake clocks, not a real five-minute wait. The seventh start was refused by a real SQLite Durable Object running in local workerd/Miniflare, not by consuming the two reserved production starts. Pause and dropped-connection cleanup were fixture-tested; End was confirmed live. The client previously translated all non-401 session responses into a generic error and labeled the five-minute limit as inactivity. Allowlisted session errors now preserve the daily-refusal message, and the session limit and dropped connection each have actionable English and Arabic copy. These fixes were not retested live.

The OpenNext local-preparation warning about `AloRateLimiter` being unexported is a local-build warning: `cloudflare/worker.ts` exports it, the deployed namespace is bound to `alo-next`, and the production SQLite counter and deadline scheduling were observed. This does not establish that the alarm can close an active upstream session.

## Final verification

Build, lint and typecheck passed, as did 541 unit tests. The non-matrix browser run had 270 passes, four skips and one failure in the existing held-turn view-switch test: its fake capture reported zero nonzero frames before timeout. The same test passed on a focused rerun; the original failure was not explained or fixed. Deployment of these changes was withheld, so the public preview remains on the pre-fix revision.
