# Goal

The owner recorded a real session on desktop and still hears three things: the translated voice is sometimes far too loud, it sounds robotic or like a bad phone call, and the Arabic voice is sometimes the Live (Egyptian-sounding) one instead of Saudi. The reviewer measured the recording; the numbers are below. Find the cause of each in the code or the provider's bytes, fix what is ours, and prove it with measurements. Work on `redesign`, redeploy `alo-next`. Leave `alo-test`, the passcode and the visual style alone. Do not stop to ask questions.

You cannot hear. Report numbers, never how something sounds.

# What the recording showed (98.9 s, 48 kHz, desktop Chrome)

Five translated replies, measured from the recorded output:

| Start | Length | RMS | Peak | 99.9% of energy below |
|---|---|---|---|---|
| 11.4 s | 1.5 s | -14.7 dB | -0.2 dB | 15.2 kHz |
| 46.7 s | 1.7 s | **-10.4 dB** | **-0.1 dB, 1 clipped sample** | 14.6 kHz |
| 59.2 s | 3.6 s | -14.3 dB | -0.6 dB | 6.7 kHz |
| 75.5 s | 2.0 s | -14.9 dB | -0.5 dB | 4.3 kHz |
| 88.9 s | 4.4 s | -13.8 dB | -1.7 dB | 7.2 kHz |

- Every reply peaks at or within 2 dB of full scale, and one reply is 4.5 dB louder than the others. Inside a reply the level swings 15 to 20 dB.
- Two replies carry energy up to 15 kHz although the source is 24 kHz audio (nothing real above 12 kHz). The other three hold almost everything below 4 to 7 kHz, like a telephone.
- No clear clicks at packet joins were found in this recording.

The reviewer's commit `fix: join playback packets without clicks…` added a **linear** `PcmInterpolator` (`src/providers/pcm.ts`) used by `src/browser/audio.ts`. Linear interpolation leaves images above 12 kHz. That is the reviewer's likely mistake and may explain the 15 kHz energy.

# Part 1: is the fault in the provider's bytes or in our playback?

Do this first; it decides everything else. Add a measurement-only helper (not shipped to users) that, for one turn, takes the exact frames passed to `audio.play` and computes peak, RMS, and the frequency below which 99.9% of energy sits; then renders the same frames through the real playback path in an `OfflineAudioContext` at 48 kHz and at 44.1 kHz and computes the same three numbers plus any discontinuity at packet joins. Run it for two Live Arabic turns, two Live English turns and two Saudi turns. Report the table. No audio or transcript is stored; only the numbers.

# Part 2: fix what is ours

- **Resampling.** Replace the linear interpolation with a band-limited streaming resampler (windowed sinc or polyphase, state carried across frames, exact pass-through when rates match). Tests: joins of odd packet sizes stay continuous at 44.1 and 48 kHz; a 24 kHz input produces no energy above 12 kHz beyond -60 dB; no drift. If Part 1 shows the browser's own conversion is cleaner at 48 kHz, say so and choose by the numbers.
- **Loudness.** If the provider's frames already peak near full scale or differ between turns by more than 3 dB (the recording says both), add one output leveller in `BrowserAudio`: bring each reply toward one target loudness with a slow gain (no audible pumping inside a word) and a limiter that keeps peaks under -3 dBFS. Replay must sound the same as first play. The level meter, mute and the audible-on-mute rule keep working. Test with fixture frames at three input levels: output RMS within 2 dB of each other, no sample above the ceiling.
- **Telephone-band replies.** Find out whether narrow replies come from the provider that way. The Live model imitates the speaker, and we capture with echo cancellation, noise suppression and auto gain on. Using one fixture phrase, compare the Live reply's bandwidth when the model receives the clean fixture and when it receives the same fixture band-limited to 4 kHz. If the reply follows the input, report it and propose the smallest capture change (for example noise suppression off) with its risk to the turn-ending rules; apply it only if the tap tests still pass. If the reply is narrow regardless, it is the model: say so.

# Part 3: why the Live voice speaks Arabic when Saudi is the default

In the recording the first Arabic reply used the Live voice and a later one used Saudi.

- Record, per Arabic turn, which voice spoke and the reason for any fallback (first-audio timeout, HTTP 429, daily limit, minute limit, error), as codes only, in the existing local measurements. Show the last ten on `/debug`.
- Reproduce a cold first turn and report which reason fires. If it is the first-audio timeout on a cold route, warm the route when the conversation starts (no speech request, no cost) or lengthen only the first turn's timeout, and report the before and after.
- A turn should cost one speech request whenever the whole translation is available within a short wait, so the free daily limit covers more turns. Keep sentence-by-sentence only for long turns. Report requests per turn before and after for a one-, two- and three-sentence turn.
- Do not change the fallback policy itself.

# Part 4: two failing browser tests

`tests/e2e.spec.ts:174` and `:604`: talk-button accessible names ("中文 — 点一下说话", "العربية — اضغط للتحدث") do not match what the tests expect. Decide which is right for a screen-reader user (the name should say the language and the action), then fix the code or the test, not both blindly.

# Standard

Reproduce before fixing and write the cause in one line. No fix by loosening a test or adding a delay. After each part, try two inputs you did not design for. A false "fixed" is worse than "still present".

# Budget

No subagents, no screenshots, no restyling. Live sessions 16 at most, speech requests 8 at most (the free daily limit is small; leave some for the owner). Touched tests while working; the five checks once before the last commit. One commit per part. Final message at most 15 lines: the Part 1 table, what changed in each part with before and after numbers, what is the provider's and cannot be fixed by us, what the owner must check by ear.
