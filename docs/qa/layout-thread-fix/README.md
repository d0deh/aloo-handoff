# Upright history clipping repair

This is focused local Chromium evidence with fixture-only API/provider responses. It is not the final deployed matrix or real-phone acceptance.

The original fresh deployed matrix exposed blank history and an orange rule with no visible source. A local probe reproduced the blank after an advanced/resumed clock: scrollTop changed to 16392 while the long paragraph retained its previous middle-scroll clip. Deferring an already-delivered scroll event by another animation frame caused a stale visible range. A separate wide-grid measurement found the one-line Arabic source stretched to 15161px, matching its adjacent long translation; its border therefore continued through empty space.

The repair clips synchronously in the native scroll event and initial layout paint, uses a zero-area clip when no complete line is visible, and aligns exchange paragraphs to their natural height. Rotated text still uses local offsets, and structural overflow remeasurement preserves scroll position.

- `before/`: six diagnostic originals plus two geometry receipts, captured before these repairs. No pre-probe source hash was recorded; these are local reproduction evidence, not a versioned release snapshot.
- `after/`: 24 final focused originals, covering top/middle/bottom at four viewports in both interface languages. The repeated return-to-top assertion uses the same screenshot filename. Every original was opened and inspected.
- `source/`: post-run source archives ending in `.txt`, with raw byte hashes in `manifest.json`; no executable source snapshots are included.
- `manifest.json`: exact focused command and tool-session result, file/source hashes, review and limits. Geometry assertions were evaluated during the tests; their in-memory Playwright attachments were not persisted by the list reporter.

Final focused result: **19 passed (1.0m)**: eight new same-scroll-event history regressions, one oversized reader test, four rotated whole-line/scroll-preservation tests and six safe-area tests including shrink/grow reclassification. Scoped ESLint passed. The development indicator in these captures belongs to the shared dev server.

No provider was called, and no key was read. The parent owns the subsequent production all-five gate, deployment and fresh full matrix. Real-phone verification remains pending.
