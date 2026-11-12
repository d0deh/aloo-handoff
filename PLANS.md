# Tester readiness plan

Work locally on `codex/tarjimak`. No push, deployment, account changes, paid services or live provider calls. Preserve REVIEW.md and ASTRA_PROMPT.md.

## A — Cost and correctness
- [x] C2: activate remote WebRTC audio with a muted media element; real oscillator/loopback regression test, including old-code failure.
- [x] C1: tester passcode, signed secure cookie, bounded access/session requests, Redis REST or memory store, daily budget, environment documentation and tests.
- [x] C3: pause after three idle minutes; regression test.
- [x] Acceptance: build, lint, typecheck, 59 unit and 10 E2E pass; committed as `675cc5b`.

## B — Should-fix findings (in review order)
- [x] S1 completion signals and late-output guard.
- [x] S2 cancel silent taps.
- [x] S3 capture release tail and flush.
- [x] S4 longer hold limit and visible limit state.
- [x] S5 inbound/outbound jitter buffers.
- [x] S6 Gemini resumption and explicit expiry pause.
- [x] S7 audio interruption pause.
- [x] S8 separate provider arrival and playback metrics.
- [x] S9 panel-language labels and processing notice logic.
- [x] S10 precise error handling and nonfatal OpenAI errors.
- [x] S11 portable OpenAI PCM WebSocket mode.
- [x] Acceptance: regression tests per finding; build, lint, typecheck, 76 unit and 10 E2E pass; committed as `0451dcf`.

## C — Complete UI overhaul
- [x] Read design skill; generate layout concept before implementation.
- [x] Rebuild Home, conversation and debug; self-host IBM Plex fonts, central tokens, localized panels, accessible controls and error/access/privacy screens.
- [x] Verify responsive sizes, Arabic rotation, reduced motion, console and async states.
- [x] Capture and inspect required Arabic/English mobile/desktop screenshot matrix in docs/qa/overhaul.
- [x] Update README, AGENTS, acceptance and run-report (under 80 lines).
- [x] Acceptance: build, lint, typecheck, 78 unit and 17 E2E pass; repeat all five on the final local commit before delivery. Local commits only.

## External acceptance pending
Provider keys/live protocol, translation quality and physical iOS/Android verification require the owner. Automated fixtures do not establish those results.

## Follow-up — Unattended cost guard and access hardening
- [x] Add independent ten-minute screen-interaction guard in both modes and five-empty-turn Auto pause; localized idle notices and fake-clock regressions including repeated VAD.
- [x] Authenticate session requests before reading/parsing the body; invalid unauthenticated body regression.
- [x] Cap global access attempts at 60/hour using the same store, with 429/retry hint and multi-IP/reset regressions.
- [x] Build, lint, typecheck, 92 unit and 19 E2E pass; report appended; one local commit, no push/deploy. Repeat all five on the final commit before delivery.
