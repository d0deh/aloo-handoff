# Part 3 motion gate diagnosis

Original failures preserved in sibling directories with screenshot, error context and full trace.zip.

Reduced motion: trace keyboardDown264258.743 ms, keyboardUp264343.466 ms (84.723 ms), synthetic provider response264349.141 ms (5.675 ms later). The fixture answered before the first partial flush/release tail had established a completed input turn. It now waits for translating and asserts the rendered reply before ready. No app timing or guard change.

Meter RAF on: original fifth capture reported 60928 actual captured samples and60928 delivered samples, but enabled render span 61056 samples (128 difference,2.667 ms at 48 kHz). Other four captures had zero deficit. Playback had25 buffers, ~8.3e-14 ms calculated gap, no late starts. The old metadata cannot distinguish an unavailable-source quantum from an interior input or callback gap. This report does not assert which caused that original observation.

Probe correction: retains raw missingRenderSamples and the existing <10 ms raw-clock bound. Adds leading/trailing empty-source counts, interior empty-source counts, skipped process-clock samples, and first/last actual-input positions. Hard checks still require every actual sample delivered exactly once, zero missing samples within the actual input interval, and zero interior empty input. No blanket128-sample tolerance. Captured sample count must remain positive.

Actual production worklet/probe unit cases prove benign leading/trailing source-unavailable quanta are distinguished from an interior empty quantum, skipped processing, and a lost packet. Both units pass. Final meter RAFoff/RAFon/reduced-motion browser cases pass (3tests37.2s); TypeScript and scoped ESLint pass. No app source change or provider request was made for these corrections.
