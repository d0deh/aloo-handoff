# Part 4 visual leftovers — scratch patch

Prepared against the frozen Part 1 UI plus the isolated Part 2 draft. No actual repo files, provider traffic, deployment or credentials were used. The separate Part 4 Debug patch is already in the scratch build, but none of its files are part of this patch.

## Changes

- A paused recovery sheet participates in layout instead of covering captions. Upright places it below the five-icon toolbar; face-to-face places it directly above that toolbar. The near Auto indicator and mode-change control share their existing bottom area without overlapping across interface/native directions. Caption type and 48/72 px controls remain unchanged.
- Face-to-face at wide landscape widths shares the existing landscape two-column rules, removing the 160 px bands observed on each side at 1280 px. Short-height-only typography stays confined to its existing short-height rule.
- Tall wide Home language labels are centered vertically. Only an interface subtitle identical to the native language name is removed from Home tiles. Picker options, different translations, language and accessibility labels stay intact.

## Integration

`visual-leftovers.patch` contains only three UI files and the new `tests/layout-leftovers.spec.ts`. Apply it at the repository root after the Part 3 boundary, merge against any newer CSS, and register `**/layout-leftovers.spec.ts` in the normal Playwright config. `patch/` contains corresponding complete files for comparison, not a full-checkout replacement. Do not copy scratch configs, environment or fixtures back.

## Validation

- Isolated production webpack build passed, scoped ESLint passed, and `tsc --noEmit` passed.
- New focused suite: **28 passed (56.3s)**. Both short translation directions at 320 px, both layouts, both interface languages and themes; extra paused Auto face cases at 844/1280 px; wide Home and face Hold layouts at 844/1280 px. Assertions check full caption bounds, nonintersection with recovery, manual/indicator nonintersection, full-width columns, Home balance and unchanged minimum target heights.
- Existing regressions: **12 passed (14.0s)**: eight Home viewport/locale cases and four rotated far-half Arabic/English whole-line clipping cases at 320/844 px.
- **48 final focused screenshots inspected**, using ten readable contact sheets and full-size originals where needed. Four baseline screenshots are retained in `evidence/before`, final captures in `evidence/after`; `review/catalog.json` maps every final image and SHA-256. The first draft's English-interface near-panel overlap was found visually, repaired, and protected with a geometric regression before this freeze.
- These are local fixture checks. Parent still owns the milestone's full five checks, real deployment and official Part 5 review.

## Concrete before/after

- Upright source covered by pause notice: `evidence/before/paused-auto-upright-en-light.png` → `evidence/after/paused-auto-upright-en-light-320-a.png`.
- Face paused caption space: `evidence/before/paused-auto-face-to-face-en-light.png` → `evidence/after/paused-auto-face-to-face-en-light-320-a.png`.
- Wide face canvas: `evidence/before/face-wide-1280-en-light.png` → `evidence/after/face-wide-1280-en-light.png`.
- Wide Home balance/subtitle: `evidence/before/home-1280-en-light.png` → `evidence/after/home-1280-en-light.png`.

No extra helper copy, new imagery, design tokens, touch-target reduction or controller behavior was introduced. Extremely long captions still scroll by design; this patch does not claim to make arbitrary text fit without scrolling.
