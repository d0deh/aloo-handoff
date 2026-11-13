# Assessment B: detector and deployed browser evidence

Target: `src/app`, slug `src-app`; deployed URL `https://alo-test.d0deh7.workers.dev`. Parent identified the intermediate deployment as version `a6b06326-131d-4161-9b0c-bb28fb7030ec`; that version identifier is supplied provenance, not a version independently exposed by the page. Inspected 2026-11-13 07:02–07:06 UTC.

This assessment was independent of Assessment A. B did not read A findings, and withheld detector findings from the parent until the parent confirmed A had completed its primary-flow review. Existing design and the user brief substitute for new interviews in this delegated read-only assessment.

## Detector

Ran the project-local context command once and `impeccable detect --json src/app` once, with process-only `IMPECCABLE_HOME=C:/Users/Admin/Desktop/tarjimak/.impeccable/runtime`. Telemetry remains disabled by project config. The detector exited 0 and returned `[]`: zero findings, zero rule/file locations, no false positives to triage. No ignore file exists. `detector.json` retains the exact output. Empty detector output is not a complete accessibility or usability certification.

## Browser evidence

Used a new native Playwright tab in isolated context `polish-assessment-b-20261113`. HTTP requests were allowed only as GET/HEAD to the exact deployed origin; `/api/session`, all other origins, other methods, and WebSockets were blocked before first navigation. No credentials, access submissions, session mints, provider calls or microphone access occurred. The guard recorded zero attempted blocked requests. Both observed `/api/access` GETs returned 200; the page-error and console warning/error collections stayed empty. `network-and-modal.json` retains the receipt.

| Surface | Evidence | Outcome |
| --- | --- | --- |
| Arabic Home | 320×844, 390×844, 1280×800 CSS px; screenshots and bounding boxes | Document width equals viewport width; no horizontal overflow or controls outside horizontal bounds. Measured interactive controls are at least 48 px tall. Arabic is joined and RTL; the paired wordmark stays upright. |
| English Home | 1280×800 screenshot, 320×568 access entry | Direction switches to LTR; Arabic language option remains joined. The primary action and selections remain legible. |
| Arabic access modal | 390×844 and 320×568 viewport screenshots; accessibility snapshot and focus checks | Native `dialog:modal`; textbox accessible name is `رمز الدخول`. Explicit focus attempt on background Start leaves focus on the modal input. Escape and Back close it and return focus to Start. At 320×568 both dialog actions remain inside the viewport (bottom of Back approximately 500 px). |
| English access modal | 320×568 screenshot and accessibility snapshot | Passcode field is labeled; actions fit. Full-page capture also includes background content below the viewport, so use the viewport capture for modal coverage claims. |
| English Debug, empty | 320×844, 390×844, 1280×800 screenshots and bounds | No horizontal overflow; all measured controls at least 48 px tall. Provider selector, empty state and Home action remain legible. |
| Arabic Debug, empty | 390×844 screenshot and accessibility snapshot | Joined right-aligned Arabic, correct RTL navigation direction, upright Latin provider names, visible return action. |

No actionable implementation defect was identified in these inspected signed-out surfaces. Native Chromium Tab navigation visits browser chrome between modal cycles (`document.hasFocus() === false`); it never focused an underlying application control. This is a browser-chrome excursion, not an escaped background tab stop. The initial boolean-only focus probe was refined to distinguish the two.

## Limits and run notes

- Consent after authentication, active/paused conversation, the rotated panel, and populated Debug metrics were not entered because the scope prohibited credentials and provider/session traffic. Existing fixture results are separate evidence; this report does not recast them as deployed acceptance.
- Desktop Chromium at phone-sized viewports does not establish physical iOS Safari/Android Chrome shaping, acoustic performance, or live translation quality.
- Live mode, live server and overlay injection were deliberately omitted because repository AGENTS.md and `docs/impeccable-setup.md` prohibit them. Ordinary native-browser screenshots, DOM bounds, accessibility snapshots and network/focus receipts are the fallback evidence. No overlay is claimed.
- No local server was started. The isolated browser tab was closed after inspection. Screenshots were first saved under the native tool's permitted workspace root and copied here; the first requested outside-root screenshot path was refused, with no image written there. Safe evidence is retained; no temporary app files or source edits were made.
- One attempt to save a receipt through a browser-tool dynamic import failed because that tool has no dynamic-import callback. The completed interaction was rerun, returned as plain metadata, and saved through the filesystem tool; the final receipt is valid.
- Questions skipped: parent requested a bounded unattended assessment. Snapshot/trend synthesis belongs to the parent after combining A and B.
