---
name: alo-design-review
description: Review Alo screens before accepting visual work or finishing a redesign, checking the owner's taste, two-voice tokens, real-audio effects, phone readability, and remaining weaknesses. Use with rendered screens; not for backend-only changes or provider-quality evaluation.
---

# Alo design review

1. Read the current `DESIGN_PROMPT.md`, `DESIGN.md`, relevant run-report section, and owner picks in `docs/brand/owner-picks/` if present. Owner picks outrank generated concepts and `docs/brand/next-concept.svg`. The redesign brief retires IBM Plex, blue/cream and the Call and answer mark; do not preserve them as taste constraints.
2. Judge against the stated taste: the owner rejects bland, lifeless, generic UI. Seek Linear's confident hierarchy and layered surfaces, Raycast's precise controls, and Arc's colour identity and responsive delight. Borrow their principles, never their layouts or branding. A passing build or clean detector does not establish this quality.
3. Use the project-local [Impeccable skill](../impeccable/SKILL.md) for the relevant review. Keep telemetry off and process-only `IMPECCABLE_HOME` at `.impeccable/runtime`; no Live server or overlay. Keep independent design and detector assessments separate until synthesis. Do not run provider traffic to make a visual review look complete.
4. Inspect useful concepts before major implementation: six conversation phone mockups covering idle, speaking, travelling light and playing across dark/light; six overlapping-light icon ideas; and a four-frame travelling-light storyboard in `docs/brand/concepts/redesign/`. Record the chosen direction and reason. Generated references never become shipped UI or raster text.

## Check the system

5. Check all colour, type, spacing, radius, stroke and motion values against tokens in `src/app/globals.css`; no duplicated hardcoded values elsewhere. Use these brief baselines, recording any WCAG AA correction and its measured reason:

| Token | Dark | Light |
| --- | --- | --- |
| `--bg` | `#0A0B0D` | `#F5F6F8` |
| `--surface` / `--surface-2` | `#131518` / `#1B1E22` | `#FFFFFF` / `#ECEEF1` |
| `--line` / `--line-strong` | white 8% / 14% | black 9% / 16% |
| `--text` / `--muted` | `#F2F3F5` / `#8B9099` | `#0B0C0E` / `#5C626B` |
| `--danger` | `#FF5A5A` | `#D92D2D` |
| `--voice-a` / `--voice-b` | `#FF7A3D` / `#3EC8FF` | `#D9541A` / `#0B84C6` |
| `--on-voice` | `#050607` | `#FFFFFF` |

6. Check system/dark/light selection persists and applies before first paint without a flash; system is the default preference. Manifest, icons and theme-color use dark-theme values. Check both themes, including muted text, filled voice controls and error states.
7. Check self-hosted Readex Pro and its OFL license; render actual Arabic, English and Urdu strings at every size before accepting it. Inspect joining, diacritics and weight balance; document a coordinated Latin/Arabic alternative if needed. Keep Chinese, Devanagari and Bengali system fonts.
8. Keep five sizes: 13, 15, 18, 28, and fluid captions 34–48; weights 400/500/600. Arabic/Urdu running text uses 1.7 line height and large captions 1.35; Latin uses 1.5 and 1.15. Use 4 px spacing multiples, 24 px large radii, 12 px small radii, full-pill talk/Start/dock shapes, and one 1.75-stroke icon set.
9. Permit light only in the specified places: the outer-edge radial voice field; the Start control's horizontal `--voice-b` to `--voice-a` blend; and a 4–6% white top highlight on raised surfaces. Static idle voice fields may sit around 10%; they must not pulse by themselves. Inspect the two-light icon at 48 px and keep the paired path wordmark upright; no conversation logo.

## Look at the phone

10. Inspect a rendered 375×812 screen at arm's length, then 320×568. Ask these concrete questions before zooming in:
    - Can each person read the incoming translation first, without searching past chrome? Own words stay subordinate once translation arrives.
    - Is the active speaker, waiting transfer, listener playback, or stopped state recognisable without reading the status label?
    - Do the warm first-person and cool second-person colours remain distinct, with clear text in both themes?
    - Are 72 px talk pills and 48 px dock controls comfortable, with the Start action in thumb reach and safe edges on the rotated half?
    - Does Home fit without scrolling, and do sheets, captions, focus rings and recovery actions avoid clipping or overlap? Wide screens retain a phone-width Home column.
    - Does every stopped/error state offer one understandable action, with its message in each participant's language, without turning the dock into a stack of competing buttons?
11. Check a bottom sheet’s moving contents and final modal bounds independently. Measure compact caption viewport against at least one full line and inspect the two facing labels next to the expanded dock. A capture of a scheduled playback phase may still show the transfer. Verify actual post-gain level before recording the recipient field.
12. Use [alo-rtl-audit](../alo-rtl-audit/SKILL.md) for language switching and the full screenshot matrix. Compare fresh loads with in-place switches; inspect every capture in `docs/qa/redesign/`, not only passing bounds assertions. Preserve genuine modal focus, matching visible/accessibility labels, selected-provider notices and offline recovery established by POLISH.

## Watch the interaction

13. Watch real fixture input and playback: the speaker field follows post-gate microphone samples; the listener field follows playback samples. Use one RAF and transform/opacity only. Fields switch off when paused or stopped; room noise, prerecorded decorative motion and invented levels cannot stand in for voice evidence.
14. Verify the translating field contracts and travels through the dock toward the listener throughout the actual wait, ending when playback starts. A fixed animation timer must never imply completion or delay audio. Tiles trade places, sheets rise from their trigger, and dock messages grow from the dock rather than popping in.
15. Keep three duration tokens and two curves; document retuning. Press feedback must begin within one frame with scale 0.97 and border/fill brightening. Input, microphone acquisition and audio scheduling remain synchronous before animation. Run existing motion timing tests; reduced motion uses instant changes, stationary bars and a simple transfer colour change.
16. Reject purple/indigo/violet, gradient text, glass blur, decorative shadows, idle decorative loops, emoji icons, small uppercase labels, taglines, marketing copy, raster text, and a page-wide entrance fade. Do not add extra effects to disguise weak hierarchy or generic composition.

## Give a candid verdict

17. Write `docs/brand/redesign-critique.md` under 40 lines: identify where this still looks generic, where it falls short of Linear/Raycast/Arc, and what a designer would change next. Rank and fix the top five within the authorized scope, then name what remains weak with screen/state evidence. Do not replace criticism with “polished”, “premium”, or a blanket success claim.
18. Report build/lint/typecheck/unit/browser results separately from visual judgment. Distinguish fixture observations, deployed observations and physical-phone evidence; emulated viewports do not prove real Safari/Android, acoustic performance or live translation quality. Keep remaining limits in the run report. Update this skill at the redesign's end only with concrete lessons actually observed.
