# Debug Part 4 scratch draft

Apply only `debug-part4.patch` after the appropriate milestone boundary. The
scratch Next/Playwright configuration and other copied files are not changes.

Changes:
- A single recorded utterance opens its details and displays the timings once.
  The duplicate provider-comparison/median/p95 block is absent only for one row.
  All multirow comparisons keep their existing behavior.
- Native details/summary semantics remain. The existing chevron SVG occupies a
  fixed flex column, so a wrapped label cannot strand the marker on another line.
- Both existing Arabic/English CSV, Clear, disclosure, and Home tests run at320px.
- Four new single-turn cases cover ar/en × dark/light, Enter/Space disclosure,
  marker alignment, in-place locale switching, no duplicate metrics, no overflow.
- The matrix's one-row fixture expects its already-open record instead of the
  removed duplicate comparison and no longer clicks it closed before capture.

Observed before: English at320 had the native disclosure triangle stranded on a
separate line above its label. A single row repeated its median/p95 values and
then exposed the same values again in the details. The four new tests failed on
the repeated comparison before implementation.

Validation after: 6 focused Chromium tests passed in12.7s; all four single-row
Arabic/English dark/light screenshots inspected; strict TypeScript, ESLint, and
one Impeccable detector run (`[]`) passed. Initial combined scratch dev run had
one English locale startup failure; it passed in isolation and the final full
six-case run passed without application changes. These are scratch dev fixtures,
not production preview, physical-phone, or provider evidence.

Screenshots: `before-results/` and `after-results/`, each test's `debug-single.png`.
The final after captures disable the scratch-only Next dev indicator.

Skill workflow: used the existing brief as the direction because this is a
subagent refinement task. Existing Noto/tokens/native disclosure were retained;
no concept generation was needed for these two small layout/data fixes.
