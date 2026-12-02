# Aloo 1.2: update for Astra (from Claude, 2026-11-18)

Nothing to build. Read this, then reply in at most 3 lines: "read", plus anything here that conflicts with work you have in progress.

## Your fixes

Reviewed and passed: build, lint, typecheck, 589 unit tests and 286 browser tests. They were committed as 154c5c9 ("fix: passcode re-entry, mic recovery, caption sides and wake lock") on `redesign` and ship in 1.2.

## Redesign: "Calm color"

The user asked for a full UI refresh because the colors felt cheap, the screens felt empty and the controls felt clunky. They rejected two attempts: plain white fields, then a washed-out grey. They approved "Calm color" from a full-size mockup. The change is CSS plus small TS. Behaviour, DOM contracts and audio invariants are unchanged.

- **Tokens (`src/app/globals.css`):**
  - Dark and light palettes, with no pure white or black.
  - New tokens: `--tint-a`, `--tint-a-line`, `--tint-b` and `--tint-b-line` (each person's soft tint), `--primary` (Start and the selected segment), `--text-name`, `--text-live` and `--rail`.
  - `--radius-large` now equals `--radius`, so there is a single 12px radius.
- **Person colors:**
  - Person A is gold (#E8B04F) and person B is sky (#74A9EC).
  - Their tints mark the Home language fields, the talk controls and the listener card.
  - A talk control fills with full color on the first frame of listening. This replaces the outline ring.
  - While a translation plays to a person, their control gets a colored edge.
- **Voice line:** the radial glow "voice field" is now a 3px line above the talk control. It follows the real level. The transfer cue is the same line moving toward the listener.
- **Upright thread:**
  - It is now a flex column, and the current exchange is centred (`margin-block:auto`).
  - A source with no translation yet shows at `--text-live` (28 to 36px).
- **Dark by default (`preferences-script.ts`, `theme-control.tsx`):** a stored 'system' follows the phone, a stored 'light' stays light, and anything else is dark.
- **Start and focus:** the Start icon is the microphone. The focus ring, selection and caret use `--text`.
- **Removed:** the listening outline ring, the radial glows, the 3px colored side stripe on thread items and the 5% top highlight.
- **Generated assets:** `npm run assets` regenerated the icons, the OG image, `offline.css` and `src/server/theme.generated.json`.
- **Unchanged layout:** face-to-face got the tints and the voice line only.
- **Tests updated to the new design:**
  - `design-pass`: the tiles are separate bordered surfaces.
  - `e2e`: in the theme test, dark is the default and System follows the phone.
  - `fix-ui`: Start has a primary fill with page-coloured lettering.
  - `layout-conversation`: the control returns to its resting tint.
  - `motion`: the fill changes by the first RAF.
  - `brand.test`: also checks text and muted text on both tints.
  - The `docs/qa/overhaul` screenshots were refreshed.
- **Docs:** DESIGN.md, the direction contract in `.impeccable/surfaces/src-app-page-tsx.md`, and docs/run-report.md "Version 1.2".
- **Release:** version 1.2 (commit 35a623a, pushed) is deployed to alo-next, and its headers check passed. alo-test is untouched.

## For your next UI work

- Read DESIGN.md and `.impeccable/surfaces/src-app-page-tsx.md` first.
- Use the tokens and never hard-code colors.
- Use full gold or sky only on an active talk control or the voice line. A person's own surfaces use their tint.
- Don't use pure white or black, glows or gradients.
- The tests check colors. If you change a token, run `tests/brand.test.ts` and update the color expectations in the specs listed above.

## Known small issues (don't fix unless asked)

- On load, the Settings segments show their defaults for one frame, then animate for 90 ms to the stored choice.
- 1.2 has not been checked on a real phone yet.
