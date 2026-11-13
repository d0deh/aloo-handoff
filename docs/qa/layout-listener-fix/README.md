# Listener word-wrap repair — 2026-11-13

The expanded reader previously accepted breaks inside ordinary words while choosing its largest font. The 320 px local regression observed `entrance` on two lines at 78 px, although the reader reported no overflow. `before-deployed-appointment-320.jpg` independently shows the same defect on the interim deployed preview: `appointment` breaks before its final letter.

The fitter now measures natural word boundaries first. It permits emergency character breaks only when a token cannot fit even at the existing 24 px floor. Narrowing and widening re-run both choices; long passages retain the existing scroll behavior. No caption text, provider or audio behavior changed.

- Red: one focused case failed for the expected two-line word. The fixture privacy settings retained no screenshot or trace for that local failure. The before JPEG is the unaltered earlier deployed matrix capture, not a fabricated local failure screenshot.
- Green: all 6 new reader cases passed (16.9 s); the 9 existing realistic Arabic/English and oversized keyboard-scroll cases passed (23.3 s), using fixture-only Chromium on local development port 3001.
- Targeted ESLint passed. Impeccable reported no mechanical findings for the changed conversation files. Full production gates and deployed rechecks belong to the parent run report.
- All 8 packaged new PNGs were opened and inspected. Ordinary English words stay intact at 320/375; Arabic remains joined and RTL. The deliberately unbroken token wraps at 24 px on the phone and refits as a whole after widening. The 9 existing long-text captures were also inspected; they are not duplicated here.

The before JPEG comes from run `layout-review-after-20261113T165328Z`, captured at `2026-11-13T16:53:36.871Z`, Worker `264d8406-0c3f-42b9-b293-2b863853d4e7`, path `matrix/upright-ar-ar-en-320x568-dark/conversation-playing-b-fresh-ar.jpg`. Original SHA-256: `3c296143e61077352f664cbbafb3b2b13e5a219f00f0a9d805e28268f55ed9d6`.

`results.json` distinguishes the exact red geometry from green assertions, rather than inventing post-fix font measurements. `hashes.json` identifies packaged images and source hashes at packaging time. The fixture PNGs include the local Next development badge and are not deployed screenshots. These cases establish browser rendering, not real-phone shaping or acoustic performance. No provider calls were made; the live ledger remains 134/150, with the final ten-turn run pending explicit deployment approval.
