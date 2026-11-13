---
name: alo-rtl-audit
description: Audit Alo screens after language, typography, layout, caption or theme changes, or when switching Arabic/English breaks formatting. Check participant direction, mixed text, rotated panels and the screenshot matrix; not for provider-protocol or backend-only changes.
---

# Alo language and direction audit

1. Read `AGENTS.md`, `DESIGN.md` and the active brief from the repository root. Preserve existing audio and modal behavior. Use `src/providers/languages.ts` for language names/direction and `src/core/panel-copy.ts` for participant copy; do not infer either from the interface locale.

2. Reproduce both paths before fixing a mismatch:
   - Start a fresh context in each interface language; also reload with the saved preference. Observe first paint separately from the hydrated screen.
   - Switch Arabic → English → Arabic without reloading on each screen, including an open sheet and retained conversation/error state. Compare with fresh navigation in the same locale.
   - If a surface has no visible locale switch, exercise the existing locale propagation in a browser fixture and record that method; do not silently replace it with a reload or add a control just for the audit.
   - Keep the language pair, mode, theme, captions and focus state stable across interface switches. Check the document's `lang` and `dir`, title, controls and dialogs after each change.

3. Check language at the element that owns the text:
   - Each Home participant tile and conversation half needs its person's `lang` and `dir`: `ar`/`ur` are RTL; `en`/`zh` are LTR. Interface language must not override them.
   - In a tile/sheet, the own-script language name follows its language; the smaller interface-language label follows the interface. Give each differing fragment explicit attributes.
   - Source and translated captions must belong to the correct speaker/recipient, retain their actual language and remain selectable real text. Do not mirror Arabic glyphs or the bilingual wordmark.
   - Check each participant's listening, wait, playing, paused, idle and recovery copy. A talk control's accessible name must match its visible state, including when blocked.
   - Render real Arabic and Urdu strings at every type token and weight; inspect joining, diacritics, line height and fallback glyphs. Check Chinese, Devanagari and Bengali fallbacks rather than assuming the Arabic/Latin font covers them.

4. Stress mixed direction and layout:
   - Put `OpenAI`, `Google Gemini`, `CSV`, `p95`, `1600 ms`, `12:30`, `١٢` and `12` inside Arabic sentences; put Arabic inside English. Check question marks, parentheses, slashes and trailing punctuation visually.
   - Isolate embedded fragments with `<bdi>` or `unicode-bidi: isolate`; set a known fragment's direction explicitly. Do not reverse strings or insert bidi control characters as layout fixes.
   - Use logical inline/block spacing, alignment, borders and positioning. Search physical `left`/`right` declarations and inspect any directional transforms against the owning element's direction.
   - Mirror navigation/directional icons where their meaning requires it; do not blanket-mirror icons, lettering or the whole RTL layout.
   - Test long source/translation, multi-line errors and numeric debug rows. Caption scrolling may be intentional; document overflow, clipped essential text and overlapping controls are not.
   - Measure real hit boxes: controls at least 48px, talk pills 72px. Home must fit 320×568 and 375×812 without scrolling under the redesign brief; legal copy may scroll.

5. Inspect the far half independently:
   - Confirm a single 180-degree rotation (`matrix(-1, 0, 0, -1, 0, 0)`), with correct local RTL/LTR layout and readable joined text when viewed from that person's edge.
   - Inspect both pair orders, caption prominence, outer-edge talk pill, centre label, safe areas, dock clearance and touch/pointer coordinates. Do not use a second RTL transform to compensate for the rotation.
   - Exercise Hold release/cancel/exit, Pause/Resume, replay/mute and End after locale changes. Layout/motion must not delay capture or change the established audio gates.

6. Run the matrix with fixture-only traffic and inspect its outputs:
   - Current regression entry points: `npm run build`, then `npm run test:e2e -- tests/e2e.spec.ts tests/design-pass.spec.ts`; focused copy coverage: `npm test -- tests/localization.test.ts`.
   - The registered `tests/redesign-matrix.spec.ts` runs four representative combinations by default. Use `--list` to verify selection before starting.
   - Build then set `UPDATE_REDESIGN=1` and run `npm run test:e2e -- tests/redesign-matrix.spec.ts --workers=4`. Unset the flag afterward. Validate the current-run manifest and 64 case receipts. Keep historical UPDATE_QA and UPDATE_DESIGN captures separate.
   - Cover every screen/state × interface `ar/en` × pair `ar/en`, `en/ar`, `ur/en`, `zh/ar` × 320×568, 375×812, 844×390, 1280×800 × dark/light. Include fresh and no-reload switch paths; record any non-applicable dimension explicitly.
   - Include Home/pickers, passcode/consent/install, conversation idle/listening/waiting/playing/paused, empty/long/error/limit/no-signal/mic-denied states, debug, privacy/terms, in-app-browser, offline and 404/error shells.
   - Assert computed per-element direction, no document overflow, no clipped essential text and no overlapping controls. Compare bounding boxes before/after switching; a correct `html[dir]` alone is insufficient.
   - Save named captures and a coverage receipt under `docs/qa/redesign/`, identifying screen/state, interface, pair, viewport, theme, switch path and tested revision. Wait for fonts and stable UI for layout captures; retain distinct startup captures for flash checks.
   - Open every generated screenshot yourself. Check receipt counts against the planned combinations, inspect failures/diffs and rerun affected cases after fixes. Do not replace visual review with a green test count or overwrite historical evidence casually.
   - Keep credentials, real speech and ordinary captions out of artifacts; use the existing network-blocked browser/conversation fixtures. A live-provider run requires the separate `alo-live-check` procedure.

7. Use the repository's actual failures as regression examples:
   - Pre-redesign Home `.language-row` inherits the interface direction instead of declaring the participant's language/direction; test English and Chinese inside Arabic UI, and Arabic/Urdu inside English UI.
   - Saved English can initially show Arabic SSR before hydration: `docs/qa/finish-pass/after-review.md` links the captured case. A correct stable screenshot does not establish flash-free startup.
   - Arabic consent previously mixed unisolated OpenAI/Google names; POLISH added `<bdi dir="ltr">`. Keep punctuation/order checks when rewriting that copy.
   - Terms' privacy target measured 24px in English and 27.19px in Arabic before its 48px fix. The wrapped English provider-change link also once had a parent intercept its click. Measure and click the target; do not force-click through a failure.
   - The seam Swap covered Urdu/English in short landscape and the Mandarin subtitle at 320 px. Check actual text ranges, not only tile bounds. Leave space for the seam on both axes.
   - A short landscape recovery dock once left less than one Arabic line visible. Measure the caption viewport against the largest populated line-height and inspect the scrolled caption.
   - Talk names once stayed “Hold” while visibly waiting/paused, and End lost focus. Keep the state-name and focus checks from `tests/access-modal.spec.ts`, `tests/design-pass.spec.ts` and the finish-pass receipts.

8. Report the exact failing combination, observed rendering/interaction, fix and evidence path. State what remains weak. Chromium emulation does not verify physical iOS Safari/Android Chrome shaping, safe areas, native sheets or acoustics; real-phone rotated Arabic remains pending until actually observed. Add newly demonstrated RTL failures here without expanding the skill beyond 80 lines.
