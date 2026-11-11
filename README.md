# Tarjimak · ترجمك

A shared-phone, two-way voice translation test app. Next.js App Router, TypeScript and Tailwind; Arabic and English interface. OpenAI is the default, with the AI-provider switch available only on `/debug`. The specified OpenAI model cannot output Arabic; choose Gemini on `/debug` to enable Arabic conversation pairs.

Deployed test build: **https://tarjimak.vercel.app**. Vercel reports READY. The stable production alias and manifest return HTTP 200 without authentication; the individual deployment hostname is protected. Provider keys are still missing.

## Current status

Implementation and local automated verification are recorded in [acceptance.md](docs/acceptance.md): build/lint/TypeScript, 48 unit tests and 8 browser tests passed. Live provider acceptance is **pending credentials**. The secure OpenAI setup destination was declined; no key was created or stored. No Gemini key is configured. The app reports this explicitly and does not return pretend translations.

The exact requested OpenAI model cannot pass Arabic ↔ English or Arabic ↔ Mandarin: Arabic is supported as input, but not output. Both conversation languages must be output-capable, so Arabic is hidden when OpenAI is selected. New sessions default to English/Mandarin and the Arabic interface. No alternate model is silently substituted.

The Arabic name is defined once as `APP_NAME_AR` in `src/core/settings.ts`; Home, page metadata, Apple web-app metadata and the PWA manifest use that constant. English branding remains Tarjimak. Saved settings use `tarjimak.settings.v2`; the old implicit Gemini default migrates to OpenAI, retaining compatible language/mode choices. An explicit provider selection on `/debug` is remembered. Home has no role or provider toggle. The mute button uses speaker/speaker-off SVG icons and names translated-audio playback in its accessibility label.

## Setup and commands

Use Node.js 22.12 or newer. Install with `npm ci`. Copy `.env.example` to ignored `.env.local` and supply `OPENAI_API_KEY` and `GEMINI_API_KEY`. Never use a `NEXT_PUBLIC_` prefix for secrets. On Vercel, put them in [Tarjimak's Environment Variables settings](https://vercel.com/d0deh7-6662s-projects/tarjimak/settings/environment-variables) for Production and redeploy. API funding/model access is separate from a ChatGPT subscription.

| Command | Purpose |
|---|---|
| `npm run dev` | Local app at http://localhost:3000 |
| `npm run build` | Production build and framework TypeScript validation |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | Strict TypeScript |
| `npm test` | Provider, audio state machine, metrics and server tests |
| `npm run test:e2e` | Chromium browser flow with simulated provider/audio fixtures |

Phone microphone access requires HTTPS (or localhost on the same device). The web manifest, SVG-derived PNG icons, and minimal service worker support installation. There is deliberately no offline translation or cache of sessions. iOS installation uses Safari's Add to Home Screen. Real-device verification is still required.

## Confirmed provider output languages

Checked against current official documentation on **12 November 2026**.

**OpenAI `gpt-realtime-translate` — 13 outputs:** Spanish (`es`), Portuguese (`pt`), French (`fr`), Japanese (`ja`), Russian (`ru`), Chinese (`zh`), German (`de`), Korean (`ko`), Hindi (`hi`), Indonesian (`id`), Vietnamese (`vi`), Italian (`it`), English (`en`). Of Tarjimak's ten requested choices, the two-way selector exposes English, Mandarin Chinese, Hindi, Indonesian, French and Spanish. Arabic, Urdu, Turkish and Bengali cannot be output. [Official language list](https://developers.openai.com/cookbook/examples/voice_solutions/realtime_translation_guide#supported-languages).

**Gemini `gemini-3.5-live-translate-preview` — 78 documented language/script/region entries:** Afrikaans, Akan, Albanian, Amharic, Arabic, Armenian, Azerbaijani, Basque, Belarusian, Bengali, Bulgarian, Burmese, Catalan, Chinese (Simplified), Chinese (Traditional), Croatian, Czech, Danish, Dutch, English, Estonian, Filipino, Finnish, French, Galician, Georgian, German, Greek, Gujarati, Hausa, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Italian, Japanese, Javanese, Kannada, Kazakh, Khmer, Kinyarwanda, Korean, Lao, Latvian, Lithuanian, Macedonian, Malay, Malayalam, Marathi, Mongolian, Nepali, Norwegian, Persian, Polish, Portuguese (Brazil), Portuguese (Portugal), Punjabi, Romanian, Russian, Serbian, Sindhi, Sinhala, Slovak, Slovenian, Spanish, Sundanese, Swahili, Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian, Urdu, Uzbek, Vietnamese, Zulu. The full code table is in [Gemini research](docs/gemini-research.md). All ten requested app languages are exposed. Mandarin maps to documented Chinese (Simplified), `zh-Hans`; the table does not separately certify dialect quality. [Official language list](https://aistudio.google.com/docs/live-api/live-translate#supported-languages).

## Portable architecture

`src/providers/types.ts` defines `TranslationProvider`: `start`, `sendAudio`, `onSourceText`, `onTranslatedText`, `onTranslatedAudio`, `stop`, plus input-end/error/lifecycle hooks. `AudioFrame` is Float32 mono samples plus sample rate. No provider module imports DOM, React, Next.js or Node APIs.

- `src/providers/openai.ts`: translation protocol, injected `RealtimeTransport`. Browser transport uses WebRTC, the documented browser recommendation. The outbound media source emits silence when input is gated; the received stream is captured into buffers and never directly played.
- `src/providers/gemini.ts`: constrained WebSocket protocol, injected `SocketTransport`. `pcm.ts` handles portable resampling/base64/PCM16. Input is mono 16 kHz; output is mono 24 kHz.
- `src/browser/`: WebRTC, WebSocket, AudioContext, microphone and AudioWorklet adapters. These are the replacement boundary for React Native's native audio/WebRTC/WebSocket implementation.
- `src/core/conversation.ts`: platform-independent turn state machine with injected providers, audio, credentials and clock. `metrics.ts` is also portable.
- `src/app/api/session/route.ts` and `src/server/session.ts`: server-only key access. Mint one constrained short-lived credential per direction; return only ephemeral credentials. No audio/transcript upload to the Next.js server, database, logs, or server storage.

For React Native reuse, copy `src/providers` and `src/core`, implement the three platform interfaces (`ConversationAudio`, `RealtimeTransport`, `SocketTransport`), and replace localStorage with native storage for settings/metrics. Keep credential minting on a trusted server. The browser necessarily receives short-lived session credentials; the long-lived environment API keys must never reach it.

## Audio and modes

**Hold to talk:** holding A routes audio into the session targeting B, and vice versa. Received output is buffered while holding. On release, capture is gated before queued playback starts. Pause, End, errors, backgrounding and microphone removal gate capture and clear scheduled output. Replay passes through the same gate. Pause closes provider sessions; Resume creates fresh sessions to exclude delayed responses. Reconnect creates a new audio engine.

**Auto:** local energy VAD starts a turn with 300 ms pre-roll and ends it after 600 ms silence. The utterance is sent to both direction sessions. Gemini source language metadata selects the output direction with same-target echo disabled. OpenAI lacks source-language metadata; Auto is offered only for distinguishable scripts (for example English/Chinese), using a conservative caption-script heuristic. Pairs with the same script immediately offer the manual fallback. Ambiguous/foreign/mixed direction, interrupted output and long utterances stop automatic capture and offer Hold to talk. There is always a one-tap manual switch. No single-mic overlapping-speaker claim is made.

Both models stream continuously, sometimes before the person finishes speaking. Neither is treated like an ordinary voice assistant. The OpenAI translation protocol has no commit/response-create or per-utterance completion event. Completion therefore uses 1,100 ms output quiet and a minimum 350 ms playback echo tail. Network gaps and very late captions/audio can still make boundaries ambiguous; this requires live testing. No acoustic guarantee follows solely from automated routing tests.

## Measurement and privacy

The unlinked `/debug` page shows per-utterance timings, median/p95 grouped by provider/language pair/mode, and CSV export. `tarjimak.metrics.v1` stores up to 1,000 records on the current device. No transcripts or audio are in these records. Playback buffers live only in memory and are discarded on End/reconnect. Clear removes local measurement records.

Metrics include caption latency, end-of-speech to scheduled audio onset, actual audio sample seconds sent, direction, mode, muted flag, and outcome. Auto's sent-audio figure includes both streams. Missing observations stay null, not zero. Only completed records enter summaries; muted records are excluded from audible-latency summaries. Audio onset is the WebAudio schedule, not an external acoustic measurement. Small-sample p95 is not a validated performance result.

The first Start requires consent to third-party audio processing outside Saudi Arabia and a warning against reliance for medical, legal or emergency decisions. No account, payment, analytics or metering layer is included. The session route validates same-origin JSON requests and supported pairs and avoids caching/error-body leakage; this is not an account-based abuse-control system.

## Documentation differences and verification limits

1. OpenAI Arabic output is unavailable. This is an upstream capability gap, not a missing selector.
2. Both named translation models exist, but they use continuous translation rather than turn-commit assistant APIs.
3. Gemini's translation guide contains raw payload examples inconsistent with its schema: REST uses `bidiGenerateContentSetup`, while `liveConnectConstraints` is SDK input. Transcript config is under `setup`; translation config is under `generationConfig`. The implementation follows the current discovery schema and official SDK converters, documented in [research](docs/gemini-research.md).
4. Neither model accepts a translation system prompt for Saudi dialect tuning. Hijazi/Najdi recognition, translation adequacy, accents, noisy environments, multilingual switching and Mandarin pronunciation remain live acceptance work.
5. Desktop fixtures do not validate iOS audio unlock, physical echo suppression, Wake Lock retention, phone speaker loudness, installation, background interruption or Android/Safari permissions. Wake Lock is best effort; backgrounding pauses the session. Real iOS Safari and Android Chrome Arabic-shaping checks in the rotated upper panel are explicitly pending at the user's request after no accessible devices were found; see [device status](docs/qa/real-device-status.md).
6. Development dependency audit: seven moderate findings currently trace to the same upstream `minimatch` advisory in the lint tooling. `npm audit --omit=dev` reports zero production vulnerabilities. No forced incompatible major override was applied.

Design: a built-in imagegen concept informed the white/teal, facing-panel layout. No generated raster UI or text is shipped; text is real HTML, icons are SVG, and the PWA PNG icons are rendered from the SVG. No requested feature was removed for visual simplicity. Unsupported provider languages are hidden as required.
