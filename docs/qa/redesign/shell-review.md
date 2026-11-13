# Redesign shell review

Reviewed the final fixture matrix run `redesign-1794557570140` on 2026-11-13. All 64 combinations passed, producing 4,288 JPEGs from one source-hash set. All 4,288 image hashes match the [manifest](matrix/manifest.json). The [catalog](matrix/index.html) links each combination.

## Scope and method

The shell subset contains **1,856 captures across all 64 combinations**, representing **472 distinct image hashes**. I visually inspected every distinct shell image through 84 labeled contact sheets, including every segment of tall documents, and opened eight original images for compact text and landscape details. Byte-identical copies share the same visual assessment. Contact sheets crop unused side margins and scale images; the original evidence remains unchanged.

Coverage includes empty and invalid passcode, hourly access limit, consent, install instructions, unavailable provider, empty and populated Debug, privacy, terms, 404, app offline, static offline, in-app browser guidance and the real Next error boundary. Each applicable state includes both the fresh locale and an in-place switch. Static offline is captured in each fresh locale separately. Home, language/theme pickers and Conversation have separate reviews.

## Findings

- At 320px and 375px, access fields, error messages and sheet actions remain legible and separated. Arabic letters join and paragraphs follow RTL; provider names, language codes and numeric measurements remain readable in the mixed-direction Debug rows.
- Light and dark shells use the same hierarchy and geometry. Focus rings are visible on the passcode field; invalid and limited states retain their error copy. The disabled limited action is visually distinct.
- Install instructions retain the Close and Not now exits. Legal text wraps without horizontal overflow; long documents and populated Debug scroll normally. Recovery screens retain a clear primary action and the intended secondary translation.
- **Remaining constrained-height limitation:** at 844×390, access/consent content can extend below the native dialog's initial scroll position. The primary action may appear as a partial strip and Back can be below the fold. This is scrollable content, not content removed from the dialog. The matrix successfully submits access forms using normal scrolling and verifies Escape/focus return. Existing bilingual modal tests cover Back; this review did not separately operate Back at 844×390. A shorter header or tighter vertical spacing would improve action discoverability in a future polish pass. No source change was made during this review.

Originals inspected at full size:

- [320 dark passcode](matrix/ar-ar-en-320x568-dark/passcode-fresh-ar.jpg), [320 dark install after English switch](matrix/ar-ar-en-320x568-dark/install-switched-en.jpg), [320 dark Arabic Debug](matrix/ar-ar-en-320x568-dark/debug-populated-fresh-ar.jpg).
- [320 light Arabic consent](matrix/ar-ar-en-320x568-light/consent-fresh-ar.jpg), [320 light Arabic privacy](matrix/ar-ar-en-320x568-light/privacy-fresh-ar.jpg).
- [844 dark invalid passcode](matrix/ar-ar-en-844x390-dark/passcode-invalid-fresh-ar.jpg), [844 dark consent after English switch](matrix/ar-ar-en-844x390-dark/consent-switched-en.jpg), [844 light English Debug](matrix/ar-zh-ar-844x390-light/debug-populated-switched-en.jpg).

## Evidence limits

This is rendered Chromium fixture evidence with reduced motion and a simulated iPhone user agent for install instructions. It does not establish native iOS Safari or Android Chrome behavior, software-keyboard behavior, actual installation, live translation quality, or real-phone touch comfort. Automated geometry checks passed for 48px controls, 72px Hold controls, horizontal overflow, control overlap and modal bounds; screenshots complement those checks rather than replacing physical-device testing. No real credentials, ordinary transcripts or provider traffic were used.
