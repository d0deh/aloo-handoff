# Rapid Hold ownership repair

The full deployed fixture run `layout-review-after-20261113T185426Z` failed on Worker `5885b071-e2f2-437f-9973-79b087d0ed10`. Its 32 base and 32 Auto cases passed (4,352 matrix images), but the hostile journeys finished with 12 passing and two failing. Both layouts remained listening after ten silent taps. This is a failed review attempt, not final acceptance.

The preserved [invocation](before/invocation.json), [journey log](before/journeys.txt), and two original failure images/contexts identify that attempt. [Historical release receipts](deployed-5885/part5-source-gate.json) retain its 87 runtime files, 214 checked files, Worker version and earlier successful five-check gate (456 unit tests / 45 files, 260 browser tests, four opt-in skips). They were copied before the next release could overwrite the current receipt paths. No trace was produced by the original full-capture configuration.

## Cause and correction

A deferred `listening=false` effect from the previous ready commit could clear a newly pressed button's pointer or keyboard owner. Its later release then had no owner to release. The diagnostic event receipts show pointerdown retaining its ID, the listening commit observing the cleared owner, and pointerup arriving without a corresponding worklet flush request. The deterministic ready-commit probe reproduced the stuck state in both layouts after exactly two presses and two releases.

The repair changes that existing cleanup from `useEffect` to `useLayoutEffect`, retaining its condition, dependencies and cleanup values. Cleanup now occurs during the ready commit before a new gesture can arrive. There is no core audio, CSS, provider or credential-limit change in this repair. The before/after source archives retain the original file bytes and end in `.txt` so they are not compiler inputs.

The diagnostic probe reads internal React ownership references only to establish the event order. The committed regressions use public DOM events and a MutationObserver at the ready commit, with no React internals, arbitrary delays or ready waits between taps. They cover pointer and keyboard input in both layouts and require ten releases, final ready, microphone off, one mocked credential request and zero nonzero microphone packets.

## Focused local validation

[The final focused log](after/final-focused.txt) records six passing cases in 10.7 seconds: the four new ownership regressions, immediate Hold/Pause/End motion cleanup, and the existing ten-tap/sixty-second Hold/mute/replay/End journey. All four final screenshots were opened and inspected: the ready invitation and joined Arabic render correctly, controls are unclipped, and the microphone is off. These images come from the guarded local development fixture server, not a deployment or a real phone. The Next development indicator is expected in this local evidence.

An additional focused input run passed eight cases covering same-event capture, owning pointerup/cancel/lost-capture/out/blur, rotated-button bounds and delayed keyboard focus. Two held-view and two caption-bridge cases also passed. These counts were observed in tool output; no separate raw log was saved for those runs. Scoped ESLint and whitespace checks passed. One earlier scratch-config cleanup timeout was traced to an incorrectly unwrapped config export; the intended normal configuration passed its isolated recheck and the final six-case run without changing the app or assertions.

The fixture server was stopped and the generated `next-env.d.ts` was restored byte-for-byte to the saved production file before the parent gate began. The repaired full gate, deployment, fresh complete review and final live check are outside this focused package and remain pending here. No provider requests, real credentials, keys, passcodes, audio or ordinary speech were used or retained.

## Integrity

[manifest.json](manifest.json) lists every packaged artifact, original and distributed SHA-256, provenance and normalization. Logs and error contexts retain every line with only BOM/line-ending/trailing-whitespace normalization. Historical receipts and source snapshots retain exact bytes. The four reviewed local screenshots are under `after/`; the original failure and deterministic reproduction images are under `before/`. Diagnostic JSON contains event timing, ownership and worklet control metadata, never audio samples.
