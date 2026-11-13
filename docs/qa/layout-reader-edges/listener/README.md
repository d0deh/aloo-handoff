# Listener scroll-edge evidence

Fixture-only Chromium development checks on the guarded local server at port 3001. Access, sessions and provider output were fixtures; no provider traffic was used. Screenshots contain synthetic text and may show the Next development indicator. This package does not establish production-gate, deployed-browser or real-phone acceptance.

## Confirmed before observations

- [PageDown followed by scroll reset](before/page-down-reset-ar-320.png): the Arabic top line is visibly sliced. The independent recovery probe recorded native keyboard scrolling continuing after `scrollTop=0`, with stale clipping followed by a 33px offset. Its [geometry](before/page-down-reset-geometry.json) and original runtime hashes are retained.
- [History rule underneath the reader](before/history-rule-en-1280.png): a short blue history rule remains visible below the reader, immediately above the controls. The history was inert but still painted. The listener regression independently caught the exposure.

Two early measurement prototypes are intentionally not used as proof of additional defects: Arabic Range/font bounding boxes include empty padding, and a later bounding-box sample still did not guarantee actual glyph ink at that horizontal point. An early selection anchor also missed actual ink. Those raw failures and traces remain locally in `work/layout-reader-edge/red` and `red-ink`; they are not copied here. The final raster-ink probe was run after the app repair, so this package does not claim a pre-repair red run of all eight final test cases.

## Assertions and final originals

The eight new cases cover English and Arabic at 320×568, 375×812, 844×390 and 1280×800. Each explicitly focuses the reader and checks a native 17px offset, PageDown, PageDown followed immediately by scroll reset, and a near-bottom offset. The [32 original after images](image-catalog.json) were each opened and visually inspected. No sliced visible glyphs, underlying history paint, separated Arabic letters or overlapping controls were observed.

The probe uses native word Range positions plus actual font-raster ink points and browser hit testing; it does not copy the application's clip calculation. Assertions require whole visible lines, at least one readable line, a 24px minimum font and the correct text direction. A separate hit test checks both history text and its colored rule while temporarily removing inert solely within the same synchronous measurement, then restoring it before paint.

Real pointer selection, focused Escape, tap dismissal and intact visible history after dismissal are exercised. The existing six cases retain ordinary word boundaries, readable-floor token wrapping and Arabic joining. One follow-up also asserts that selected text and Shift/Ctrl/Meta keyboard shortcuts are not canceled by the app; its synthetic events test handler cancellation, while the real pointer drag separately establishes selection.

## Results and provenance

- [Full listener run](green.log): 14 passed in 51.5s, including all eight new cases.
- [Affected selection-guard follow-up](selection-guard.log): 1 passed in 5.3s after the final modifier/selection guard and assertion.
- The later test-only HTMLElement narrowing passed TypeScript, scoped ESLint and diff whitespace checks. It did not alter the app. [Exact scope and ordering](checks.json).
- [Current final source snapshots and hashes](source/final-source-hashes.json) preserve runtime code and the final test as `.txt` files. The 14-case run predates the final selection guard; its affected case was rerun as documented above. The initial probe hash is labeled separately and must not be mistaken for the final test hash.
- Logs are normalized distribution copies; [provenance](log-provenance.json) records both original local and distributed hashes. Every screenshot is byte-identical to its source. Full traces, raw failure contexts, executable snapshots and audio are excluded.

Command: `npx playwright test -c "C:/Users/Admin/Documents/ChatGPT/ALO OPS/work/layout-modal-fix/playwright.dev.config.mjs" tests/layout-listener.spec.ts` (separate scratch output directories were used). Final all-five gate, deployment and complete matrix review are recorded by the parent run rather than inferred from these focused results.
