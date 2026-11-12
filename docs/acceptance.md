# Alo local acceptance — 12 November 2026

The product was renamed to Alo / ألو in this run. Saved preferences, consent, installation dismissal and timing records migrate to the new namespace; the new cookie requires one sign-in. Hosting/repository/folder identifiers are unchanged. Canonical metadata uses the existing production domain supplied by Vercel, or SITE_URL on another host, with localhost for local builds. [Vercel system-variable documentation](https://vercel.com/docs/environment-variables/system-environment-variables) confirms the production domain is available at build and runtime.

Changes are local only; nothing was pushed or deployed. Authorized live Gemini checks now pass short English↔Arabic and English↔Mandarin; physical iOS/Android, OpenAI live checks and broad translation/dialect quality remain pending. The [live report](live-check.md) records 20 of 40 authorized task sessions, including the failed baselines. The earlier [test-import incident](live-check-incident.md) is historical and excluded from acceptance.

## Current automated gate

Production build, ESLint, strict TypeScript, **240 unit/regression tests (25 files)** and **48 Chromium E2E tests** pass. Four explicit evidence-refresh cases normally skip: the archived pre-motion baseline and three recordings; each was run deliberately and saved. Unit tests block external fetch/socket access; CLI subprocess fixtures also block environment/key reads and networking. E2E blocks unmocked external browser HTTP/WebSocket traffic and test-server/API requests, with empty provider keys and a fixture passcode. No native client was built.

| Area | Evidence and limit |
|---|---|
| Access/cost | Per-IP bucket precedes global 60/hour access bucket; sixty guesses from one IP leave another able to attempt. Authentication precedes body parsing. Signed gate, request limits, daily budget and mocked Redis regressions pass. Shared enforcement needs both Redis settings; this is not a hard spend cap. |
| Idle/empty turns | Independent ten-minute interaction guard in both modes despite continuous VAD; five empty Auto turns; three-minute idle pause; localized notices and user-only Resume. |
| Audio lifecycle | Hold and Auto gate capture before Gemini's two-second synthetic tail and playback. Exact-zero terminal packets cannot keep a turn active; interior pauses/quiet tails and replay timing remain covered. Actual PCM counters include partial tails. All completion/cancellation paths clear both providers; synchronous send errors cannot dereference a cleared turn. Existing release/idle/empty-turn/permission/expiry guards pass. |
| Motion/input | Actual microphone/playback RMS drives transform/opacity bars with reused buffers and one active RAF. First-frame mouse/touch feedback and same-event capture are tested; reduced motion has stationary stepped bars and no transitions. Native snapshots cover noninteractive headings only. Delayed start/End and language-pair races plus pagehide recovery have regressions. Five-turn sample-clock and queued-output measurements are in [motion evidence](qa/motion/README.md); no acoustic or physical-phone guarantee is inferred. |
| Browser OpenAI | Actual oscillator/loopback RTCPeerConnection verifies nonzero remote audio through the retained muted player; this test contacts no OpenAI endpoint. |
| Portable protocols/metrics | Authenticated PCM transport, chunking/silence/close, exact models, caption sides, ten-language controls and timings-only metrics/CSV. Native adapters remain untested. |
| Install assets | Arabic standalone/portrait/root manifest, token theme, SVG and PNG/maskable/Apple/favicon/OG exports. Dimensions/safe mask tested. Chromium reports zero manifest/installability errors in the [receipt](qa/overhaul/installability.json). |
| Phone shell | Install event/dismissal/standalone, handoff, offline recovery, Android haptics and simulated insets on both facing controls tested. Physical-phone behavior remains pending. |
| Offline/updates | Six allowlisted shell assets only; no API/audio/transcript/live-page caching. Workers wait for old clients and never reload a conversation. First-ever offline access is unsupported. |
| Launch/security | Localized metadata, public sitemap/robots, private-state noindex, bilingual terms/privacy, server-only guards and hashed anonymous safety identifier. Exact-endpoint CSP retains static inline bootstrap, excludes production eval. Fixture conversation has zero CSP/console/page errors. |
| Async recovery | Twenty-second credential deadline; access/start/resume/reconnect, install, copy-link, offline and worker retries have pending/error paths. Optional Wake Lock denial is nonfatal. |
| Harness/live | Actual mint/protocol code; exclusive persistent 40-session task cap (20 used), no automatic live retry, explicit diagnostics/capture only. Final command: four successful directions, production setup, real Arabic/Mandarin inputs, first non-silent audio 3539/3560/3682/3506 ms. Exact source/output codes: en/ar, ar/en, en/zh-Hans, zh/en. Quiet is a local fallback; no server completion event is claimed. |
| Native path | [33-line plan](native-plan.md) checked against official docs; no project/account/service created. |

## Visual review

The Alo identity run refreshed all 63 application screenshots in `docs/qa/overhaul` with UPDATE_QA=1 and inspected each one. Three old generated concepts remain historical references. Seven additional captures in `docs/qa/brand` cover focus, pending access, passcode failure, empty debug, muted/paused conversation and Auto. Individual review checklists are in `docs/brand/review-*.md`. Normal tests preserve these screenshots unless UPDATE_QA=1 or a file is missing.

Call and answer was chosen from three SVG directions after visual review. Its paired path wordmark preserves shaped Arabic, the original interface fonts remain, and every text/control color passes AA contrast on both blue/sand conversation surfaces. App/icon/favicon/share exports remain reproducible and text-free. Brand SVGs are localized for assistive technology; conversation has no logo. A review found and corrected singular-count wording in debug. No user-facing feature or required copy was removed.

Motion uses 90/220/640 ms tokens and two curves. Review cut text opacity fades to preserve contrast and replaced whole-screen native snapshots after immediate pointer tests exposed blocked controls. Greeting strokes appear immediately; movement follows. The 640 ms launch is one-shot and does not gate Start. Three silent fixture recordings cover press feedback, a full local speech turn and Home/consent/Conversation; their provenance, measurements and review are in `docs/qa/motion`.

Start stays above the phone fold; instructions/documents may scroll. No horizontal clipping was found. Desktop Arabic is joined/RTL, including the rotated fixture; this does not establish phone shaping. Simulated insets clear both talk controls. Reduced motion and selectable captions remain covered. Concepts informed direction only; shipped UI is HTML/SVG with local fonts and shared tokens.

## Remaining acceptance

- Review provider usage/billing, including the earlier accidental 07:17 local run. The incident is not a successful live test; the later authorized task is separately counted.
- Verify access settings/provider billing limits securely; use Redis for shared enforcement. Run the unflagged harness only when live traffic is intended.
- Evaluate broader speech/dialect/long-turn/overlap quality and acoustic latency. Short real samples now establish Arabic/Mandarin recognition and the literal zh/zh-Hans codes observed here; they do not certify every accent or language-code variant. OpenAI live testing still needs separate authorized evidence.
- Test real Safari/Chrome microphone grant/denial, Pause indicator release, Resume activation, loudness/routes, interruptions, echo, late output, mute/replay, backgrounding/Wake Lock, safe areas and rotated joined Arabic. Then test installed launch/update/offline behavior.
- Authorize a separate push/deployment before assessing this revision from an HTTPS link. Store distribution follows the native plan only if needed.

No fixture timing is measured provider latency or an acoustic result. No physical-device or translation-quality success is inferred.
