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


## Follow-up — Cost guard and access hardening (12 November 2026)
- Fixed: ten-minute screen-interaction deadline in both modes, independent of turn/idle/VAD timers; pause closes provider sessions and Resume is explicit.
- Fixed: five consecutive empty Auto turns pause; translated text/audio resets the streak, including muted or unresolved output. Empty noise turns retry up to four times; ambiguous output retains its existing manual fallback.
- Fixed: session authorization runs before body consumption/pair parsing; unauthenticated invalid JSON/pairs return 401 without reading the body.
- Fixed: global access cap 60/hour across IPs, before per-IP filtering, via existing memory/Redis store; global 429 advertises 3600 seconds, per-IP 600, with matching bilingual UI.
- Decisions: pointer down/up, keyboard and accessible clicks anywhere in conversation count as interaction; provider events never do. Resume resets the interaction deadline/streak. All inactivity pauses show each participant a native notice.
- Regression evidence: old code failed the new no-touch/no-output and access tests; review caught and tests reproduced unresolved-output miscount before correction.
- Verification: build, lint, typecheck, 92 unit and 19 Chromium E2E pass; all five repeat on the final commit before delivery. Browser idle notice inspected; live provider and real-phone checks remain pending.
- No dependencies or features removed; no provider calls, push or deployment. One local follow-up commit contains this section (git log -1 -- docs/run-report.md).


## ASTRA installed-app run — 12 November 2026
- M1 fixed `bb65bd7`: per-IP access bucket first; sixty requests from one IP leave another able to attempt. Old-code regression failed; corrected tests pass. Supersedes the previous global-first decision.
- M2 fixed `61a068b`: Arabic standalone portrait manifest, token-derived theme, Apple metadata, hand-drawn SVG and reproducible PNG/maskable/Apple/favicon/OG exports; no new dependency.
- M2 fixed `61a068b`: unrotated safe-area container, dynamic viewport, controlled overscroll, selectable captions, Android accepted/refused vibration, localized install/in-app-browser/offline states and remembered dismissal.
- M2 fixed `61a068b`: six explicit offline assets only; no API/audio/transcript caching; worker updates wait until all old clients close, never reload a conversation.
- M2 verified `61a068b`: 103 unit tests; Chromium CDP reports zero manifest/installability errors; 16 new screenshots inspected individually in both locales/sizes. First-visit offline, immediate Android prompt and real-phone installation cannot be guaranteed from desktop checks.
- Platform evidence: https://web.dev/articles/install-criteria ; https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios ; https://webkit.org/blog/7929/designing-websites-for-iphone-x/ ; https://web.dev/articles/service-worker-lifecycle .
- M3 fixed `8a61c43`: bilingual page metadata, private-state noindex, public robots/sitemap, SVG-derived OG and linked terms; server-only guards and anonymous SHA-256 safety identifiers.
- M3 fixed `8a61c43`: exact-endpoint CSP and security headers; static Next bootstrap needs unsafe-inline, but production excludes unsafe-eval. Fixture conversation asserts no CSP/console errors.
- M3 fixed `8a61c43`: Pause stops tracks/capture graph; Resume starts fresh permission in the tap before credentials. Late grants/callbacks cannot reactivate capture. Existing one-onset-timer-per-stream already solved scheduling, so unchanged.
- M3 async audit `8a61c43`: added twenty-second credential deadline, offline retry pending/error and service-worker retry feedback; existing access, consent/start, reconnect/resume, install/copy and audio errors retain loading/recovery paths. Optional Wake Lock denial stays nonfatal.
- M3 verified `8a61c43`: build, lint, typecheck, 122 unit tests and 36 Chromium tests pass; four terms screenshots and eight changed install/Home screenshots inspected individually.
- M4 built (this milestone): one live:check command, actual server minting/portable providers, Node socket adapter, paced samples, six directions/probes, twelve-attempt cap and schema-only alternative diagnostics; no new dependency or production protocol/model change.
- M4 fixtures: Windows speech script plus three PCM WAVs; only English voices exist, so Arabic/Mandarin source fixtures explicitly use English. Missing-provider keys, wire-only language codes, setup acknowledgement, caption/audio completeness, budgets, redaction, timeouts and cleanup are tested.
- M4 incident: an extensionless test import selected the CLI and entered live mode twice. Preserved evidence records four Gemini attempts; more interrupted attempts cannot be excluded. No credentials/audio/transcripts were logged. Processes stopped; see docs/live-check-incident.md. These calls were unintended and are excluded from acceptance.
- M4 correction: distinct runner name/direct-entry guard, unknown-flag rejection, global external-network block in unit tests and guarded subprocess checks prohibiting env/key reads and all networking. Explicit guarded fixture invocation passed six simulated sessions and wrote docs/live-check.md; live/phone acceptance remains pending.
- M4 verified: build, lint, typecheck, 146 unit/regression tests and 36 Chromium tests pass. Guarded fixture CLI passed; unit subprocess tests preserve the checked-in report. Node24 tested; Node22.12 APIs checked in official tagged docs, not executed here.
