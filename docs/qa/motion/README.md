# Motion verification

Local production Chromium fixtures, 12 November 2026. No provider requests or credentials were used. Real iOS/Android rendering, acoustic echo/latency and low-end-phone performance remain unverified.

## Capture and playback measurements

`baseline.json` was measured against M3 commit `4f2f6e1` before the motion build. `meter-off.json` and `meter-on.json` use the same M4 build and analyser/audio graph. The off case suppresses only the meter's recurring animation-frame callback after its initial synchronous paint; it does not remove the analyser nodes.

Each sample contains five turns, with a real browser AudioWorklet receiving a controlled oscillator and a mocked Gemini socket supplying five queued PCM buffers per turn. Press timing observes the native track setter and worklet enable message within the original event. Sample duration is compared with the AudioContext's capture interval; normal release-tail and partial-buffer samples are included. No PCM or transcript is stored by the probe.

| Measurement | M3 baseline | M4 meter RAF off | M4 meter RAF on |
| --- | ---: | ---: | ---: |
| Maximum press-to-native capture / worklet enable | 0.5 ms | 0.6 ms | 0.4 ms |
| Original press event retained | 5/5 | 5/5 | 5/5 |
| Worklet packets / delivered audio | 65 / 6.328 s | 70 / 6.549 s | 66 / 6.360 s |
| Uncovered capture-clock duration | 0 ms* | 0 ms* | 0 ms* |
| Output buffers | 25 | 25 | 25 |
| Intra-turn scheduled gaps / late starts | 0 / 0 | 0 / 0 | 0 / 0 |
| Recurring UI RAF callbacks | 0 | 0 | 692 |
| RAF callback p95 / maximum | — | — | 0.1 / 0.2 ms |
| Largest observed RAF interval | 33.3 ms | 50.0 ms | 33.3 ms |

*Floating-point residue below one trillionth of a millisecond is rounded to zero. Packet counts differ because the measured capture intervals differ; the sample duration matches each interval. This demonstrates no observed missing delivered audio in these samples, not a hardware/acoustic guarantee or a claim of constant 60 FPS. The regression threshold is under 10 ms, smaller than a 100 ms worklet packet. Capture must remain in the same event; timing assertions allow 1 ms of measurement noise above the original maximum.

### Flush-boundary correction, 13 November 2026

The archived measurements above remain unchanged. A later deployment-gate run exposed a flaw in the original probe: it ended the AudioContext interval when the main thread sent disable, after the worklet's flush acknowledgement arrived. [The failed timing receipt](flush-probe-before.json) shows an apparent 10.6667 ms loss exactly matching that acknowledgement delay; the returned samples already covered the 1.28-second interval through the flush request.

The corrected test-only probe snapshots `currentFrame` endpoints and processed input counts on the render thread at flush, then compares them with all packets received before that same acknowledgement. It retains the main-thread interval separately as diagnostic data. The under-10-ms threshold is unchanged; exact delivered/captured sample equality and zero missing render samples are additionally required. A regression using the actual production worklet proves that 40 ms acknowledgement delay is excluded while a removed 100 ms packet, skipped render quantum and missing microphone input remain detectable.

Both meter-on/off checks passed after correction: ten turns had zero uncovered render-clock duration and exact sample equality; each case scheduled 25 playback buffers without a gap or late start. One passing off-case still had the old 10.6667 ms main-thread discrepancy, confirming the distinct boundaries. Chromium worklet module requests bypass test routing, so only `motion.spec.ts` permits a test-only Blob wrapper through scoped CSP bypass. Separate security/browser/public-header checks continue to verify the real CSP. No production audio code, provider behavior, historical receipt or threshold changed; the probe retains numeric metadata only.

## Behavioral checks

- Real microphone amplitude changes drive the speaking panel; translated PCM drives the opposite panel. Silence, mute and pause clear the appropriate level.
- Reduced motion removes CSS animation/transition, bypasses native View Transitions and keeps voice bars stationary with stepped opacity.
- Caption text remains fully opaque during arrival.
- Native mouse and emulated touch show signature feedback in the first RAF after the press. Both enable capture in the original event, before that RAF. The test presses immediately on Ready, without waiting for an animation or redispatching the event.

The first native-pointer check exposed a root-snapshot problem: the ready Hold control's press was delivered to HTML. The [W3C View Transitions painting rules](https://www.w3.org/TR/css-view-transitions-1/#view-transition-painting-order) exclude captured elements and their contents from hit testing during the animation; disabling overlay pointer events alone does not restore them. The root snapshot is now disabled. Only the visible, noninteractive Home/access/consent heading is named for native capture; controls and Conversation remain live and use CSS state movement.

## Recordings

- `press-feedback.webm` (6.32 s): language swaps, mouse Hold, mute and pause. Recording requires both listening state and nonzero captured PCM before translation.
- `full-spoken-turn.webm` (7.04 s): retained local `en.wav` enters real capture; retained `ar-live.wav` enters actual queued translated playback. The captions are fixed fixture phrases.
- `home-conversation.webm` (3.68 s): Home, consent, Conversation and return.

These are silent VP9 screen videos (374×812 encoded from a 375×812 viewport). Playwright does not record the audio track; the full-turn video shows level movement from the real local speech samples, not a live provider session. All recordings and paired measurements were regenerated after the final opacity, pointer-hit and lifecycle fixes; all eight focused checks passed.

The root agent reviewed all three complete recordings as time-ordered decoded frames at eight frames per second, including press onset, capture, opposite-panel playback and the settled states. The first press recording exposed the missing listening state and was replaced after the pointer fix. Final clips show compact greeting strokes, level changes confined to the correct half, readable captions and no idle ornament. Text fades and whole-screen snapshots were cut; no additional decorative motion was retained. First-frame timing is verified separately by the native input test, not inferred from the 25 FPS recording.

Normal tests preserve these evidence files. Explicit refresh: `UPDATE_MOTION=1` with `playwright test tests/motion.spec.ts tests/motion-recordings.spec.ts --grep-invert "motion baseline"`. The baseline flag is only for a deliberately rebuilt historical M3 baseline; do not overwrite it with a current build.
