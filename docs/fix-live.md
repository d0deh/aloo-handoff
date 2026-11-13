# FIX live browser observations

These checks target `https://alo-next.d0deh7.workers.dev` using Chromium's non-looping native fake microphone and committed speech fixtures. They record caption presence, the leading source word, native audio-node timing and cleanup. No ordinary captions or output audio are retained. Physical-device speech and acoustic onset remain unverified.

The playback-end timestamp is the native `ended` event of the last scheduled buffer containing a sample above absolute amplitude 0.0001; silent unlock buffers are excluded. Extremely quiet later buffers may still extend the controller's safety deadline. The probe also records all scheduled/ended buffer counts in the final cases. Readiness requires the ready phase and both talk controls' `aria-disabled` state to permit input. These are software playback measurements rather than acoustic measurements.

## Before Part 1

| Case | Outcome | Leading source word | Last playback node to ready | Last voiced input to ready | Receipt |
| --- | --- | --- | --- | --- | --- |
| English to Arabic Hold | Both captions and non-silent playback | Present | 1174 ms | Unrecorded | [Receipt](live-browser/fix-before-en-ar-hold-1794567016860.json) |
| English to Arabic Auto | No captions or playback observed within the check, final phase ready | Unverified | Unavailable | Unavailable | [Receipt](live-browser/fix-before-en-ar-auto-1794567086869.json) |
| Arabic to English Hold | Both captions and non-silent playback | Present | 1231 ms | 10350 ms | [Receipt](live-browser/fix-before-ar-en-hold-1794567173150.json) |

The Arabic Hold playback ended 9119 ms after the last voiced capture packet. Its translated caption first appeared 3167 ms after the first voiced packet. The native audio graph therefore remained active well after caption arrival. Wire audio continued until 10285 ms after the last input. The corrected binary-message observer saw neither completion flag in this case.

The first two cases used an observer that did not decode ArrayBuffer socket messages. Their null completion fields are unavailable evidence. The Arabic case used the corrected decoder. Both Hold cases observed each talk button's semantic `aria-disabled` state before recording readiness. The Auto failure does not establish whether provider output existed on the wire, because that baseline only recorded the expected rendered panel and playback meter.

All three cases reserved two units before credential requests, taking the ledger from 90 to 96. Both successful cases ended both sockets and their microphone track. The Auto case closed its browser context and finished its failed reservation without retrying.

## Part 1 deployment

Build `b9f7fa7`, Worker version `e923a196-3822-4fd2-b265-475630286721`:

| Case | Outcome | Leading source word | Last playback node to ready | Last voiced input to ready | Receipt |
| --- | --- | --- | --- | --- | --- |
| English to Arabic Auto | Both captions and non-silent playback | Present | 6039 ms | 10279 ms | [Receipt](live-browser/fix-part1-en-ar-auto-1794568219116.json) |
| Six alternating Hold turns | Failed during the first English turn: captions and audio appeared, but phase remained speaking through the 20-second readiness wait | Present on first turn | Unavailable | Unavailable | [Receipt](live-browser/fix-part1-en-ar-six-1794568353181.json) |

The Auto run saw source language `en` on both target sockets. It received 17.5 seconds of PCM across those sockets, containing 1.391125 seconds of nonzero samples. Neither completion flag was observed. Native translated playback ended 4240 ms after the last input; the app then kept the controls unavailable for another 6039 ms. This fallback is still visibly slow despite removing the separate completion-path delay. Both sockets and the microphone track closed after End.

The six-turn failure's phase was read after the timeout. Its timing snapshot was taken when translation first appeared, so the null playback-end fields do not establish whether playback later drained. The harness now refreshes failed-case timing snapshots and preserves any-side caption-presence booleans across End; the initial Auto receipt's false any-side fields reflect the empty Home frame after End, while its expected-side caption observations are valid. These probe fixes are fixture-tested and do not change the app. The unsuccessful six-turn run was closed and recorded without an automatic repeat.

These two checks consumed four more units, taking the ledger from 96 to 100. Ten of this run's twenty authorized units have been consumed. The ledger's larger remaining total also includes unused authorization predating this run and is not this run's allowance.

## Part 2 candidate: shorter fallback

Worker `3ad7ea8f-4bcf-4986-9868-f7f424430628` was checked once with the six-turn case. [Receipt](live-browser/fix-final-en-ar-six-1794568904140.json): the first English turn succeeded with its leading word and 803 ms from native playback end to ready. The second Arabic turn captured 14 nonzero microphone packets but showed neither source nor translated captions; no source or translated text arrived on either socket during that turn. The check stopped there and closed its context. Auto and cold Hold rechecks were not launched.

The second turn's native audio comprised one 0.25-second node. Its last nonzero wire sample arrived 9123 ms before the last Arabic input, during the silent lead while Hold was already pressed. Controls returned ready 2055 ms after input ended, despite no recognized source or translated caption. This is not successful Arabic translation. The combination points to old or pre-voice output being treated as the new turn's reply; attribution and early completion require a regression and fix. This attempted conversation consumed two units, taking the ledger to 102: twelve units consumed in this run, eight authorized units remain.

## Repaired Part 2 deployment

Worker `5b68c958-f295-47b6-a04d-6591050d2537` includes the regression-tested pre-voice output rejection and a quiet deadline bounded by the turn's recorded input-end timestamp (`Math.max(lastEvent, end)`). The [six-turn check](live-browser/fix-final-en-ar-six-1794569449100.json) passed in one session with one microphone acquisition and no reconnection. Each turn independently required captured speech, source and translated captions, non-silent gated playback, and both controls ready. All six fixed samples retained their leading source word. End closed both sockets and the microphone track.

| Turn | Direction | Playback end to ready |
| --- | --- | --- |
| 1 | English to Arabic | 3222 ms |
| 2 | Arabic to English | 3386 ms |
| 3 | English to Arabic | 3258 ms |
| 4 | Arabic to English | 3644 ms |
| 5 | English to Arabic | 5476 ms |
| 6 | Arabic to English | 3371 ms |

The fifth turn still left a noticeable 5.476-second wait after native non-silent playback ended. This exceeds the three-second quiet heuristic plus 800 ms quarantine; the retained per-turn summary cannot attribute it to late text or very quiet output. It remains a measured limitation. The last Arabic turn received no completion flag, returned ready 7041 ms after input ended, and drained all six native audio nodes. This successful six-turn run took the ledger to 104 (fourteen units consumed in this run).

The [final Auto case](live-browser/fix-final-en-ar-auto-1794569520353.json) also passed with its leading word, both captions, non-silent playback and complete End cleanup. Playback end to ready was 3267 ms, compared with 6039 ms in Part 1's Auto case: 2772 ms shorter in these two observations. Last voiced input to ready was 7257 ms, compared with 10279 ms. No provider completion flag was observed. Both target sockets reported English source language. These are fixed-sample measurements, not a promise for every utterance or physical phone. The ledger reached 106 (sixteen run units).

### Matching cold Hold checks

| Case | Before playback end to ready | Final playback end to ready | Before input end to ready | Final input end to ready | Leading-word matcher | Final receipt |
| --- | --- | --- | --- | --- | --- | --- |
| English to Arabic Hold | 1174 ms | 3887 ms | Unrecorded | 6988 ms | Matched | [Receipt](live-browser/fix-final-en-ar-hold-1794569582095.json) |
| Arabic to English Hold | 1231 ms | 3384 ms | 10350 ms | 7375 ms | Did not match | [Receipt](live-browser/fix-final-ar-en-hold-1794569667550.json) |

Both cold cases produced source and translated captions, non-silent gated playback and complete End cleanup. Neither received a completion flag. The cold Hold waits after playback were **longer**, by 2713 ms English and 2153 ms Arabic, than their baseline observations. Arabic input end to ready improved by 2975 ms, largely because playback itself ended sooner (3991 ms after input, versus 9119 ms before). These single runs do not establish a universal latency improvement. The explicit completion path overlaps its echo guard with quarantine, but these Gemini runs did not expose that signal and instead used the fallback.

The final cold Arabic source prefix did **not** match the expected leading-word whitelist. All six sequence turns, final Auto, and cold English matched (eight of nine final utterances); this last case remains unresolved. The checker trims the current nonempty source caption then tests English `/^where\b/i` or Arabic `/^(?:فين|أين|اين)/`. It does not normalize punctuation or bidi marks and excludes alternate wording such as `وين`. The boolean is updated from the displayed source on each animation frame and retained through End. This successful single-turn case is not affected by the earlier failed-case stale snapshot bug. No caption was retained, so the mismatch cannot be attributed to captured-audio clipping, recognition omission, rewording or formatting. Neither first-word correctness nor “never clipped” can be claimed from it. Local waveform-preservation regressions and earlier successful samples remain narrower evidence.

Final budget: ledger 90 → 110, exactly **20 credential units across 10 browser sessions** for this run, including all failed attempts. Every reservation is finished or failed and the exclusive lease is released. The enforced cap remains 120 with prior history preserved; its remaining ten units predate this run and are not permission for additional checks. No further provider calls were made. All final successful translations were observed on Worker `5b68c958-f295-47b6-a04d-6591050d2537`.
