# Aloo · ألوو

> **Historical engineering README.** This document preserves the original project's accumulated release notes. For the current 1.2 product, start at the [handoff home](README.md). The [API reference](docs/handoff/api.md) and [setup guide](docs/handoff/run-and-operate.md) describe the checked-in behavior and commands.

A shared-phone voice translation test app with an upright conversation by default and a remembered face-to-face option. Two bottom talk controls, an in-memory exchange thread and a large listener reading view support a phone held by one person. Next.js App Router and TypeScript; Arabic/English navigation and participant-language content.

The preview is named Aloo / ألوو. `APP_NAME_AR` and `APP_NAME_EN` in `src/core/settings.ts` are the single runtime name definitions. Existing preferences, consent, install dismissal and timing records migrate once to `alo.*`; access and preference keys retain their existing `alo` names. The folder, Git branch/remote and Vercel project are unchanged. Historical QA remains labeled as such.

## Status

[Aloo preview](https://alo-next.d0deh7.workers.dev) · [Tester guide](docs/tester-guide.md) · [Run report](docs/run-report.md). The earlier LAYOUT results are historical: [live measurements](docs/layout-live.md), [visual review](docs/qa/layout-review-after/README.md).

Layout choice is stored on the device; captions/history stay only in active conversation memory, survive explicit recovery and clear on End. The latest repairs preserve whole reader words, prevent blank or partially clipped history, reserve space for nonblocking notices and center narrow native dialogs. The reader-edge follow-up keeps keyboard paging and recovery captions on complete lines and conceals the underlying history. [Focused evidence](docs/qa/layout-reader-edges/README.md) · [Tester guide](docs/tester-guide.md) · [Run report](docs/run-report.md)

Review attempt `layout-review-after-20261113T185426Z` failed two rapid-tap journeys after its matrix cases passed. A deferred gesture cleanup could erase the next press's owner and leave capture listening after release. Cleanup now runs during the ready commit; four deterministic pointer/keyboard regressions cover both layouts. That failed attempt and the focused repair evidence are preserved separately from the fresh review. [Rapid-tap evidence](docs/qa/layout-rapid-taps/README.md)

The public tester build runs on the existing Free Cloudflare Worker at [alo-test.d0deh7.workers.dev](https://alo-test.d0deh7.workers.dev). This polish release requests Modern Standard Arabic, uses a verified 1.6-second Gemini input tail and improves waiting, modal focus and recovery after a connection loss. The deployed build returned Gemini captions and audio in both English↔Arabic directions. The [acceptance record](docs/acceptance.md) and [run report](docs/run-report.md) contain the timing, browser and deployment receipts. Physical-phone acceptance, broad dialect quality and live OpenAI remain open. [Tester guide](docs/tester-guide.md)

Gemini is the default for new users; saved provider choices are preserved. Open Settings (`/settings`) to choose Gemini, GPT or GPT Voice, or to switch between Tap and Auto. GPT Voice listens hands-free. Home shows a plain configuration error and blocks Start if that provider has no server key. The dedicated `gpt-realtime-translate` model cannot output Arabic, Urdu, Turkish or Bengali, so its two-way selectors omit those languages. The separate experimental `gpt-live-1` option supports Arabic pairs and uses hands-free capture. No model substitution occurs. Fresh settings use Arabic/English, Tap mode and an Arabic interface. `APP_NAME_AR` in `src/core/settings.ts` is the single runtime Arabic name definition.

GPT-Live sessions are limited to five minutes and six starts per UTC day. Its captions remain unattributed when the provider does not identify the output language, and replay is unavailable. Controlled English–Arabic tests and remaining cost, caption, audio and physical-phone limitations are in [GPT-Live test results](docs/gptlive-test.md).

## Local setup

Use Node.js 22.12 or newer and `npm ci`. Copy `.env.example` to ignored `.env.local`; never prefix secrets with `NEXT_PUBLIC_`.

| Variable | Purpose |
|---|---|
| `TESTER_PASSCODE` | Strong shared tester passcode; production minting fails closed when absent |
| `OPENAI_API_KEY` / `GEMINI_API_KEY` | Server-only provider credentials; configure the provider being tested |
| `DAILY_SESSION_BUDGET` | Global daily credential mint budget, default 300, resets at UTC midnight |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Set both for shared atomic counters on non-Cloudflare hosts; Cloudflare uses its bound SQLite Durable Object |
| `SITE_URL` | Optional public canonical origin on other hosts; Vercel uses its existing production-domain system variable, local builds use localhost |

`/api/access` exchanges the passcode for a signed eight-hour HttpOnly, Secure, SameSite=Strict cookie. It allows six attempts per IP per ten minutes and 60 attempts globally per hour. The per-IP check runs first, so rejected guesses from one IP do not consume the global allowance; its window starts at the first attempt. Global exhaustion returns 429 with a one-hour retry hint (per-IP: ten minutes). The access form disables repeated submission for that window, retains Back, and only retries on another user action. `/api/session` checks that cookie before reading or validating the JSON body and allows 60 credential units per IP per ten minutes; an initial two-way connection costs two units and each singleton replacement costs one. Failed provider attempts remain counted. Rate exhaustion returns 429 with the actual remaining window; the conversation displays a localized countdown. Daily exhaustion returns 503. Store failures deny minting. Cloudflare trusts only CF-Connecting-IP after verifying its runtime binding; Vercel trusts its overwritten IP header. Other hosts share one bucket. IPs are hashed before use as counter keys.

These are credential-issuance limits, not a hard currency or active-session spending cap. Use provider-side billing controls too. Memory counters are suitable for local work, not shared multi-instance enforcement.

| Command | Purpose |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve that build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript |
| `npm test` | Unit/regression tests; external network blocked |
| `npm run test:e2e` | Chromium browser tests; run build first and leave port 3000 free; four explicit evidence-refresh cases normally skip |
| `npm run assets` | Regenerate SVG/icon exports, token-derived theme and offline worker |
| `npm run live:check -- --fixture` | Credential-free protocol harness; skips environment/key reads and external networking |
| `npm run live:check` | Authorized Gemini live check with a persistent 150-unit cap and no automatic retries. It may incur charges. |

E2E starts its own production server with nonsecret fixture-only provider placeholders and a nonsecret fixture passcode. External browser HTTP/WebSocket traffic and external test-server/API requests are blocked. One separate test uses an actual oscillator and loopback RTCPeerConnection. See [acceptance](docs/acceptance.md) for the earlier LAYOUT review evidence. Historical identity screenshots remain in `docs/qa/overhaul`; normal tests preserve them. To refresh that suite explicitly in PowerShell, set `$env:UPDATE_QA='1'`, run E2E, then `Remove-Item Env:UPDATE_QA`. Inspect every updated image before committing it.

Phone microphone access requires HTTPS or device-local localhost. Home offers a localized install control on phones; it disappears in standalone mode or after a remembered dismissal. Manual instructions open in a bounded native dialog with focused heading, Close/Escape return and a persistent Not now choice. Android uses the native install event when Chrome offers it; iOS shows Share → Add to Home Screen. Known embedded browsers get a copy-link handoff to Safari/Chrome. The portrait standalone manifest, SVG mark, maskable/Apple icons, viewport and safe areas are included. Android hold/refusal haptics are best-effort.

The offline worker caches only six explicit shell/font/icon assets; it never caches API responses, audio or transcripts. First-ever offline access cannot work. A new worker waits for old clients to close and activates on a later launch, never by reloading a conversation. OS status bars, permission prompts and microphone indicators remain visible where the platform requires them. Desktop Chromium's manifest/installability checks pass; physical installation remains unverified.

## Cloudflare

The LAYOUT preview is available at [alo-next.d0deh7.workers.dev](https://alo-next.d0deh7.workers.dev). See the [preview runbook](docs/redesign-preview.md) for guarded target selection and removal. The existing tester link continues to serve the polish release.

Use the existing Free account and the pinned OpenNext adapter; ordinary `npm run build` remains the Node/Vercel build. `npm run build:cloudflare` builds without reading local dotenv files, and `npm run preview:cloudflare` verifies the Worker locally. Do not use the raw adapter CLI: it bundles dotenv values.

Run `npm run deploy:cloudflare` for the configured `alo-test` Worker, then `node scripts/cloudflare-secrets.mjs --upload` once to send `GEMINI_API_KEY` and `TESTER_PASSCODE` from ignored `.env.local` through Wrangler stdin as encrypted secrets. The uploader requires an existing deployment and suppresses private output. Later deploys preserve these secrets. `DAILY_SESSION_BUDGET=100` is a plain variable (50 fresh two-way connections per UTC day).

One private SQLite Durable Object shares atomic access/IP/daily counters across isolates and deployments; failures deny minting. No R2, KV, custom domain, DNS or paid plan is needed. Static assets and dynamic routes share the security policy; service-worker responses are not cached. See [runtime research and removal instructions](docs/cloudflare-research.md).

## Architecture and audio

- `src/core`: platform-independent conversation state machine, panel copy, settings and metrics.
- `src/providers`: portable translation protocols and PCM helpers; no DOM, React, Next.js or Node imports.
- `src/browser`: AudioContext, microphone, worklets, browser WebSocket and WebRTC adapters.
- `src/server` and API routes: access checks, limits and constrained ephemeral credentials. Long-lived provider keys never reach clients.
- `src/app`: UI and CSS tokens; self-hosted IBM Plex Sans and IBM Plex Sans Arabic (400, 500 and 600) via `next/font/local` (license included).

The browser OpenAI transport uses WebRTC and a retained muted media element to activate remote audio. Translated PCM is played only through the gated audio engine. Portable `OpenAIPcmTransport` provides the alternative 24 kHz PCM16 WebSocket contract, 200 ms chunks including silence, bounded queues, and graceful close. A React Native host must implement the injected socket with authorization headers and native audio; native integration has not been tested.

Tap your language and speak. A press under 800 ms stays open until a second tap, 1.6 seconds without words and above-floor energy, four seconds without new words after speech, seven seconds without speech, or 30 seconds. A longer press releases on lift. Both use the same 250 ms capture tail and partial packet flush. Digital-silence turns send no input and mint no replacement. Perceptible quiet audio can reach source recognition. Long Hold still has a 60-second limit; Auto has a 20-second limit, 300 ms pre-roll and 600 ms silence detection.

Hold accepts a deliberate press during translated playback or its guard. It stops playback and clears queued output before opening capture. Used provider connections are retired so their late text, audio and errors cannot affect the next turn. The untouched opposite-direction connection remains usable; a reused direction obtains one fresh credential on its first voiced frame. Silent taps do not mint. Captured input, including up to 300 ms of pre-roll, waits in a bounded FIFO during setup; the setup deadline is ten seconds and the buffer cap is 10.5 seconds. This preserves onset while adding a credential/setup cost to each reused spoken direction.

Hold is configured to show ready 350 ms after playback drain. This permits takeover while late continuation can still belong to the old exchange until final completion or the next press. Auto retains provider completion or Gemini's three-second output-quiet fallback, then an 800 ms late-output guard; OpenAI uses 2.5 seconds of quiet. Replay retains its 350 ms echo tail. Playback starts with 180 ms of headroom and adapts to 600 ms after stalls. Outbound WebRTC primes 60 ms. Quiet fallback is a heuristic, not proof of provider completion. Actual before/after timing and clipping evidence is recorded in [the LAYOUT results](docs/layout-live.md).

Gemini sends 1.6 seconds of paced synthetic silence after capture stops in Hold and Auto, followed by `audioStreamEnd`. Short-phrase live tests required at least 1.5 seconds among the tested candidates. Alo adds 100 ms of margin. The reduction saves 400 ms of synthetic input per destination, with mixed observed first-reply times. Every completed or cancelled turn clears pending input and output. Terminal exact-zero frames are discarded and replay preserves interior pauses and quiet word tails. Metrics count the synthetic PCM actually sent. The no-output guard is 12 seconds. [Timing comparison](docs/polish-tail.md)

Arabic output uses a translation instruction for Modern Standard Arabic in both the ephemeral credential and browser setup, with the provider's `ar` language code. Four of five fixed probes returned standard wording. The price question still used Egyptian wording. [Register comparison](docs/polish-dialect.md)

Pause, errors, backgrounding and interruptions stop provider sessions and gate capture. Hold pauses after ten idle minutes; Auto retains three minutes. Idle Hold sends no audio and [Gemini pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-live-translate-preview) is token-based, so extending it avoids needless fresh credentials without sending idle-room sound. These pauses release Wake Lock. Independently, ten minutes without screen interaction pause either mode, even while noise keeps triggering turns. Pointer/touch, keyboard and accessible click events anywhere in the conversation reset only this interaction deadline; provider/VAD events do not. Five consecutive Auto turns with no translated text or audio also pause: the first four empty turns retry, a translated result resets the count, and unresolved output still requires the existing manual fallback. These pauses show a notice in each participant’s language and require Resume; starting/resuming gives a fresh deadline and empty-turn count. Gemini expiry pauses with an explicit Resume action; reconnect creates fresh provider sessions while keeping the on-screen exchange thread in memory until End. Resume/reconnect remain user actions. Pause stops microphone tracks and detaches the capture graph. Resume reacquires microphone permission directly from its tap before fresh credential minting; late grants after Pause/End are stopped.

## UI, metrics and privacy

Two solid voice colors, two half discs and a live text wordmark identify Aloo / ألوو. Appearance follows the system until changed on Home. Install, favicon and share graphics use the symbol. See [DESIGN.md](DESIGN.md) for tokens.

Home opens language sheets from the two participant tiles. Each tile and participant's text has its own language and direction. Upright Conversation has two bottom 72 px talk controls, a five-icon toolbar, an in-memory thread and a large listener reading view. Auto uses one detected-language surface. Face-to-face is one tap away and remembered on the device. One recovery sheet carries participant-language messages; paused states reserve room for retained captions. Auto recovery shows Paused while capture is blocked. Mute affects translated playback. Captions scroll in complete lines; End clears the thread.

Motion shares 90/220/640 ms tokens and two easing curves. The two voice fields respond to live levels. A translating band tracks the actual wait. Press scales immediately, and Start and End preserve the synchronous audio path. Text stays fully opaque. Optional native View Transitions capture only noninteractive shell headings so controls remain live; microphone and control actions run before visual updates. Home configuration freezes immediately while a start is opening, preserving the running language pair. One active RAF reads reused analyser buffers for actual microphone/playback levels, driving four bars by transform/opacity. Unknown Auto direction remains neutral; upright Auto has one listening surface, while face-to-face keeps status for each participant. Reduced motion removes transitions and keeps stationary bars with stepped levels. Timing receipts and three reviewed silent screen recordings are in `docs/qa/motion`; refresh them explicitly with `UPDATE_MOTION=1`. These are desktop fixture and sample-clock measurements, not acoustic or phone acceptance.

`/debug` is reachable on the site; its metrics are local to the current browser, not a private administrative endpoint. It shows provider comparisons for multiple records and puts per-turn measurements in keyboard-accessible native disclosures. A single record opens by default and displays each timing once. Source-caption arrival, translated-caption arrival, translated-audio arrival and playback onset stay separate, relative to speech onset, with median/p95 and CSV. Empty debug has one Home action; export/clear appear when records exist. Speech-end-to-playback remains separate. Missing observations stay null; legacy caption values are not attributed to the new fields. Only completed records enter summaries; muted rows do not enter audible playback summaries. The timestamps are software observations, not acoustic measurements.

Up to 1,000 timing/language records and preferences are stored locally. No transcripts/audio are included in metrics. Replay audio exists only in memory. Microphone audio goes directly to OpenAI or Google outside Saudi Arabia. The default Saudi voice sends translated Arabic text through our server to a second Google model for speech. Select Live under Arabic voice in Settings. Our server stores no audio or transcripts. The server does keep short-lived access/rate/budget state in Cloudflare Durable Objects, Redis or local memory, and the browser holds the signed access cookie. Provider retention is governed separately by provider terms. The bilingual `/privacy` page discloses these distinctions; Home also links to `/terms`. Public Home/privacy/terms have bilingual initial metadata and localized browser titles/descriptions. Debug, passcode, conversation and recovery states are noindex. Robots/sitemap contain public routes only.

All server modules use Next's server-only guard. OpenAI minting uses an anonymous SHA-256 identifier unrelated to a person. CSP restricts browser connections to this origin and the exact OpenAI SDP/Google constrained-socket endpoints. Static Next bootstrap/styles retain the documented unsafe-inline exception; production has no unsafe-eval. Fixture conversations pass without CSP or console errors.

## Provider check harness

For an authorized real-browser check, use `node scripts/live-browser.mjs --live --case en-ar-hold` from the repository root after building. Select `ar-en-hold` or `en-ar-auto` for the other local cases. CI and unflagged invocation are rejected. Each initial pair consumes two persistent budget units; each singleton replacement consumes one under the same exclusive lease. Chromium uses committed speech fixtures as microphone input and records only bounded timing, caption-presence/known-word comparisons, waveform summaries and cleanup. Raw audio and full captions remain in test memory only and are cleared on End. See [LAYOUT evidence](docs/layout-live.md) for the guarded preview cases. No automatic retry.

Run `npm run live:check -- --fixture` for safe local validation. It reuses actual credential-minting and portable provider code, appends to `.live-results/reports/live-check.md` by default (`--report docs/live-check.md` opts into the tracked report), and never reads `.env.local` or real provider keys in explicit fixture mode. The TypeScript loader's server-only stub is limited to that Node process; the application guard remains intact. Node 24 was executed; Node 22.12 APIs were checked in official documentation. E2E explicitly enables type stripping for its network guard. Existing Next-provided `ws` and `sharp` are reused, with no added dependencies.

Only run the unflagged command when live traffic is authorized. It reads Gemini from ignored `.env.local` and checks English/Arabic and English/Mandarin in both directions. With no Gemini key it falls back to fixtures, while requested speech saving fails closed. Fixtures cover both providers. The persistent ledger in `docs/live-fix-budget.json` reserves every live mint before the call, with a 150-unit cap and one exclusive command lease. LAYOUT adds 30 credential units to the previous 120-unit ceiling, preserving all 110 pre-run entries and the unused ten units. Every actual replacement is counted. Failed calls consume their reservations. The twelve-attempt invocation ceiling also applies. This Node harness calls the provider directly, outside the app's access and rate counters. Provider billing controls still apply.

The report records setup, sanitized shapes, caption/audio arrival, literal language codes, wire versus delivered PCM, input padding and first non-silent audio. `--diagnostic label --source en --target ar` runs exactly one attempt with ordered message-key/timing/usage metadata. Named `--experiment` variants are manual. Ordinary runs save no audio/transcripts; explicitly authorized `--save-speech` diagnostics can save only a bounded Arabic/Mandarin fixture and its short caption/provenance. Keys are never saved. Quiet completion is an application fallback, not proof of server completion.

The [speech manifest](tests/fixtures/speech/manifest.json) now selects real Gemini-generated `ar-live.wav` and `zh-live.wav`, both verified back into English. Original fallback WAVs remain historical files. `powershell -File scripts/generate-speech.ps1` regenerates the OS manifest and would restore fallback entries on this English-only PC; use it deliberately. `scripts/generate-long-speech.ps1` reproduces only the longer English experiment sample.

## Outstanding acceptance

See [OpenAI research](docs/openai-research.md), [Gemini research](docs/gemini-research.md) and [acceptance](docs/acceptance.md). Gemini's tested short pairs have live protocol evidence; this does not establish broad translation/dialect quality, acoustic latency or phone behavior. OpenAI live acceptance, billing review, and physical iOS Safari/Android Chrome microphone, interruption, echo, loudness and joined rotated RTL Arabic remain pending.
