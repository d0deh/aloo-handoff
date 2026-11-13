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
- M1 DONE bb65bd7: per-IP access check before global allowance; sixty guesses from one IP leave another able to attempt; old-code regression failed.
- M2 DONE 61a068b: Arabic standalone portrait/root manifest with token-derived theme/background.
- M2 DONE 61a068b: concept then hand-drawn text-free SVG mark, reproducible 192/512/maskable/Apple/favicon/OG exports.
- M2 DONE 61a068b: Apple metadata/viewport-fit and safe-area wrapper; simulated insets clear both facing controls.
- M2 DONE 61a068b: dynamic viewport, no conversation bounce/control selection/tap flash, selectable captions and guarded Android accepted/refused haptics.
- M2 DONE 61a068b: localized install control, Android native event, iOS Share/Add icons, remembered dismissal and standalone hiding.
- M2 DONE 61a068b: conservative embedded-browser handoff with copy-link recovery.
- M2 DONE 61a068b: offline/loading shell; six explicit cached assets; no API/audio/transcript caching; updates wait for old clients.
- M2 VERIFIED 61a068b: 103 unit/27 browser tests; zero Chromium manifest/installability errors; sixteen new screenshots individually inspected.
- M3 DONE 8a61c43: bilingual page metadata/OG, private-state noindex, public robots/sitemap and linked terms/privacy.
- M3 DONE 8a61c43: exact-endpoint CSP/security headers; fixture conversation has no CSP/console/page errors.
- M3 DONE 8a61c43: server-only guards; OpenAI receives SHA-256 of an anonymous random identifier unrelated to a person.
- M3 DONE 8a61c43: Pause stops tracks; Resume requests permission from its tap before minting; stale callbacks cannot reactivate capture.
- M3 ALREADY FIXED 8a61c43: per-stream onset timer already replaced per-frame scheduling, with regression coverage; unchanged.
- M3 DONE 8a61c43: async audit added credential timeout, offline retry pending/error and worker retry feedback; existing recovery paths retained.
- M3 VERIFIED 8a61c43: 122 unit/36 browser tests; four terms and eight changed install/Home captures individually inspected.
- M4 DONE b4ba903: live:check reuses minting/portable providers, Node sockets, both pairs plus Mandarin probes, bounded pacing/drain and twelve-attempt cap.
- M4 DONE b4ba903: OS script/three WAVs/manifest; only English voices installed, so Arabic/Mandarin source samples explicitly use English fallback.
- M4 DONE b4ba903: exact sanitized setup shapes, observed wire codes, caption/audio/timing outcomes, schema-only alternatives and independent missing-key skips.
- M4 VERIFIED b4ba903: guarded fixture command passed six simulated sessions; 146 unit/36 browser tests pass. Authorized live/phone acceptance remains pending; production protocols/models unchanged.
- M4 INCIDENT b4ba903: a colliding test import entered the CLI/live path twice. Four Gemini attempts are recorded; additional interrupted attempts cannot be excluded. No credentials/audio/transcripts logged. Processes stopped; docs/live-check-incident.md preserves evidence, excluded from acceptance.
- M4 CORRECTED b4ba903: distinct runner/direct-entry guard, unknown-flag rejection, unit external-network block and subprocess tests prohibiting env/key reads plus networking. Final fixture report: docs/live-check.md.
- M5 DONE 17540e1: native-plan under60 lines covers TWA, wrapper/RN, owner accounts/fees/build options/review risk; README/AGENTS/acceptance current; no native build.
- Verification: build, lint, typecheck, 146 unit tests and 36 E2E pass at completion; all five repeat on the final delivery commit. Normal screenshot writes preserve reviewed evidence.
- Decisions: no new dependency; existing Next sharp/ws and TypeScript reused. Static Next bootstrap needs unsafe-inline; production excludes unsafe-eval. No model substitution or automatic reconnect.
- Removed: no user-facing feature/copy removed in this run. Pause no longer retains mic tracks; redundant initial audio-unlock await removed.
- Limits: desktop installability is not phone acceptance; Android prompt timing is browser-controlled; OS status bars/permissions/mic indicators remain; first-visit offline is impossible; worker updates wait for all old clients; embedded-browser detection is heuristic.
- Platform sources: [Chrome install](https://web.dev/articles/install-criteria), [iPhone install](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios), [safe areas](https://webkit.org/blog/7929/designing-websites-for-iphone-x/), [worker lifecycle](https://web.dev/articles/service-worker-lifecycle). Store sources: docs/native-plan.md.
- Environment: Node24 executed; Node22.12 APIs checked in official tagged docs, not executed. No push, deploy, Vercel change, account or paid service added. User brief/review/next-prompt and ignored environment file preserved.

Needs the owner:
1. Check Gemini usage/billing around 07:17 local time on 12 November for accidental traffic; set provider spending controls.
2. Securely verify TESTER_PASSCODE, provider keys, DAILY_SESSION_BUDGET and both Redis settings; never put keys in chat/repository.
3. Install Arabic/Mandarin OS voices, regenerate samples, then explicitly authorize/run npm run live:check; inspect setup, captions/audio and returned Mandarin codes. Fixtures/incident are not live acceptance.
4. Authorize a separate push/deployment to HTTPS; test real Safari/Chrome permission, Pause/Resume, rotated RTL, echo/loudness, interruptions and Wake Lock.
5. iPhone: open the new HTTPS link in Safari, Share (possibly inside the page menu), Add to Home Screen, keep Open as Web App enabled if shown, then Add; launch its icon.
6. Android: open the new link in Chrome; use Install app when offered, or Chrome menu → Add to home screen → Install; launch its icon.

## Authorized Gemini live check — 12 November 2026
- Owner explicitly authorized npm run live:check for Gemini. One invocation completed around 07:36 local time (UTC+03:00); OpenAI deliberately disabled. Four of twelve allowed attempts used; exit 1.
- Production token constraints and socket setup accepted in all four sessions. No schema rejection, alternative shape or provider-code change.
- English→Arabic and English→Mandarin produced no captions/audio before drain timeout. Nominal Arabic/Mandarin→English inputs are actually English fallback speech and remain inconclusive.
- One fallback direction yielded source text/audio at 3007 ms with literal en/en codes, without translated text. This is not Arabic/Mandarin translation-latency acceptance; no Mandarin code observed.
- Full sanitized request shapes/results saved in docs/live-check.md. Key was never printed, remains ignored/untracked, and was checked absent from the report. No push/deploy.
- Local verification passed: production build, lint, typecheck, 146 unit tests and 36 Chromium E2E tests. These passing checks do not change the live-check exit 1 result.

## LIVE_FIX — 12 November 2026
- Cause: short input lacked the post-speech frames needed to flush Gemini's continuous translator, while continuing digital-zero output prevented packet-based completion.
- Step 1 `8d3a0e1`: three unchanged baselines received setupComplete only; added metadata diagnostics and a persistent 40-session exclusive budget.
- Step 2 `8db0f9b`: longer speech produced Arabic twice consecutively; measured continuous zero-filled PCM and stopped the prescribed isolation sequence.
- Step 3 `125e6c4`: generated real Arabic/Mandarin WAV excerpts from translation and verified both back into English; added browser/server/API network isolation.
- Step 4 `5a6a8da`: two-second paced synthetic input tail after capture gating; bounded interior-silence preservation, terminal-zero suppression and per-turn cleanup in Hold/Auto.
- Preserved release/flush, mute/replay, quiet word tails, idle/empty-turn guards and user-only resume; metrics include actual padding, including partial cancellation.
- Regressions cover measured packet sequences, interior pause timing, synchronous transport failures, cleanup and fail-closed budget contention; Windows file-only retries are bounded at 150 ms.
- Step 5: npm run live:check ran once on final provider/core code, exit 0; four directions passed with source/translated captions and non-silent audio.
- Final first wire / non-silent audio: en→ar 3411/3539 ms; ar→en 3560/3560; en→zh 3682/3682; zh→en 3506/3506.
- Literal returned source/output codes: en/ar, ar/en, en/zh-Hans, zh/en. Complete short Arabic/Mandarin fixtures replaced the earlier partial excerpts; provenance is in their manifest.
- Sessions consumed: **20/40**, failures included, no automatic live retry. Earlier runs/incidents are excluded from this task count. No quota/billing error was returned; usage metadata is preserved without content.
- Verification: build, lint, typecheck, **208 unit tests (21 files)** and **37 Chromium E2E tests** pass; final repeat precedes the step 5 commit. E2E enables Node's type-stripping flag for its network guard, retaining the documented Node 22.12 API floor (Node 24 executed).
- Unverified: real iOS/Android and rotated Arabic, acoustic latency/echo, broad speech/dialect/overlap quality, OpenAI live acceptance and account billing controls. Six-second quiet is local completion, not a server completion signal.
- No dependencies, UI copy or user-facing features removed. Keys were never printed/committed; only explicitly permitted short speech fixtures/captions were saved. No push/deploy or account creation.
- Full evidence: docs/live-check.md; updated research/acceptance/README. NEXT_PROMPT.md remains unread until this brief's final commit.

## Alo identity run — 12 November 2026
- Prerequisite: LIVE_FIX completed in ce6f8fc; NEXT_PROMPT then read in full. No further provider calls, push, deploy, account or paid service.
- M1 DONE 32d6e98: both skill packs reviewed and skipped under the owner's pre-install rule; AGENTS sets intended use and precedence without pretending they are installed.
- Impeccable 4.8.2, official pbakaus/impeccable at b4bff1626c344067788c2679f048a20057c7cc5a: external catalog/context requests and telemetry instructions.
- Superpowers 7.0.2, official obra/superpowers at 22f0b463e7a5e579904dd6211a520321035526f7: global Codex configuration and visual-companion telemetry instructions.
- Installed location/removal: none/nothing to uninstall. Inert review clones are in the chat workspace's work/alo-skill-review/{impeccable,superpowers}; delete those review folders to remove them. Exact sources/steps/evidence: docs/skill-review.md.
- M1 verification: build, lint, typecheck, 208 unit tests and 37 Chromium E2E passed; no application behavior changed.
- M2 DONE 88091b5: Alo / ألو shared constants, metadata/offline/accessibility, package/cookie/counters/worklets/caches/downloads, current docs and fixtures renamed.
- All six local keys migrate once; explicit Gemini, English locale, consent, dismissal and measurements survive. New values win; failed copies retain old data; Clear cannot resurrect it. Old cookie/signature rejection requires one sign-in.
- M2 verification: build, lint, typecheck, 227 unit tests and 39 E2E pass. Twelve migration cases failed before implementation; browser coverage verifies direct Home/debug and CSV paths. Fixed initial preference overwrite and a test-loader alias failure.
- Old-name scan: zero in src/public and production .next/server + .next/static. Two required-server-files manifests retain the unchanged absolute folder path; old ignored .next/dev remains because automatic approval review blocked deletion (“blocked by policy”). Literal all-build-file zero cannot coexist with the required unchanged folder.
- Intentional leftovers: folder/Git/remote/Vercel identifiers; untouched owner briefs; historical QA JSON/design/device records and concept images; legacy-input tests; rename notes and this report. Every path/category is listed in docs/rename-notes.md. Vercel's existing production domain supplies canonical metadata; no new hostname was invented.
- M3 DONE 4f2f6e1: generated reference then three SVG directions before implementation, with paired outlined wordmarks, actual 48px icons, palettes and honest weaknesses; comparison/screenshot and alternatives retained in docs/brand.
- Chosen Call and answer: the two greeting strokes stay clear at 48px and pair well with shaped Arabic/Latin lettering; the bare symbol can suggest a smile. Original IBM Plex interface fonts/OFL retained; no dependency added.
- Shared path geometry now drives Home/passcode/install/loading/recovery branding and icon/favicon/Apple/share exports; raster assets contain no text. Conversation stays logo-free. DESIGN.md defines the rules in under 80 lines.
- Palette contrast passes AA on all three surfaces; strengthened control borders/selected states and pending labels. All 63 overhaul screenshots were refreshed with UPDATE_QA=1 and individually inspected, plus seven missing-state captures; review found/fixed the singular-count label. Reviewed React composition, hydration and accessible names.
- M3 verification: build, lint, typecheck, 232 unit tests and 40 E2E pass. Corrected an SVG typing issue and a test selector matching Next's route announcer. No required copy or user-facing feature removed; old icon/visual identity replaced. Physical-phone evidence remains pending.
- M4 DONE in this section's commit (HEAD at delivery), `feat: add responsive greeting motion and live audio levels`: shared 90/220/640 ms tokens, two curves, immediate paired press strokes, actual microphone/playback bars, state/caption/picker/swap transitions and a nonblocking one-shot launch.
- Reduced motion removes animation/transitions and uses stationary stepped bars. One active RAF reads reused analyser buffers; voice changes only transform/opacity. Unknown Auto direction shares the single microphone level rather than inventing a speaker.
- Native pointer tests exposed blocked controls under whole-screen snapshots; native capture now covers noninteractive headings only. First-RAF mouse/touch feedback and capture in the original event pass. Delayed start/End, changed-pair and pagehide races have regression coverage.
- Five-turn final meter-on measurement: max capture/worklet enable 0.4 ms versus 0.5 ms before motion, RAF p95/max 0.1/0.2 ms, no observed capture-clock deficit or queued-output gaps/late starts. Measurements are desktop software observations, not acoustic/phone guarantees.
- Three final silent screen recordings were reviewed across their full timeline as decoded frames: press, real local speech-fixture turn and Home/consent/Conversation. Cut text fades to preserve contrast and full-screen snapshots to preserve input. No required copy/features removed; no decorative idle loop or new dependency.
- Refreshed/reviewed all 63 overhaul screenshots again plus seven state captures. Geometry assertions now tolerate 0.01 px compositor rounding after observing a 72 px control reported as 71.999998 px; actual size requirements remain 48/72 px.
- M4/final verification: build, lint, typecheck, **240 unit tests (25 files)** and **48 E2E pass**; four explicit baseline/recording refresh cases are normally skipped and were run separately. All five checks repeat on the final milestone commit. DESIGN is 44 lines; README/AGENTS/acceptance and motion evidence are current.
- Final privacy/name checks: no actual key in tracked files or browser output; ignored .env.local stays untracked. Zero former-name matches in src/public/production server+static. Live budget stays 20/40; no provider traffic during NEXT, push, deploy or account creation.

Needs the owner:
1. Review provider usage/billing, including the separately documented earlier import incident, and confirm tester passcode/billing limits/Redis for shared testing.
2. Verify physical iOS Safari/Android Chrome: microphone release/resume, echo/loudness/interruptions, installed/offline behavior and joined rotated Arabic. This remains explicitly pending.
3. Assess wider dialect/long-turn/overlap translation quality and acoustic latency; OpenAI live acceptance still needs separate authorized evidence.
4. Authorize a separate push/deployment when ready to expose this local revision to testers. Folder, branch, remote and hosting names intentionally remain unchanged.

## Cloudflare tester release — 12–13 November 2026

- Public HTTPS: https://alo-test.d0deh7.workers.dev . Final deployed version: `3b081b87-8718-4641-b6f8-78edc9154336`.
- Created only the Free `alo-test` Worker, its static assets and one SQLite `AloRateLimiter` Durable Object (`ALO_LIMITS`, named instance `alo-limits`). Runtime Gemini/passcode secrets were encrypted through stdin; daily credential budget is 100. No R2/KV, domain/DNS, billing or unrelated project changes.
- Removal, only when authorized: inspect `wrangler delete --name alo-test --dry-run`; retire the DO through its documented deleted export, deploy that change, then delete only this Worker. Exact procedure and official references: `docs/cloudflare-research.md`.
- Milestones DONE: M1 `cfb56fa` (local browser/default); M2 `e2d1080` (Cloudflare runtime); M3 `c45475d` (public proof); M4 commit identified by release tag `alo-test-2026-11-13` (design and final proof). Existing private GitHub remote: `d0deh/tarjimak`, branch `codex/tarjimak`.
- Ledger explicitly extended from 40 to 50 without resetting its 20 historical entries. Final use: 46/50 total, 26/30 new credential units = 13 two-way connections, including Resume. Four units remain; no automatic live retries or counter bypasses.
- M1: new users default to Gemini, Arabic/English and Hold; saved choices remain. Home checks server availability booleans and blocks Start with an explanation if the chosen provider is unconfigured.
- Live production browser checks use the real access UI, short-lived tokens, native sockets/worklets and post-gain playback, fed from committed speech fixtures. Both caption types and non-silent translated audio arrived; fixtures are not broad language-quality acceptance.
- Observed source / translated caption / playback timing in ms from input onset:

| Stage | English→Arabic Hold | Arabic→English Hold | English→Arabic Auto |
|---|---|---|---|
| Local M1 | 2340 / 2674 / 2090 | 1310 / 1661 / 2309 | 2744 / 2927 / 3160 |
| Public M3 | 1889 / 2173 / 2122 | 2152 / 2403 / 2335 | 2794 / 3013 / 3361 |
| Final public M4 | 1362 / 1662 / 2077 | 1537 / 1771 / 2320 | 2664 / 2881 / 3096 |

- M1 gate: build, lint, typecheck, 274 unit tests and 53 E2E passed. A pre-mint harness module-path failure was fixed; repo-root ledger resolution now fails closed. The wrapped provider-change link hit target was corrected and clicked in both locales.
- M2: pinned OpenNext 1.20.17 retains Next 16.4.6 and ordinary Node/Vercel builds. Actual workerd tests prove atomic parallel counters, expiry, two-unit accounting and restart persistence. Missing storage/context denies minting. Cloudflare trusts only CF-Connecting-IP; other host rules remain.
- M2 gate: build, lint, typecheck, 291 unit tests and 53 E2E passed. Meter validation waits for the actual quiet analyser frame; no timing threshold was relaxed. Isolated and full checks passed after a contended measurement failed.
- Prevented raw OpenNext dotenv embedding before deployment: guarded build/preview/deploy hide dotenv files, clear secret build values and assert empty bundled maps. Secret uploader preflights the exact existing Worker and sends only JSON stdin; disk/private logging stays off.
- M3 fixes: capture read-only Wrangler preflight at log level while secret upload output stays suppressed; set Static Assets HTML handling to none so `/offline.html` returns 200; allowlist public SITE_URL for sitemap/robots/social metadata without reading secrets.
- Final headers/CSP/21 resources, access flow, invalid-body 401 and access 429 passed. A separate process also receives 429; M3 retained its denial across redeployment. The header identifies SQLite configuration; workerd concurrency/restart tests separately prove atomic persistence, not an inferred serving-isolate identity.
- Each public phone walkthrough passed open/install instructions/passcode/consent/capture/translation/Pause/Resume/End. Across each Hold walkthrough, all four native sockets closed and both microphone tracks ended. All 22 final PNGs were individually reviewed; no filled passcode screenshots, trace or conversation recordings were saved.
- M3 gate: build, lint, typecheck, 304 unit tests and 53 E2E passed. A 10.67 ms capture-loss report matched flush-ACK transit despite all samples arriving. Test-only render-frame accounting now excludes ACK delay and detects real missing packets/quanta; regression retains the 10 ms threshold, production audio unchanged.
- Final Chromium manifest/installability had zero errors; service worker cached exactly six allowlisted assets and served the offline shell with zero network sends. Initial final worker-control probe timed out; two fresh runs passed without an app change. Cause remains unresolved; failed and passing receipts are preserved. The checker deliberately blocks API/WebSockets, so its Home access error is expected.
- M4: official project-local Impeccable 4.8.2, telemetry off, no Live mode; blunt critique under 40 lines and all ten before/after mappings. Generated concept is reference only. Seventeen final fixture states received individual and independent visual review; detector returned no findings.
- Custom paired lettering and two opposing speech contours replace the typed-looking wordmark/smile; participant Home, named Pause/Resume, grouped consent, bounded native install dialog, primary recovery and expandable debug detail were implemented. Access 429 blocks repeat submission until its validated 600/3600-second window; no automatic retry.
- Removed redundant header mic/static waveform graphics, inactive recovery tools and disabled empty-debug utilities; per-turn metrics moved into disclosures. Required disclosures, participant-language microphone labels, largest translation, rotated halves, 48/72 px targets, AA token palette and motion/audio behavior remain.
- New behavior has focused regressions. Native dialog focus testing recognizes browser chrome as a valid Tab stop while verifying the background remains inert; no custom focus trap was added. Final gate: production build, lint, typecheck, 304 unit tests across 34 files and 75 E2E passed; four explicit evidence-refresh cases skipped, as in earlier gates.
- Final guarded Worker bundle: 5065.83 KiB uncompressed / 1078.05 KiB gzip, 80 assets, 28 ms reported startup. Startup is not request CPU; individual request CPU was not independently measured. Actual public requests succeeded on Free. Windows/preview warnings did not prevent the real Worker/DO from running.
- Sanitized live receipts: `docs/live-browser`; public checks/screens: `docs/qa/deployed/{before,after}-design`; design evidence: `docs/qa/design-pass`; Arabic-first guide: `docs/tester-guide.md`. Secrets are absent from the indexed release and deployed build artifacts; owner brief files remain untracked.
- Still unverified: physical iOS Safari/Android Chrome, native microphone/install sheets, joined rotated Arabic on real screens, acoustic echo/latency/loudness/interruptions, broader dialect/long-turn/overlap quality, and OpenAI live behavior. Chromium used touch/size/user-agent emulation, automatic microphone permission and manual install instructions; partial captions prove arrival, not complete-utterance quality.
- Needs the owner: try the public link on actual phones, assess translation quality with the uncle, and review provider usage/billing controls (including the separately documented earlier harness incident). No additional deployment authorization is needed for this completed release.

## Alo polish — 13 November 2026

- Public tester URL https://alo-test.d0deh7.workers.dev. Intermediate Worker version `a6b06326-131d-4161-9b0c-bb28fb7030ec`. Final version `eeb039d7-6fe9-4f0f-89da-fbb970c2f828` (1079.58 KiB gzip, 13 ms Wrangler startup). Existing Free Worker and SQLite limiter retained.
- Four milestones passed their five checks. M1 `24a3fc4` guided Arabic register. M2 `d374e49` reduced the Gemini tail. M3 `a52a546` fixed the live review issues. M4 is the commit containing this report. The final production build, lint, strict TypeScript, 345 unit tests across 38 files and 105 Chromium E2E tests passed. Four evidence-refresh cases skipped as designed.
- Gemini receives the same translation-only MSA instruction in the `ar` token constraint and socket setup. Four of five fixed English probes returned standard wording, versus zero at baseline and two without Egyptian markers under the Gulf instruction. The MSA price question remained Egyptian. All 15 returned `en / ar` and audio. Median first wire audio after speech was 2395 ms baseline and 2394 ms MSA. [Register results](polish-dialect.md)
- The two generated Saudi/Egyptian phrasing probes produced audio without confirming the intended meaning. Saudi returned `vi / en`. The existing Arabic sample again returned `ar / en`, captions and audio. Native Saudi and Egyptian recognition remain open. Dialect choices would need real-speaker evidence before a picker is justified.
- 2000, 1500 and 1600 ms each passed all six alternating short/long turns. 1000, 700, 400, stream end alone and manual activity end passed the five-second probe and failed the short probe. The chosen 1600 ms saves 400 ms per destination and adds 100 ms above the shortest all-pass tail. Hold and Auto share it. [Tail results](polish-tail.md)
- First cold-short non-silent wire audio from voiced end was 2598 ms at 2000 and 2782 ms at 1600. The repeated 1600 ms short turns were 1671 and 1168 ms. Reply speed varied. Earlier public Hold with the 2000 ms tail measured 993 ms from last non-silent input to gated playback. Final public Hold returned captions and audio in both directions, at 1007 ms for [English→Arabic](live-browser/en-ar-hold-1794554838535.json) and 1018 ms for [Arabic→English](live-browser/ar-en-hold-1794554882504.json). The shorter tail did not produce a consistent speedup. Intermediate English→Arabic Auto passed at 2789 ms by the same browser measure. [Browser receipts](live-browser)
- Fixed Hold capture exceptions, pointer release/cancel/exit, access and consent modal focus, explicit passcode label, state-matched talk names and active-provider notices. The signed-out endpoint already returned 200. Bilingual tests and deployed walkthrough confirm that and a clean first-load console.
- Finish pass used independent Impeccable review, no Live overlay, before/after captures and a zero-finding source scan. Ten fresh final scenarios passed, with signed-out GET 200 and a clean initial console. Both panels show localized waiting strokes. Empty Hold can retry in place. Long output can finish before the next turn. Signal recovery retains the paused conversation and waits for Resume. Pending access and install dialogs recover across offline events. Start retains its label and regains focus after End. The English first-paint capture can still briefly show Arabic before the saved preference hydrates. Terms' privacy link is 48 px tall, and consent provider names are bidi-isolated. [Before notes](qa/finish-pass/notes.md) · [After review](qa/finish-pass/after-review.md)
- Removed the empty-Hold dead action, premature long-turn Continue and duplicate visible waiting text. Same-language selection swaps the pair. Microphone denial, provider error, daily limit, idle and compact captions remain actionable or readable.
- Public final checks passed for headers/CSP/resources, unauthenticated invalid-body 401, SQLite-backed access 429 in two processes, and Chromium installability and offline navigation from the six-asset cache with zero network sends. The guarded bundle and indexed changes were checked against configured secrets with counts only. No passcode, key, audio or ordinary transcripts enter Git. [Public receipts](qa/deployed/after-polish)
- Ledger extended from 50 to 90 with all 46 previous entries preserved. This run used 40 units, reaching 86 of 90, one lease at a time. The ledger includes failed credential attempts and two units per browser connection.
- Physical-phone work remains for rotated Arabic and safe areas, native install and permission sheets, actual reconnection, acoustic playback and native dialect recognition. Playback timing is measured in Chromium with fixed speech input and a gated meter.

## Alo redesign setup — 13 November 2026

- Trimmed AGENTS.md and preserved the Next.js block. [Codex skill format](https://learn.chatgpt.com/docs/build-skills)
- Moved screenshot refresh, participant direction, mixed scripts, safe areas and language-switch checks to [alo-rtl-audit](../.agents/skills/alo-rtl-audit/SKILL.md).
- Moved budget, lease, fixture network policy, diagnostic inputs, saved-data exceptions, deployed checks and prior live incident to [alo-live-check](../.agents/skills/alo-live-check/SKILL.md) and [engineering notes](engineering.md).
- Moved design and motion review, Impeccable setup and visual restrictions to [alo-design-review](../.agents/skills/alo-design-review/SKILL.md), [engineering notes](engineering.md) and [Impeccable setup](impeccable-setup.md). The old identity and wait strokes remain documented there and in Git.
- Moved platform guards, deployment commands, rate store, settings migration and defaults, exact providers, audio lifecycle details, offline asset and metadata rules to [engineering notes](engineering.md).

## Alo redesign — 13 November 2026

- [Redesign preview](https://alo-next.d0deh7.workers.dev) serves `ccb90f8c-ecea-407b-8b0a-ad9d64010b9c`. The [original tester build](https://alo-test.d0deh7.workers.dev) still serves `eeb039d7-6fe9-4f0f-89da-fbb970c2f828` at 100%. Both returned HTTP 200 and have separate SQLite namespace IDs. [Worker deployment verification](qa/deployed/redesign/worker-deployments.json)
- The brief pinned two voices and two lights. Built-in ImageGen produced six conversation views, six icon ideas and four transfer frames. Chose overlapping lenses, field contrast from the dark speaking view and the storyboard's contraction and handoff. No owner picks were present. [Concepts](brand/concepts/redesign/README.md) · [References](brand/concepts/redesign/reference-notes.md)
- New default dark palette with system-following preference and Dark/Light choices. Theme resolves before paint. The light warm token changed D9541A→BC3E0F and cool 0B84C6→056BA5 for white pill text and colored labels on light surfaces. Danger D92D2D→CF2727 reaches 4.55:1 against raised ECEEF1. Start's sampled blend stays above 4.5:1. Hairlines separate surfaces and focus uses a solid outline.
- Readex Pro missed several real Urdu letters, including U+0679, U+06A9, U+06C1 and U+06D2. The coordinated Noto Sans/Noto Sans Arabic variable pair covered the tested UI strings. Chromium specimen, font cmap and HarfBuzz checked Arabic/English/Urdu through 13–48 px and 400/500/600. The wordmark uses shaped Readex Pro paths and a corrected A counter. Rebuilt symbol-only install, share and offline assets. [Type and brand evidence](brand/concepts/redesign/README.md)
- Home has native language/theme sheets, stable language-specific tile direction, and a swap animation. Mixed labels stay together. Fixed the landscape swap collision with a dedicated seam gap and the 320 px Mandarin collision with top-tile padding. Early locale bootstrap prevents the usual saved-English Arabic first paint. A bounded fallback preserves the server text if hydration stalls.
- Conversation adds real-level voice fields and pill bars, a phase-driven transfer and a compact four-control dock. The transfer survives provider wait and scheduled silence until a post-gain sample, or scheduled output if muted. Recovered one complete Arabic line in landscape by shortening the dock and sizing captions by height. Hold, capture timing, End focus, mute, offline Resume and rate guards remain covered.
- Native access/consent/install sheets and dense tabular Debug rows share the tokens. Fixed access errors staying in the previous locale and install bounds shifting past the viewport. Retired native language selects, the IBM Plex palette/identity, the standalone meter and visible duplicated status/waiting marks. Kept named controls and recovery actions.
- All five checks passed. Production build, ESLint, strict TypeScript, 364 unit tests across 39 files and 111 browser tests, with four evidence-refresh cases skipped. The fixture matrix passed 64/64 and retained 4,288 images of 34 states. Source and image hashes matched. Reviewed all Home captures, all distinct Conversation and shell captures, and original images at layout boundaries. [Matrix](qa/redesign/matrix/index.html) · [Visual review](qa/redesign/review.md)
- On the preview, both languages and themes returned 200 without console or page errors. Public headers, canonical URLs, installability and six-asset offline navigation passed. The unauthenticated malformed session request returned 401. Access returned 429 with a 600-second Retry-After and the SQLite rate-store header, including from a separate process. The guarded bundle and staged changes were scanned with no configured secret matches. Only the two authorized runtime secrets went through Wrangler stdin. [Deployed receipts](qa/deployed/redesign)
- Live Gemini Hold returned both captions and non-silent gated playback on the preview. Playback began 978 ms after last voiced input for [English→Arabic](live-browser/redesign-en-ar-hold-1794559067037.json) and 960 ms for [Arabic→English](live-browser/redesign-ar-en-hold-1794559015153.json). Both sockets closed and the microphone track ended in each case. The ledger cap rose from 90 to 100 with all 86 earlier entries preserved. Redesign used four units, reaching 90 of 100. Three setup attempts stopped before minting. One hit a module-loader error, one exited before its cause could be recovered, and one exposed a guard missing the mode field. Fixed the import boundary, request guard and private artifact isolation. Neither real case was retried.
- Remaining critique: familiar Home tiles and idle dock, limited 16 px icon detail, scroll for long captions and short landscape sheets, and field morph rather than a native shared-element handoff. Real phones, native install, acoustic timing and broad dialect quality remain pending. [Critique](brand/redesign-critique.md)
- Promotion rebuilds the approved revision for alo-test with the guarded default configuration. Removal targets only alo-next and its preview resources. Neither operation was performed. [Preview and removal runbook](redesign-preview.md)


## 2026-11-13 — FIX preview review

- Final [preview](https://alo-next.d0deh7.workers.dev): Worker `5b68c958-f295-47b6-a04d-6591050d2537`. Part 1 commit `b9f7fa7`; Part 2 contains the hostile review and repairs. Only alo-next deployed. Original alo-test version `302545aa-61d8-4fc4-b132-67c8cf18165f` is unchanged; no tester-secret mutation. [Deployment receipt](qa/deployed/fix/worker-deployments.json)
- Part 1.1: per-IP mints 6→30 units/600 seconds; both panels count down the real atomic-store expiry from Retry-After. Daily budget remains 100. Hold idle 3→10 minutes, Auto stays 3, independent no-touch guard stays 10. Idle Hold sends no PCM; token-based pricing documents no connection-minute charge, so extending it avoids renewals without sending room noise. Unexpected provider output may still be billed.
- Part 1.2: removed the serial 350 ms completion delay, preserved 800 ms quarantine, invalidated stale completion on fresh input/output, and shortened no-signal quiet fallback 6→3 seconds. Final Auto playback-end→ready 3267 ms versus 6039 ms after Part 1; input-end→ready 7257 versus 10279 ms. Final six turns ranged 3222–5476 ms. No completion flags were seen in final cases; the slowest gap is unexplained.
- Cold Hold comparison is worse for post-playback wait: English→Arabic 1174→3887 ms, Arabic→English 1231→3384 ms. Arabic total input-end→ready nevertheless improved 10350→7375 ms. These are individual observations, not evidence of a general speedup. [All live measurements](fix-live.md)
- Part 1.3: nonlooping samples passed leading-word checks in baseline Hold, final six alternating turns, final Auto and final cold English Hold. Final cold Arabic translated with audio but its first-word whitelist check was false. Punctuation, rewording and clipping cannot be distinguished from retained evidence; first-word reliability remains unresolved. No acoustic or universal no-clipping claim.
- Part 1.4: muddy Light Start now shares the bright Dark blend with near-black text; 101 gradient stops pass AA. Part 1.5: privacy-only empty panels now invite a first press and retain the notice below in smaller text. Part 2 hides that invitation when speech cannot be accepted.
- Part 2 found 14 UI/code flaws: 2 broken, 4 confusing, 2 ugly, 6 untidy. Eight resolved; one delay improved but remains; five cosmetic/density issues remain. [Numbered findings and screenshot paths](qa/self-review.md)
- Fixed clipped Auto landscape captions, misleading busy/error invitations, frozen System theme, concealed landscape Back/actions, double-Start text selection and stalled/misattributed multi-turn output. Reject pre-voice output and leading exact-zero PCM; bound fallback by the recorded input-end timestamp. The final six-turn live check passed source/translated captions, non-silent gated playback, first-word checks and readiness on all six turns, followed by clean End teardown.
- Removed hidden caption-decoration spans/rule, unused --s12 and duplicate rate-limit copy with obsolete fixed waits. No visible feature or transcript-selection ability removed. Review covered the last three implementation runs; retained historical identifiers and used assets are intentional.
- Remaining: long captions show partial edge lines; paused Auto needs caption scrolling at 320px; landscape Home is cramped; Debug repeats one-turn metrics and wraps its disclosure marker. Text size, touch targets and useful multi-turn detail were preserved; these need later layout choices. Provider waiting and first-word uncertainty are separately retained above.
- Fresh deployed before matrix: 908 images, including interrupted Auto failures. After: 24/24 matrix tests, 924 images, 39 states, 12 viewport/locale/theme combinations, 504 unique images. All contact-sheet images inspected, with original boundary views checked. Six requested adversarial journeys passed on the final Worker; all 29 action images inspected. [After evidence](qa/self-review-after/matrix/index.html)
- Part 1 gate passed build, lint, typecheck, 383 unit and 114 browser tests. Part 2 final gate passed build, lint, typecheck, 388 unit and 123 browser tests; four opt-in evidence refreshes skipped. Fixed a stale OpenAI-error privacy expectation while preserving localized recovery assertions. Independent final code review found no material regression.
- Final public checks: 21 resources/headers passed; unauthenticated invalid session JSON returned 401; Chromium manifest/installability had zero errors; service-worker offline navigation sent zero network requests. Deployed source hashes matched; staged and guarded-bundle secret scans passed. [Receipts](qa/deployed/fix)
- Live budget: 20 credential units across 10 browser conversations, including failed baseline Auto and two failed six-turn attempts; ledger 90→110 of 120 with prior history preserved. This run used a conservative 20-unit ceiling. No automatic retries or extra provider suite. Final build returned real captions/audio in both directions, plus Auto and six alternating turns.
- Physical iOS/Android joining, native install, acoustic echo/onset and broad translation quality remain pending. Browser fixture and Chromium live results do not establish them. The cold Arabic first-word observation prevents claiming every acceptance item is closed.

## 2026-11-13 — LAYOUT conversation review

- Scope: `redesign`, only [alo-next](https://alo-next.d0deh7.workers.dev); original alo-test version `302545aa-61d8-4fc4-b132-67c8cf18165f` and tester secret remain unchanged. One commit per part; all five checks run before each commit.
- Part 1: upright default, remembered table view, five icon controls, two native-language 72px talk surfaces and one detected-language Auto surface. Earlier exchanges stay in conversation memory through explicit recovery and clear on End. Playback opens the largest-fitting listener view, dismissed by tap, Escape or the next press; oversized text remains keyboard-scrollable and selectable. Whole-line clipping uses actual line boxes.
- Wide Home uses two full-width tiles. The same talk elements move between views without recreating capture. A held finger keeps its original bounds during that move; keyboard blur still releases. Reduced motion is instant. Facing recovery now occupies a fixed sheet above the central controls; each half retains its own captions and direction. Removed the duplicate paused Resume action and visible central text labels; accessible names remain.
- Retained the established Noto Sans/Arabic pair because Readex Pro lacks tested Urdu glyphs; the Readex-derived wordmark and all colour/motion tokens remain. Generated concept is a layout reference only. [Direction](brand/concepts/layout/README.md)
- Independent review reproduced blank long captions in the rotated half: screen-coordinate clipping inverted its local edges. Local offset/scroll coordinates now preserve complete lines through rotation and view motion; Arabic/English regressions cover top, middle and end at portrait/landscape sizes. Fixed listener fitting ownership, Auto direction/live status, keyboard scrolling and held-pointer bounds during the same Part1 review.
- Part 1 gate: production build, lint, strict TypeScript, 397 unit tests across 42 files and 157 browser tests passed; four opt-in recordings skipped. The source detector returned no findings, separately from visual inspection. Seventy fixture images preserve 58 current states/frames and 12 before-fix far-half captures; all were inspected. [Evidence and hashes](qa/layout-part1/README.md)
- Part 1 deployed Worker `5a9777fd-d357-4f88-ac86-f3018979087f` (1092.13 KiB gzip, 31 ms reported startup). Deployed fixture journeys verified upright default, one-tap remembered face-to-face and Reconnect history through End; no provider traffic. All 85 source hashes match the checked build; staged/bundled secret scans passed. The original Worker remains unchanged at 100%. [Deployment receipt](qa/layout-part1/deployment.json)
- Caption switching now uses inert real-text bridges, with no runtime image or duplicate IDs. Speaker/talk/toolbar nodes persist; caption render trees remount. Twelve inspected intermediate frames cover both switch directions, Arabic/English listener text and the far half; controls retain their starting geometry. Capture stays synchronous and a press uses its pre-cleanup bounds. Cleanup/reduced-motion regressions pass; transient label compression during the width morph remains cosmetic.
- Before changes, six live Hold turns produced both directions but rejected every interruption; playback-end→ready was 3132–3677ms. Auto first English turn was 3297ms; its second Arabic turn produced no displayed output, without retry. Four credential units used, ledger110→114, cap170; all historical entries preserved. [Receipts and calibration](layout-live.md)
- Native calibration separates microphone processing from lost PCM: intact first300ms matched the processed reference at correlation1; an intentionally late gate correctly reported160ms missing. Actual cold/warm×Hold/Auto×EN/AR verdicts remain for Part3; no live no-clipping claim yet.
- Parts2–5, final deployed review, final gate counts and publication are still in progress. Physical-phone Arabic, native permissions/install, acoustics and broad translation quality remain pending.
