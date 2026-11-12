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

## M4 rereview — 12 November 2026

Opened and visually inspected every refreshed PNG in the 22-file checklist above, plus all seven refreshed `docs/qa/brand/` images: `conversation-auto-en-375x812.png`, `conversation-muted-en-375x812.png`, `conversation-paused-en-375x812.png`, `debug-empty-en-375x812.png`, `home-keyboard-focus-en-375x812.png`, `home-pending-en-375x812.png`, and `passcode-error-en-375x812.png`.

- Meter bars and greeting strokes remain separate from labels and captions in both participant halves. Listening, playback, muted and paused states have no visible text overlap; idle captures have no stray meters. The Auto capture shows both listening indicators without implying a detected language.
- Hold controls retain their visible 72 px height, and the center controls retain space for 48 px targets. Neither compact error layout clips a control. Keyboard focus is clearly visible on Home; pending and passcode-error text fit without displacing their actions.
- Joined Arabic, RTL control ordering and the upper half's 180-degree rotation remain intact. No conversation logo appears. The previously recorded 320×568 clipped caption viewport remains; scrolling and hit testing cannot be established from these images.
- No new visual defect found. These static desktop Chromium captures do not establish animation timing, audio continuity, numerical contrast, or real iOS/Android behavior. No source edits or additional tests were made for this rereview.
