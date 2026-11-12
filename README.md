# Alo · ألو

A shared-phone voice translation test app: two people face each other, with one rotated panel each. Next.js App Router and TypeScript. Arabic/English app navigation; conversation controls and processing notices use each speaker's language.

Renamed to Alo / ألو on 12 November 2026. `APP_NAME_AR` and `APP_NAME_EN` in `src/core/settings.ts` are the single runtime name definitions. Existing preferences, consent, install dismissal and timing records migrate once to `alo.*`; a fresh access-cookie name requires testers to sign in once. The folder, Git branch/remote and Vercel project are unchanged. Historical QA remains labeled as such.

## Status

Public tester build: https://alo-test.d0deh7.workers.dev . After the final design deployment, real Gemini translation returned source captions, translated captions and non-silent gated audio through this public link in both directions in Hold, and English to Arabic in Auto. Both iPhone-sized and Android-sized touch Chromium walkthroughs verify passcode, consent, Pause/Resume/End and socket/microphone cleanup. All five checks pass: build, lint, typecheck, 304 unit tests and 75 browser tests (four explicit refresh cases skipped). The persistent ledger contains 46 of 50 authorized units: 20 historical and 26 used in this release. See [acceptance](docs/acceptance.md), [run report](docs/run-report.md) and the [tester guide](docs/tester-guide.md). One public offline probe timed out; two fresh runs passed, with the original cause unresolved. OpenAI live checks, broad translation/dialect quality and physical-phone acceptance remain pending. The earlier accidental harness invocation remains documented in the [incident record](docs/live-check-incident.md); normal tests block external traffic.

Gemini is the default for new users; saved provider choices are preserved. Change the AI provider only on `/debug`. Home shows a plain configuration error and blocks Start if that provider has no server key. Exact models remain `gpt-realtime-translate` and `gemini-3.5-live-translate-preview`. OpenAI cannot output Arabic, Urdu, Turkish or Bengali, so two-way selectors omit those languages for OpenAI. Choose Gemini for Arabic pairs. No model substitution occurs. Fresh settings use Arabic/English, Hold mode and an Arabic interface. `APP_NAME_AR` in `src/core/settings.ts` is the single runtime Arabic name definition.

## Local setup

Use Node.js 22.12 or newer and `npm ci`. Copy `.env.example` to ignored `.env.local`; never prefix secrets with `NEXT_PUBLIC_`.

| Variable | Purpose |
|---|---|
| `TESTER_PASSCODE` | Strong shared tester passcode; production minting fails closed when absent |
| `OPENAI_API_KEY` / `GEMINI_API_KEY` | Server-only provider credentials; configure the provider being tested |
| `DAILY_SESSION_BUDGET` | Global daily credential mint budget, default 300, resets at UTC midnight |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Set both for shared atomic counters on non-Cloudflare hosts; Cloudflare uses its bound SQLite Durable Object |
| `SITE_URL` | Optional public canonical origin on other hosts; Vercel uses its existing production-domain system variable, local builds use localhost |

`/api/access` exchanges the passcode for a signed eight-hour HttpOnly, Secure, SameSite=Strict cookie. It allows six attempts per IP per ten minutes and 60 attempts globally per hour. The per-IP check runs first, so rejected guesses from one IP do not consume the global allowance; its window starts at the first attempt. Global exhaustion returns 429 with a one-hour retry hint (per-IP: ten minutes). The access form disables repeated submission for that window, retains Back, and only retries on another user action. `/api/session` checks that cookie before reading or validating the JSON body and allows six credential mints per IP per ten minutes; a two-way connection costs two units. Failed provider attempts remain counted. Rate exhaustion returns 429, daily exhaustion 503. Store failures deny minting. Cloudflare trusts only CF-Connecting-IP after verifying its runtime binding; Vercel trusts its overwritten IP header. Other hosts share one bucket. IPs are hashed before use as counter keys.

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
| `npm run live:check` | Authorized Gemini live check; shared 50-session task budget, no automatic retries; may incur charges |

E2E starts its own production server with nonsecret fixture-only provider placeholders and a nonsecret fixture passcode. External browser HTTP/WebSocket traffic and external test-server/API requests are blocked. One separate test uses an actual oscillator and loopback RTCPeerConnection. Reviewed screenshots are in `docs/qa/overhaul`; normal tests preserve them. To refresh explicitly in PowerShell, set `$env:UPDATE_QA='1'`, run E2E, then `Remove-Item Env:UPDATE_QA`. Inspect every updated image before committing it.

Phone microphone access requires HTTPS or device-local localhost. Home offers a localized install control on phones; it disappears in standalone mode or after a remembered dismissal. Manual instructions open in a bounded native dialog with focused heading, Close/Escape return and a persistent Not now choice. Android uses the native install event when Chrome offers it; iOS shows Share → Add to Home Screen. Known embedded browsers get a copy-link handoff to Safari/Chrome. The portrait standalone manifest, SVG mark, maskable/Apple icons, viewport and safe areas are included. Android hold/refusal haptics are best-effort.

The offline worker caches only six explicit shell/font/icon assets; it never caches API responses, audio or transcripts. First-ever offline access cannot work. A new worker waits for old clients to close and activates on a later launch, never by reloading a conversation. OS status bars, permission prompts and microphone indicators remain visible where the platform requires them. Desktop Chromium's manifest/installability checks pass; physical installation remains unverified.

## Cloudflare

Use the existing Free account and the pinned OpenNext adapter; ordinary `npm run build` remains the Node/Vercel build. `npm run build:cloudflare` builds without reading local dotenv files, and `npm run preview:cloudflare` verifies the Worker locally. Do not use the raw adapter CLI: it bundles dotenv values.

Run `npm run deploy:cloudflare` for the configured `alo-test` Worker, then `node scripts/cloudflare-secrets.mjs --upload` once to send `GEMINI_API_KEY` and `TESTER_PASSCODE` from ignored `.env.local` through Wrangler stdin as encrypted secrets. The uploader requires an existing deployment and suppresses private output. Later deploys preserve these secrets. `DAILY_SESSION_BUDGET=100` is a plain variable (50 fresh two-way connections per UTC day).

One private SQLite Durable Object shares atomic access/IP/daily counters across isolates and deployments; failures deny minting. No R2, KV, custom domain, DNS or paid plan is needed. Static assets and dynamic routes share the security policy; service-worker responses are not cached. See [runtime research and removal instructions](docs/cloudflare-research.md).

## Architecture and audio

- `src/core`: platform-independent conversation state machine, panel copy, settings and metrics.
- `src/providers`: portable translation protocols and PCM helpers; no DOM, React, Next.js or Node imports.
- `src/browser`: AudioContext, microphone, worklets, browser WebSocket and WebRTC adapters.
- `src/server` and API routes: access checks, limits and constrained ephemeral credentials. Long-lived provider keys never reach clients.
- `src/app`: UI and CSS tokens; self-hosted IBM Plex Sans/Arabic via `next/font/local` (license included).

The browser OpenAI transport uses WebRTC and a retained muted media element to activate remote audio. Translated PCM is played only through the gated audio engine. Portable `OpenAIPcmTransport` provides the alternative 24 kHz PCM16 WebSocket contract, 200 ms chunks including silence, bounded queues, and graceful close. A React Native host must implement the injected socket with authorization headers and native audio; native integration has not been tested.

Hold mode captures a 250 ms release tail and flushes the partial worklet buffer before closing the capture gate. Silent taps cancel immediately. Hold ends at 60 seconds with a visible limit notice; Auto ends at 20 seconds. Auto uses local energy VAD with 300 ms pre-roll and 600 ms silence detection, Gemini language metadata or conservative OpenAI script detection. Ambiguous direction offers manual mode; there is no overlapping-speaker guarantee.

Capture is gated before playback/replay. Playback has 180 ms initial headroom; outbound WebRTC primes 60 ms. Gemini completion uses provider completion signals after playback drains, with a six-second fallback. OpenAI uses 2.5 seconds of output quiet. Both retain a 350 ms echo tail and an 800 ms late-output guard. Finite guards cannot prove alignment for arbitrarily late provider output; live testing is still required.

Gemini sends two seconds of paced synthetic silence after capture stops, then audioStreamEnd; this flushed short speech that previously returned nothing. Terminal exact-zero output no longer keeps playback active. Interior pauses and quiet nonzero word tails are preserved, including original pause durations on replay. Every completed/cancelled turn clears pending input/output; metrics count actual synthetic PCM as sent audio. The 12-second no-output guard remains unchanged.

Pause, errors, backgrounding and interruptions stop provider sessions and gate capture. Three idle minutes auto-pause and release Wake Lock. Independently, ten minutes without screen interaction pause either mode, even while noise keeps triggering turns. Pointer/touch, keyboard and accessible click events anywhere in the conversation reset only this interaction deadline; provider/VAD events do not. Five consecutive Auto turns with no translated text or audio also pause: the first four empty turns retry, a translated result resets the count, and unresolved output still requires the existing manual fallback. These pauses show a notice in each participant’s language and require Resume; starting/resuming gives a fresh deadline and empty-turn count. Gemini expiry pauses with an explicit Resume action; resumption is enabled in setup/constraints, but reconnect creates fresh sessions without retained history. Resume/reconnect remain user actions. Pause stops microphone tracks and detaches the capture graph. Resume reacquires microphone permission directly from its tap before fresh credential minting; late grants after Pause/End are stopped.

## UI, metrics and privacy

The identity is **Call and answer**: two opposing speech contours, a hand-drawn paired path-only Alo / ألو wordmark, ultramarine controls and pale blue/sand conversation halves. The original IBM Plex Latin/Arabic interface fonts remain. Three SVG directions, their weaknesses and the generated reference are retained in `docs/brand`; `DESIGN.md` defines the rules. All shipped artwork is SVG or symbol-only raster exports from the existing asset script, with no text embedded in raster images. Shell screens carry the identity; the conversation has no logo.

Home groups its two native language pickers into blue/sand participant surfaces, connected by Swap, followed by mode and Start. Conversation has rotated facing panels, 72 px talk controls, a named Pause/Resume anchor, separate replay/audio/End tools with at least 48 px targets, and localized microphone status. Recovery promotes its relevant action and hides inactive pause/replay tools. Mute affects translated playback, not recording. Captions scroll within their panel when space is tight. Light-only CSS tokens define the palette, five type sizes, spacing, radius and SVG stroke. Arabic/Urdu use 1.7 line height, Latin 1.5; Chinese, Devanagari and Bengali use system fonts.

Motion shares 90/220/640 ms tokens and two easing curves. Paired greeting strokes respond on the first press frame, small movements mark state changes, and the launch icon settles once without blocking Start. Text stays fully opaque. Optional native View Transitions capture only noninteractive shell headings so controls remain live; microphone and control actions run before visual updates. Home configuration freezes immediately while a start is opening, preserving the running language pair. One active RAF reads reused analyser buffers for actual microphone/playback levels, driving four bars by transform/opacity. Unknown Auto direction shares the microphone level across both listening indicators. Reduced motion removes transitions and keeps stationary bars with stepped levels. Timing receipts and three reviewed silent screen recordings are in `docs/qa/motion`; refresh them explicitly with `UPDATE_MOTION=1`. These are desktop fixture and sample-clock measurements, not acoustic or phone acceptance.

`/debug` is reachable on the site; its metrics are local to the current browser, not a private administrative endpoint. It keeps provider comparisons visible and puts per-turn measurements in keyboard-accessible native disclosures. Source-caption arrival, translated-caption arrival, translated-audio arrival and playback onset stay separate, relative to speech onset, with median/p95 and CSV. Empty debug has one Home action; export/clear appear when records exist. Speech-end-to-playback remains separate. Missing observations stay null; legacy caption values are not attributed to the new fields. Only completed records enter summaries; muted rows do not enter audible playback summaries. The timestamps are software observations, not acoustic measurements.

Up to 1,000 timing/language records and preferences are stored locally. No transcripts/audio are included in metrics. Replay audio exists only in memory. Audio goes directly to OpenAI or Google outside Saudi Arabia; our server stores no audio or transcripts. The server does keep short-lived access/rate/budget state in Cloudflare Durable Objects, Redis or local memory, and the browser holds the signed access cookie. Provider retention is governed separately by provider terms. The bilingual `/privacy` page discloses these distinctions; Home also links to `/terms`. Public Home/privacy/terms have bilingual initial metadata and localized browser titles/descriptions. Debug, passcode, conversation and recovery states are noindex. Robots/sitemap contain public routes only.

All server modules use Next's server-only guard. OpenAI minting uses an anonymous SHA-256 identifier unrelated to a person. CSP restricts browser connections to this origin and the exact OpenAI SDP/Google constrained-socket endpoints. Static Next bootstrap/styles retain the documented unsafe-inline exception; production has no unsafe-eval. Fixture conversations pass without CSP or console errors.

## Provider check harness

For the separate real-browser check, run `node scripts/live-browser.mjs --live` from the repository root after building. CI and unflagged invocation are rejected; normal suites exclude it. Each connection consumes two persistent budget units. Use `--case en-ar-hold`, `--case ar-en-hold` or `--case en-ar-auto` to select one attempt. The native Chromium fake microphone uses committed speech fixtures; UI captions and post-gain playback are observed without saving their content. No automatic retry.

Run `npm run live:check -- --fixture` for safe local validation. It reuses actual credential-minting and portable provider code, appends to `docs/live-check.md`, and never reads `.env.local` or real provider keys in explicit fixture mode. The TypeScript loader's server-only stub is limited to that Node process; the application guard remains intact. Node 24 was executed; Node 22.12 APIs were checked in official documentation. E2E explicitly enables type stripping for its network guard. Existing Next-provided `ws` and `sharp` are reused, with no added dependencies.

Only run the unflagged command when live traffic is authorized. This task's live path reads Gemini from ignored `.env.local` (existing environment values win) and runs English/Arabic plus English/Mandarin in both directions; OpenAI is excluded from live scope. With no Gemini key it falls back to fixtures, except requested speech saving fails closed. Fixtures still cover both providers. Every live mint is reserved in `docs/live-fix-budget.json` before the call: 50 total for this task, one exclusive command lease, no refunds or automatic live retry. The twelve-attempt invocation ceiling is an additional bound. Never reset the ledger to obtain more calls. This CLI bypasses app tester-cookie/rate counters; provider billing controls still apply.

The report records setup, sanitized shapes, caption/audio arrival, literal language codes, wire versus delivered PCM, input padding and first non-silent audio. `--diagnostic label --source en --target ar` runs exactly one attempt with ordered message-key/timing/usage metadata. Named `--experiment` variants are manual. Ordinary runs save no audio/transcripts; explicitly authorized `--save-speech` diagnostics can save only a bounded Arabic/Mandarin fixture and its short caption/provenance. Keys are never saved. Quiet completion is an application fallback, not proof of server completion.

The [speech manifest](tests/fixtures/speech/manifest.json) now selects real Gemini-generated `ar-live.wav` and `zh-live.wav`, both verified back into English. Original fallback WAVs remain historical files. `powershell -File scripts/generate-speech.ps1` regenerates the OS manifest and would restore fallback entries on this English-only PC; use it deliberately. `scripts/generate-long-speech.ps1` reproduces only the longer English experiment sample.

## Outstanding acceptance

See [OpenAI research](docs/openai-research.md), [Gemini research](docs/gemini-research.md) and [acceptance](docs/acceptance.md). Gemini's tested short pairs have live protocol evidence; this does not establish broad translation/dialect quality, acoustic latency or phone behavior. OpenAI live acceptance, billing review, and physical iOS Safari/Android Chrome microphone, interruption, echo, loudness and joined rotated RTL Arabic remain pending.
