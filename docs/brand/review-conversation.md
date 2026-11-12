# Conversation screenshot review — 12 November 2026

Reviewed all 22 PNGs below individually with the image viewer after the M3 refresh. These are desktop Chromium captures at the stated viewport sizes, not real-phone verification.

- Arabic appears joined, with the upper participant's text and controls rotated together by 180 degrees; the artwork is not mirrored. The Arabic sample wraps cleanly at 375 px and stays on one line at 1280 px.
- The pale gold and pale blue halves remain distinct. Text, active controls, microphone states and the red End control are visually legible. This visual check does not substitute for numerical contrast tests.
- No logo or wordmark appears in any conversation capture. Center controls and hold buttons remain inside the viewport, including both compact error captures.
- Error/reconnect content remains separate from participant captions and controls. Arabic and English interface variants reverse the center-control order consistently.
- Compact observation: at 320×568, the large upper English caption is only partly visible in its short caption viewport. The stylesheet intentionally provides `overflow:auto` and the caption region is keyboard focusable; the screenshot alone does not verify scrolling. At 844×390 the short-height layout omits participant headers, while captions and controls remain visible.
- No new clipping of controls, broken Arabic shaping, branding intrusion or visual overlap was found. Real iOS Safari/Android Chrome rotation, interaction and scrolling remain pending.

| Inspected file (`docs/qa/overhaul/`) | Result |
|---|---|
| conversation-arabic-rotated-ar-375x812.png | Reviewed; joined rotated Arabic, wrapped caption, controls clear |
| conversation-arabic-rotated-en-375x812.png | Reviewed; joined rotated Arabic, wrapped caption, controls clear |
| conversation-arabic-rotated-ar-1280x800.png | Reviewed; joined rotated Arabic, full caption, controls clear |
| conversation-arabic-rotated-en-1280x800.png | Reviewed; joined rotated Arabic, full caption, controls clear |
| conversation-idle-ar-375x812.png | Reviewed; distinct halves, legible notice, controls clear |
| conversation-idle-en-375x812.png | Reviewed; distinct halves, legible notice, controls clear |
| conversation-idle-ar-1280x800.png | Reviewed; distinct halves, legible notice, controls clear |
| conversation-idle-en-1280x800.png | Reviewed; distinct halves, legible notice, controls clear |
| conversation-listening-ar-375x812.png | Reviewed; active speaker/control clear, other side blocked |
| conversation-listening-en-375x812.png | Reviewed; active speaker/control clear, other side blocked |
| conversation-listening-ar-1280x800.png | Reviewed; active speaker/control clear, other side blocked |
| conversation-listening-en-1280x800.png | Reviewed; active speaker/control clear, other side blocked |
| conversation-speaking-ar-375x812.png | Reviewed; joined rotated translation, capture-off states clear |
| conversation-speaking-en-375x812.png | Reviewed; joined rotated translation, capture-off states clear |
| conversation-speaking-ar-1280x800.png | Reviewed; joined rotated translation, capture-off states clear |
| conversation-speaking-en-1280x800.png | Reviewed; joined rotated translation, capture-off states clear |
| conversation-error-ar-375x812.png | Reviewed; reconnect message and controls fit |
| conversation-error-en-375x812.png | Reviewed; reconnect message wraps without control overlap |
| conversation-error-ar-1280x800.png | Reviewed; reconnect message and controls fit |
| conversation-error-en-1280x800.png | Reviewed; reconnect message and controls fit |
| compact-error-en-320x568.png | Reviewed; controls fit; short caption viewport noted above |
| compact-error-en-844x390.png | Reviewed; captions and controls fit; compact headers omitted |

No application files were edited and no additional tests were run for this review.
