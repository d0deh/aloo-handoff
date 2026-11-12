# Shell screenshot review — 12 November 2026

Each image below was opened at full image size after the M3 refresh. This is a visual review of the captured desktop Chromium rendering, not real-phone or interaction acceptance. No application edits were needed from this review.

| Screenshot in `docs/qa/overhaul/` | Observed result |
|---|---|
| `inapp-browser-ar-375x812.png` | Pass. Paired path wordmark stays intact; Arabic is joined and right aligned. Mixed Safari/Chrome heading wraps without clipping. Copy-link recovery is a clear full-width control. |
| `inapp-browser-en-375x812.png` | Pass. Left alignment is consistent across wordmark, external-browser symbol and text. The heading and explanation wrap within the viewport; Copy link remains prominent. |
| `inapp-browser-ar-1280x800.png` | Pass. Bounded content column stays right aligned in RTL. Paired wordmark is unmirrored; Arabic/Latin browser names read in the intended order; recovery control is clearly separated. |
| `inapp-browser-en-1280x800.png` | Pass. Wordmark and recovery content share the left edge of the bounded column. Heading stays on one line, and the blue Copy link control has clear contrast. |
| `offline-ar-375x812.png` | Pass. New two-stroke icon is distinct against blue. Joined Arabic, description and retry button follow the right edge. No overflow or blocked recovery control. |
| `offline-en-375x812.png` | Pass. The icon and offline heading use a consistent left edge; the description fits the narrow width and Try again stays easy to identify. |
| `offline-ar-1280x800.png` | Pass. RTL alignment and readable line spacing are retained in the bounded column; the short retry action has ample space. |
| `offline-en-1280x800.png` | Pass. Identity, offline state and retry action form a clear sequence without added decoration. No clipping or unexpected stretching. |
| `not-found.png` | Pass. The paired wordmark is clear. Arabic and English error blocks retain their own reading direction; the bilingual Home control is visible and large enough in the captured layout. |

The small square offline icon and path wordmark are different approved forms of the same identity. The Arabic mobile embedded-browser heading wraps the final browser name onto its own line; this remains legible and does not warrant extra layout or copy. Contrast is verified by the separate palette regression, and recovery behavior by existing automated tests. Screenshots alone do not prove either behavior.

## Additional state captures

All seven images in `docs/qa/brand/` were opened individually at full image size after their successful capture run. No additional visual fixes were identified.

| Screenshot | Observed result |
|---|---|
| `home-keyboard-focus-en-375x812.png` | Pass. Strong visible focus surrounds the language switch without clipping. The paired wordmark, contrasting language fields and selected Hold mode remain clear; Start and legal links fit the viewport. |
| `home-pending-en-375x812.png` | Pass. Connecting replaces the Start label on a visibly inactive light button; its text remains readable and the layout does not jump. No added activity decoration competes with the state. |
| `passcode-error-en-375x812.png` | Pass. Brand and access heading establish the screen. Passcode stays masked, the red error appears immediately below the field, and Continue/Go back remain visible and distinct. |
| `debug-empty-en-375x812.png` | Pass. Provider selection and the Arabic-output limitation are readable. The empty-state sentence explains how to obtain measurements; inactive export/clear actions do not compete with the selected provider. |
| `conversation-paused-en-375x812.png` | Pass. The two surface colors remain distinct; both participant labels and paused controls use their respective language. The central play icon clearly replaces pause. No brand mark was added to conversation. |
| `conversation-muted-en-375x812.png` | Pass. The central speaker-with-cross control uses a filled selected state, distinguishing translated-audio mute from the talk controls. Both talk buttons remain clear and within their halves. |
| `conversation-auto-en-375x812.png` | Pass. Listening is visible in each participant's language with matching active controls. The central Use hold to talk action remains legible and available; the rotated top half is aligned without clipping. |

The conversation captures have English in the rotated half and Arabic in the lower half; they do not establish rotated Arabic acceptance on physical phones. Still images establish state legibility, not press timing, microphone capture or animation quality.

## Final M4 shell re-review

After the final `UPDATE_QA` refresh, all nine shell images in the first table were reopened individually at full image size: four embedded-browser views, four offline views and `not-found.png`. All remain visually sound. The paired wordmark/icon, joined Arabic, RTL/LTR alignment, browser-name wrapping and recovery controls remain clear, with no clipping or unintended residual animation state. No new visual issue was found; no application edits or tests were performed for this re-review. Motion behavior and timing are documented separately in `docs/qa/motion/`.
