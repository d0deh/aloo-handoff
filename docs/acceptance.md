# Local acceptance — 12 November 2026

This run changed the local checkout only. No push/deployment, live provider call or real-phone test was performed. The previous hosted build is not evidence for these changes.

## Automated evidence

Milestone A (`675cc5b`): build, lint, strict TypeScript, 59 unit tests and 10 Chromium E2E tests passed. Milestone B (`0451dcf`): the same checks with 76 unit tests and 10 E2E passed. Milestone C adds the rebuilt UI, responsive/locale checks and bilingual error/loading tests. Final verification: production build, ESLint, strict TypeScript, all 78 unit tests (11 files) and all 17 Chromium E2E tests pass. The same five commands are the final-commit delivery gate; no code edits follow that verification.

| Area | Evidence and limits |
|---|---|
| C1 tester gate and spending exposure | Constant-time passcode, signed secure cookie, bounded request body, access/session rate limits, daily budget, Redis atomicity and fail-closed tests. Production without passcode denies minting. Real Redis service not contacted. |
| C2 remote WebRTC audio | Actual oscillator and loopback RTCPeerConnection through the production transport; non-zero samples and media cleanup asserted. Removing the media activation reproduced zero samples and a failing test. No OpenAI call required. |
| C3 idle sessions | Fake-clock regression asserts pause at three idle minutes and fresh sessions only on explicit Resume. |
| S1–S4 turn lifecycle | Completion signals/quiet timers, late-output guard, silent taps, release tail/flush, longer hold and visible limit covered by controller/provider/worklet tests. |
| S5–S7 media and expiry | Scheduling headroom, outbound priming, Gemini resumption constraints/expiry, context interruptions and track mute covered. Physical audio routes unverified. |
| S8 metrics | Source-caption, translated-caption, received-audio and playback-onset timestamps separated in controller, persistence, summaries, UI and CSV; absent/legacy values stay null. |
| S9–S10 participant UX | Native panel labels/notices in ten languages; English/Arabic error mappings and nonfatal OpenAI events covered. Chinese notice and caption sides exercised in browser fixtures. |
| S11 portability | PCM WebSocket transport tests cover authorization, 24 kHz PCM16, 200 ms chunks including silence, output validation, queues and close. Native host integration pending. |
| Audio safety controls | Browser fixtures cover capture gates during translated/replayed playback, mute gain, pause/resume, reconnect, End and permission failure. Physical echo remains unverified. |
| UI | Four Arabic/English mobile/desktop matrices, two compact layouts, custom 404 and unit-rendered bilingual error/loading states; console and page errors absent in matrix tests. |

## Screenshots and design review

All 43 application screenshots in `docs/qa/overhaul` were opened and visually inspected individually. The 40-image matrix covers Home, passcode, consent, conversation idle/listening/speaking/error/rotated Arabic, debug and privacy, in Arabic and English at 375x812 and 1280x800. Additional captures cover 320x568, 844x390 and bilingual 404. See [review](qa/overhaul/review.md).

Start is visible without scrolling at 375x812. No horizontal overflow or clipped buttons was found at the four required sizes; centre controls are at least 48 px and talk controls 72 px. Long captions scroll inside their panel. Tests verify reduced motion, font loading, Arabic line height and rotation. Desktop Chromium displays joined RTL Arabic in the rotated half; this does not establish iOS/Android shaping.

The generated concept informed layout/color/mood only. All shipped UI text is real HTML; icons are SVG. Self-hosted IBM Plex Sans and Arabic include the license. No runtime external-font dependency or new package dependency was added.

## Needs the owner

- Configure TESTER_PASSCODE and provider keys. Configure both Redis REST variables for multi-instance limits; memory fallback resets per process. Choose daily budget and provider billing controls. Mint limits are not hard spending caps.
- Make one authenticated call per provider. Confirm Gemini accepts transcription at setup level, REST bidiGenerateContentSetup and sessionResumption constraints; record its Mandarin languageCode. Validate expiry and OpenAI errors with live sessions.
- Measure Arabic/English and Arabic/Mandarin speech quality, Saudi dialects, crowd noise, latency, output gaps and boundary alignment. OpenAI's specified model cannot output Arabic, so use Gemini for Arabic pairs without model substitution.
- Test real iOS Safari and Android Chrome: rotated joined Arabic/RTL, microphone permissions, audio unlock/loudness, interruptions, echo, mute/replay, backgrounding, Wake Lock and installed-PWA behavior. Real-phone verification remains pending as requested.

No production latency, live translation quality or physical acoustic acceptance is inferred from fixtures. Review minor findings outside the requested C/S scope separately before a wider release.


## Follow-up: unattended cost and access hardening

The independent ten-minute no-interaction guard is fake-clock tested in Hold and Auto, including repeated noise/VAD turns and expiry mid-turn. Tests verify touch resets, paused/ended/error cleanup, explicit fresh-session Resume, exactly five empty Auto turns with/without known direction, translated-output counter resets and preservation of unresolved-output fallbacks. Browser tests verify Arabic/English panel idle notices and Resume, plus bilingual hourly rate-limit copy. The idle screenshot was visually inspected locally; it is not phone evidence.

Session regressions assert malformed unauthenticated JSON/pairs return 401 without consuming the body. Access tests cover 61 concurrent attempts across distinct IPs (60 allowed), hour-boundary reset, counting per-IP-rejected attempts globally and a mocked Redis global denial returning HTTP 429/Retry-After 3600. No real Redis service or provider was contacted. Shared enforcement still requires both Redis settings.

Verification: build, lint, strict TypeScript, 92 unit tests and 19 Chromium E2E pass. All five repeat on the final commit before delivery; one local commit only, no push/deployment.
