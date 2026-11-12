# Tester readiness plan

Work locally on `codex/tarjimak`. No push, deployment, account changes, paid services or live provider calls. Preserve REVIEW.md and ASTRA_PROMPT.md.

## A — Cost and correctness
- [x] C2: activate remote WebRTC audio with a muted media element; real oscillator/loopback regression test, including old-code failure.
- [x] C1: tester passcode, signed secure cookie, bounded access/session requests, Redis REST or memory store, daily budget, environment documentation and tests.
- [x] C3: pause after three idle minutes; regression test.
- [x] Acceptance: build, lint, typecheck, 59 unit and 10 E2E pass; milestone commit follows.

## B — Should-fix findings (in review order)
- [ ] S1 completion signals and late-output guard.
- [ ] S2 cancel silent taps.
- [ ] S3 capture release tail and flush.
- [ ] S4 longer hold limit and visible limit state.
- [ ] S5 inbound/outbound jitter buffers.
- [ ] S6 Gemini resumption and explicit expiry pause.
- [ ] S7 audio interruption pause.
- [ ] S8 separate provider arrival and playback metrics.
- [ ] S9 panel-language labels and processing notice logic.
- [ ] S10 precise error handling and nonfatal OpenAI errors.
- [ ] S11 portable OpenAI PCM WebSocket mode.
- [ ] Acceptance: regression tests per finding; build, lint, typecheck, unit and E2E pass; commit milestone.

## C — Complete UI overhaul
- [ ] Read design skill; generate layout concept before implementation.
- [ ] Rebuild Home, conversation and debug; self-host IBM Plex fonts, central tokens, localized panels, accessible controls and error/access/privacy screens.
- [ ] Verify responsive sizes, Arabic rotation, reduced motion, console and async states.
- [ ] Capture and inspect required Arabic/English mobile/desktop screenshot matrix in docs/qa/overhaul.
- [ ] Update README, AGENTS, acceptance and run-report (under 80 lines).
- [ ] Acceptance: build, lint, typecheck, unit and E2E pass on final commit; local commits only.

## External acceptance pending
Provider keys/live protocol, translation quality and physical iOS/Android verification require the owner. Automated fixtures do not establish those results.
