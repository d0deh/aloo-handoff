# Final safe-area focused review

Actual main at base ca5b0a0 plus integrated Part4 changes. The hashes in final-source-hashes.json identify the source used by this focused production build, not the forthcoming full gate or deployed preview.

- Production build passed; scoped ESLint and git diff --check passed.
- Focused browser run:47 passed in1.7minutes (34 leftovers,4 rotated far-half,8 listener fit,1 oversized listener).
- All six safe-area originals inspected individually: ar/en interface at320x568,375x812,844x390 with bottom34 and right12/20/44px. Complete short captions, joined native Arabic, correct participant direction,48/72px targets, no manual/status or manual/toolbar overlap, valid center hit target. Zero blocked fixture-network events.
- Narrow shrink100-to34px bottom inset resets overflow. Rotated long-text cases keep exact scrolled-end position through ResizeObserver structural remeasurement. Ordinary scroll now only updates complete-line clipping.
- Original narrow failure was genuine cropping: textheight102px in94px viewport. Global :lang(en) overrode the intended1.15 caption leading with1.5. Scoped base caption specificity restores intended leading; structural-only overflow measurement prevents expanded leading from becoming sticky and preserves scrollTop.
- Source-only final Impeccable command: IMPECCABLE_HOME=<repo>/.impeccable/runtime ./.agents/skills/impeccable/scripts/impeccable.cmd detect src/app --json. Exit0; result[] in impeccable-final.json. Project config telemetry=false; no setup/overlay rerun. Detector is supplementary, not visual proof.
- Independent source audit: no added React hooks; Part2 interrupt-enabled Hold predicate and listener focus cleanup preserved; Auto recovery status retains explicit native lang/dir/live semantics; paused manual safe offsets follow the same physical-right dock in both interface directions. No further material issue found in this scoped review.

final-focused-main contains54 images from this run. Only the six safe-area images were newly visually reviewed here; earlier Part4 images remain available for parent review/final full-gate packaging. Pre-fix-main images are non-inset historical captures, not a reproduction. failures-inset-320 contains the actual inset failure proof and source hashes; do not relabel it as final.
