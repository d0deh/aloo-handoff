# Tester-readiness run — 12 November 2026

## Findings (status, local implementation commit, regression evidence)
- C1 fixed — `675cc5b`: signed tester gate, constant-time comparison, atomic per-IP/daily limits; access/store/server/browser tests.
- C2 fixed — `675cc5b`: muted remote media activation/cleanup; real oscillator/WebRTC test; old code reproduced zero samples and failed.
- C3 fixed — `675cc5b`: three-minute idle pause with manual Resume; fake-clock controller regression.
- S1 fixed — `0451dcf`: Gemini completion, longer OpenAI quiet window, late-output guard; completion and late-event tests.
- S2 fixed — `0451dcf`: silent release cancels immediately; silent-tap controller test.
- S3 fixed — `0451dcf`: 250 ms release tail and partial capture flush; controller/worklet flush tests.
- S4 fixed — `0451dcf`: 60-second hold limit with visible notice, Auto remains 20 seconds; limit tests.
- S5 fixed — `0451dcf`: 180 ms inbound headroom and 60 ms outbound priming; browser-audio/worklet tests.
- S6 fixed — `0451dcf`: Gemini resumption setup/constraints and expiry pause; provider/server/controller tests.
- S7 fixed — `0451dcf`: context interruption and track mute pause; audio/controller tests.
- S8 fixed — `0451dcf`: separate source/translation/audio arrival and playback metrics; metrics/CSV/controller tests.
- S9 fixed — `0451dcf`: ten native panel languages and processing notice; copy and browser tests (presentation in C).
- S10 fixed — `0451dcf`: precise bilingual messages, nonfatal OpenAI error handling; message/provider tests.
- S11 fixed — `0451dcf`: portable PCM WebSocket transport; auth, chunking, silence, output and close tests.

## Verification and decisions
- A: build, lint, typecheck, 59 unit and 10 Chromium E2E tests passed before commit.
- B: build, lint, typecheck, 76 unit and 10 Chromium E2E tests passed before commit.
- C: complete local UI overhaul; build, lint, typecheck, 78 unit and 17 Chromium E2E pass; final-commit gate repeats all five checks.
- 43 application screenshots reviewed individually, plus a generated design concept; docs/qa/overhaul/review.md records scope.
- No push, deployment, Vercel change, paid service, account creation or live provider call in this run.
- No dependencies added. IBM Plex WOFF2 files are self-hosted with their license; light theme only.
- A two-way connection uses two mint units; failed provider attempts remain counted. Limits bound issuance, not currency spend.
- Memory counters reset and are per-process; both Redis variables enable shared atomic enforcement, with failures denying minting.
- Only Vercel's overwritten IP header is trusted; other hosts share a bucket. Counter keys use hashes, not raw IPs.
- Same-origin checks use incoming Host to avoid Next's bind-address mismatch; hostile origins are rejected.
- Resume always creates fresh sessions; no retained resumption history or automatic reconnect.
- Finite completion/echo guards mitigate delayed output but cannot prove arbitrary live timing or physical acoustic isolation.
- Privacy wording distinguishes no server audio/transcripts from necessary cookie/counter state; provider retention is separate.
- React Native needs a native authenticated socket/audio adapter; portable protocol tests are not native-device acceptance.
- Removed: tagline, decorative letter mark, Home helper copy, duplicate status sentences, mixed-language panel subtitles, visible central control labels, and wide debug tables. Their accessible labels and required errors/notices remain.
- Captions scroll within fixed panels on small screens; controls stay reachable. Short landscape hides the duplicate language header, with mic state retained on the talk control.

## Needs the owner
- Set strong TESTER_PASSCODE, desired provider keys, DAILY_SESSION_BUDGET and both Upstash REST variables for shared testing; configure provider billing controls.
- Run authenticated provider checks, including Gemini setup/transcription constraints and exact Mandarin languageCode; measure speech quality, late output, latency and billing.
- Verify real iOS Safari and Android Chrome: joined RTL Arabic in rotated half, permission/unlock, interruption, echo, loudness, replay/mute, Wake Lock and installed-PWA behavior.
- Review and authorize any future push/deployment separately; existing hosted builds were not updated.
