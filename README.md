# Tarjimak · ترجمك

A shared-phone voice translation test app: two people face each other, with one rotated panel each. Next.js App Router and TypeScript. Arabic/English app navigation; conversation controls and processing notices use each speaker's language.

## Status

All Critical and Should-fix findings from the review are implemented locally with regression coverage. The redesigned UI and local checks are documented in [acceptance](docs/acceptance.md) and [run report](docs/run-report.md). This run made no live provider calls, push or deployment. Existing hosted builds do not include these changes. Real-provider and real-phone acceptance remain pending.

OpenAI is the default; change the AI provider only on `/debug`. Exact models remain `gpt-realtime-translate` and `gemini-3.5-live-translate-preview`. OpenAI cannot output Arabic, Urdu, Turkish or Bengali, so two-way selectors omit those languages for OpenAI. Choose Gemini for Arabic pairs. No model substitution occurs. Fresh settings use English/Mandarin with an Arabic interface. `APP_NAME_AR` in `src/core/settings.ts` is the single runtime Arabic name definition.

## Local setup

Use Node.js 22.12 or newer and `npm ci`. Copy `.env.example` to ignored `.env.local`; never prefix secrets with `NEXT_PUBLIC_`.

| Variable | Purpose |
|---|---|
| `TESTER_PASSCODE` | Strong shared tester passcode; production minting fails closed when absent |
| `OPENAI_API_KEY` / `GEMINI_API_KEY` | Server-only provider credentials; configure the provider being tested |
| `DAILY_SESSION_BUDGET` | Global daily credential mint budget, default 300, resets at UTC midnight |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Set both for shared atomic counters; otherwise counters are in-process and reset on restart |

`/api/access` exchanges the passcode for a signed eight-hour HttpOnly, Secure, SameSite=Strict cookie. It allows six attempts per IP per ten minutes and 60 attempts globally per hour. The per-IP check runs first, so rejected guesses from one IP do not consume the global allowance; its window starts at the first attempt. Global exhaustion returns 429 with a one-hour retry hint (per-IP: ten minutes). `/api/session` checks that cookie before reading or validating the JSON body and allows six credential mints per IP per ten minutes; a two-way connection costs two units. Failed provider attempts remain counted. Rate exhaustion returns 429, daily exhaustion 503. Store failures deny minting. Only Vercel's overwritten IP header is trusted; other hosts share one bucket until a trusted proxy adapter is added. IPs are hashed before use as counter keys.

These are credential-issuance limits, not a hard currency or active-session spending cap. Use provider-side billing controls too. Memory counters are suitable for local work, not shared multi-instance enforcement.

| Command | Purpose |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Serve that build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript |
| `npm test` | Unit/regression tests |
| `npm run test:e2e` | Chromium integration tests; run build first and leave port 3000 free |

E2E starts its own production server with empty provider keys and a nonsecret fixture passcode. Provider/audio fixtures never call live services. One separate test uses an actual oscillator and loopback RTCPeerConnection. Reviewed screenshots are in `docs/qa/overhaul`; normal tests preserve them. To refresh explicitly in PowerShell, set `$env:UPDATE_QA='1'`, run E2E, then `Remove-Item Env:UPDATE_QA`. Inspect every updated image before committing it.

Phone microphone access requires HTTPS or device-local localhost. The installable manifest/service worker does not provide offline translation or cache conversations.

## Architecture and audio

- `src/core`: platform-independent conversation state machine, panel copy, settings and metrics.
- `src/providers`: portable translation protocols and PCM helpers; no DOM, React, Next.js or Node imports.
- `src/browser`: AudioContext, microphone, worklets, browser WebSocket and WebRTC adapters.
- `src/server` and API routes: access checks, limits and constrained ephemeral credentials. Long-lived provider keys never reach clients.
- `src/app`: UI and CSS tokens; self-hosted IBM Plex Sans/Arabic via `next/font/local` (license included).

The browser OpenAI transport uses WebRTC and a retained muted media element to activate remote audio. Translated PCM is played only through the gated audio engine. Portable `OpenAIPcmTransport` provides the alternative 24 kHz PCM16 WebSocket contract, 200 ms chunks including silence, bounded queues, and graceful close. A React Native host must implement the injected socket with authorization headers and native audio; native integration has not been tested.

Hold mode captures a 250 ms release tail and flushes the partial worklet buffer before closing the capture gate. Silent taps cancel immediately. Hold ends at 60 seconds with a visible limit notice; Auto ends at 20 seconds. Auto uses local energy VAD with 300 ms pre-roll and 600 ms silence detection, Gemini language metadata or conservative OpenAI script detection. Ambiguous direction offers manual mode; there is no overlapping-speaker guarantee.

Capture is gated before playback/replay. Playback has 180 ms initial headroom; outbound WebRTC primes 60 ms. Gemini completion uses provider completion signals after playback drains, with a six-second fallback. OpenAI uses 2.5 seconds of output quiet. Both retain a 350 ms echo tail and an 800 ms late-output guard. Finite guards cannot prove alignment for arbitrarily late provider output; live testing is still required.

Pause, errors, backgrounding and interruptions stop provider sessions and gate capture. Three idle minutes auto-pause and release Wake Lock. Independently, ten minutes without screen interaction pause either mode, even while noise keeps triggering turns. Pointer/touch, keyboard and accessible click events anywhere in the conversation reset only this interaction deadline; provider/VAD events do not. Five consecutive Auto turns with no translated text or audio also pause: the first four empty turns retry, a translated result resets the count, and unresolved output still requires the existing manual fallback. These pauses show a notice in each participant’s language and require Resume; starting/resuming gives a fresh deadline and empty-turn count. Gemini expiry pauses with an explicit Resume action; resumption is enabled in setup/constraints, but reconnect creates fresh sessions without retained history. Resume/reconnect remain user actions. Pause stops microphone tracks and detaches the capture graph. Resume reacquires microphone permission directly from its tap before fresh credential minting; late grants after Pause/End are stopped.

## UI, metrics and privacy

Home contains two language pickers, swap, mode and Start. Conversation has rotated facing panels, 72 px talk controls, four 48 px central icon controls, and prominent mic state. Mute affects translated playback, not recording. Captions scroll within their panel when space is tight. Light-only CSS tokens define the palette, five type sizes, spacing, radius and SVG stroke. Arabic/Urdu use 1.7 line height, Latin 1.5; Chinese, Devanagari and Bengali use system fonts. Motion is 160 ms and disabled for reduced motion.

`/debug` is reachable on the site; its metrics are local to the current browser, not a private administrative endpoint. It shows source-caption arrival, translated-caption arrival, translated-audio arrival and playback onset separately, relative to speech onset, with median/p95 and CSV. Speech-end-to-playback remains separate. Missing observations stay null; legacy caption values are not attributed to the new fields. Only completed records enter summaries; muted rows do not enter audible playback summaries. The timestamps are software observations, not acoustic measurements.

Up to 1,000 timing/language records and preferences are stored locally. No transcripts/audio are included in metrics. Replay audio exists only in memory. Audio goes directly to OpenAI or Google outside Saudi Arabia; our server stores no audio or transcripts. The server does keep short-lived access/rate/budget state in memory or Redis, and the browser holds the signed access cookie. Provider retention is governed separately by provider terms. The bilingual `/privacy` page discloses these distinctions.

## Outstanding acceptance

See [OpenAI research](docs/openai-research.md), [Gemini research](docs/gemini-research.md) and [acceptance](docs/acceptance.md). Required owner checks include authenticated protocol acceptance (especially Gemini transcription setup and returned Mandarin code), translation quality/latency, billing, and physical iOS Safari/Android Chrome microphone, interruption, echo, loudness and joined RTL Arabic in the rotated half. No live or phone success is claimed.
