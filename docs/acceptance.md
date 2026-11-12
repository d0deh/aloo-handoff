# Local acceptance — 12 November 2026

Changes are local only; nothing was pushed or deployed. Physical iOS/Android and authorized provider acceptance remain pending. An accidental test-import live invocation occurred during harness development: [incident evidence](live-check-incident.md) records four Gemini attempts and possible additional interrupted attempts. Those calls are excluded from acceptance.

## Current automated gate

Production build, ESLint, strict TypeScript, **146 unit/regression tests (20 files)** and **36 Chromium E2E tests** pass. All five repeat on the final delivery commit. Unit tests block external fetch/socket access; CLI subprocess fixtures also block environment/key reads and all networking. E2E starts a production server with empty provider keys and a fixture passcode. No native client was built.

| Area | Evidence and limit |
|---|---|
| Access/cost | Per-IP bucket precedes global 60/hour access bucket; sixty guesses from one IP leave another able to attempt. Authentication precedes body parsing. Signed gate, request limits, daily budget and mocked Redis regressions pass. Shared enforcement needs both Redis settings; this is not a hard spend cap. |
| Idle/empty turns | Independent ten-minute interaction guard in both modes despite continuous VAD; five empty Auto turns; three-minute idle pause; localized notices and user-only Resume. |
| Audio lifecycle | Capture gates, release tail/flush, silent cancellation, completion, expiry and interruption tests. Pause ends tracks; Resume reacquires from its tap. Late permission/worklet callbacks cannot reactivate capture. Per-stream onset scheduling was already correct. |
| Browser OpenAI | Actual oscillator/loopback RTCPeerConnection verifies nonzero remote audio through the retained muted player; this test contacts no OpenAI endpoint. |
| Portable protocols/metrics | Authenticated PCM transport, chunking/silence/close, exact models, caption sides, ten-language controls and timings-only metrics/CSV. Native adapters remain untested. |
| Install assets | Arabic standalone/portrait/root manifest, token theme, SVG and PNG/maskable/Apple/favicon/OG exports. Dimensions/safe mask tested. Chromium reports zero manifest/installability errors in the [receipt](qa/overhaul/installability.json). |
| Phone shell | Install event/dismissal/standalone, handoff, offline recovery, Android haptics and simulated insets on both facing controls tested. Physical-phone behavior remains pending. |
| Offline/updates | Six allowlisted shell assets only; no API/audio/transcript/live-page caching. Workers wait for old clients and never reload a conversation. First-ever offline access is unsupported. |
| Launch/security | Localized metadata, public sitemap/robots, private-state noindex, bilingual terms/privacy, server-only guards and hashed anonymous safety identifier. Exact-endpoint CSP retains static inline bootstrap, excludes production eval. Fixture conversation has zero CSP/console/page errors. |
| Async recovery | Twenty-second credential deadline; access/start/resume/reconnect, install, copy-link, offline and worker retries have pending/error paths. Optional Wake Lock denial is nonfatal. |
| Harness | Actual mint/protocol code, local authenticated socket tests, six fixture directions/probes, twelve-attempt cap, missing-key skips, schema-only alternatives, wire-code distinction, redaction and bounded drain. Guarded fixture command passes. The later authorized Gemini [live report](live-check.md) accepts setup in four sessions but records two no-output timeouts and two inconclusive fallback directions. |
| Native path | [33-line plan](native-plan.md) checked against official docs; no project/account/service created. |

## Visual review

The earlier 43 application captures remain historical evidence. This run added 20: install Home/instructions, in-app handoff, offline and terms in Arabic/English at 375x812 and 1280x800. Every new capture was opened individually. Eight install/Home images were reviewed again after Terms; two later equivalent recaptures were also inspected. Normal tests preserve screenshots unless UPDATE_QA=1 or a file is missing.

Start stays above the phone fold; instructions/documents may scroll. No horizontal clipping was found. Desktop Arabic is joined/RTL, including the rotated fixture; this does not establish phone shaping. Simulated insets clear both talk controls. Reduced motion and selectable captions remain covered. Concepts informed direction only; shipped UI is HTML/SVG with local fonts and shared tokens.

## Remaining acceptance

- Check Gemini usage/billing around the accidental 07:17 local run before further traffic. The incident is not a successful live test.
- Verify access settings/provider billing limits securely; use Redis for shared enforcement. Run the unflagged harness only when live traffic is intended.
- Install Arabic/Mandarin voices and regenerate samples. English fallback cannot settle Mandarin source-code normalization (zh-* versus cmn-*), native recognition or dialect quality. The current Gemini setup was accepted in the authorized run; alternatives were not needed. Translation output and native-language recognition still require successful checks.
- Test real Safari/Chrome microphone grant/denial, Pause indicator release, Resume activation, loudness/routes, interruptions, echo, late output, mute/replay, backgrounding/Wake Lock, safe areas and rotated joined Arabic. Then test installed launch/update/offline behavior.
- Authorize a separate push/deployment before assessing this revision from an HTTPS link. Store distribution follows the native plan only if needed.

No fixture timing is measured provider latency or an acoustic result. No physical-device or translation-quality success is inferred.
