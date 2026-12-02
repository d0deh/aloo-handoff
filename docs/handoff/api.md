# API, data and operating limits

Aloo has four application API routes. They serve the app on the same origin. The server admits testers, limits usage, and holds the permanent provider keys. Most speech travels directly between the phone and the selected provider. The exception is the optional Saudi reading of a Gemini Arabic translation. Its translated sentence and resulting audio pass through Aloo’s server. The [architecture walkthrough](architecture.md) describes how the phone uses each service.

## Application endpoints

The field names below are those used by version 1.2. A credential is an object containing `token`, `target` and `expiresAt`, expressed in milliseconds since the Unix epoch. An SDP offer or answer is the text WebRTC uses to negotiate a media connection. Tokens and SDP are temporary session material.

| Method and path | Input | Success |
| --- | --- | --- |
| `GET /api/access` | Browser's tester cookie, if present | Returns `access` and boolean `providers` entries for `gemini`, `openai` and `gpt-live`. A missing or expired cookie with a configured passcode yields HTTP 200 with `access: false`. Missing production tester configuration yields 503. |
| `POST /api/access` | JSON object containing a string `passcode` | Returns `{"access":true}` and sets the signed tester cookie for eight hours. An incorrect code returns 401. The call spends an access attempt before reading the body. |
| `POST /api/session` | `provider` set to `gemini` or `openai`, distinct supported language codes `a` and `b`, optional source `side` of `a` or `b` | Omitting `side` returns two credentials, `toB` targeting B’s language and `toA` targeting A’s language. Requesting source side `a` returns only `toB`, and side `b` returns only `toA`. The request must pass tester access and quota checks. |
| `POST /api/arabic-voice` | Exactly one JSON field, `text`, containing translated Arabic, up to 600 UTF-16 code units after stripping angle brackets and trimming | Streams mono, 24 kHz PCM16 as `audio/pcm;rate=24000`. The route waits for the first valid decoded audio chunk before returning a successful stream. A later stream failure can end a response that has already started. |
| `POST /api/gpt-live` | Distinct language codes `a`, `b`, WebRTC offer `sdp` and optional `voice` of `gleam` or `marin` | Returns a JSON object containing only the answer `sdp`. The browser sets it on its peer and waits for the provider’s `session.started` event. Session ID, permanent key and upstream response details stay on the server. |

[Access](../../src/app/api/access/route.ts) · [Directional credentials](../../src/app/api/session/route.ts) · [Saudi speech](../../src/app/api/arabic-voice/route.ts) · [GPT Voice](../../src/app/api/gpt-live/route.ts)

For example, an English guest speaking to an Arabic listener is side B if Home still shows A = Arabic and B = English. When that direction needs a replacement, the browser can submit the following to the session route. The response field is `toA`, targeting Arabic.

```json
{"provider":"gemini","a":"ar","b":"en","side":"b"}
```

The HTTP helpers compare the browser’s Origin to the request protocol and Host, reject cross-site fetches, and require JSON for POST. All three provider routes check tester access before parsing their JSON bodies. Body sizes are bounded while reading the stream, independently of a claimed Content-Length. The limits are 1,024 bytes for access and directional credentials, 4,096 for Arabic text and 65,536 for GPT Voice. The separate SDP field limit is 64,000 characters and its first characters must be `v=0`. API responses use private/no-store headers. [HTTP handling](../../src/server/http.ts) · [Pair validation](../../src/server/session.ts) · [SDP validation](../../src/server/gpt-live.ts)

## What the server requests from providers

| Path selected by the app | Upstream operations encoded in this build |
| --- | --- |
| Gemini translation | The server posts to Google’s `/v1beta/auth_tokens`. Each token permits one use with a one-minute window for starting a new connection and a 30-minute token expiry. Constraints include `models/gemini-3.5-live-translate-preview`, one target language, audio responses and both transcription streams. The phone opens Google’s constrained bidirectional WebSocket and sends matching setup. |
| GPT translation | The server posts to OpenAI’s `/v1/realtime/translations/client_secrets` for a 60-second client secret constrained to `gpt-realtime-translate`, source transcription `gpt-realtime-whisper`, near-field noise reduction and one target language. It uses a random, hashed safety identifier shared by that request’s pair. The browser exchanges SDP at OpenAI’s `/v1/realtime/translations/calls` using the temporary secret. |
| Saudi voice for translated Arabic | The server posts the translated text to Google’s `/v1beta/interactions` with `gemini-3.1-flash-tts-preview`, voice `Sulafat`, Saudi Riyadh reading instructions, streaming and `store: false`. It validates streamed audio events before forwarding raw PCM. First audio has a 3.5-second server deadline and the upstream request an 18-second timeout. Output is capped at 45 seconds per request. |
| GPT Voice | The server posts to OpenAI’s `/v1/live/sessions` with `gpt-live-1`, translation-only instructions, selected voice, WebRTC transport and `store: false`. It validates the returned ID and SDP. On Cloudflare it registers a close deadline before returning the answer. The app counts delegation requests locally and provides no delegation tool implementation. |

These are the contracts the checked-in code expects. Running the local fixture suite exercises their shapes. Upstream entitlement, ongoing model availability and billing are separate operator checks. [Directional mints](../../src/server/session.ts) · [Gemini setup](../../src/providers/gemini-instruction.ts) · [Arabic TTS](../../src/server/arabic-speech.ts) · [GPT Voice](../../src/server/gpt-live.ts) · [Browser transport](../../src/browser/openai-transport.ts)

## Authentication, limits and failures

The production passcode is required. On success the server signs an expiry with an HMAC derived from that passcode and sets `__Host-alo-access` with Secure, HttpOnly, SameSite=Strict and Path=/. Rotating the passcode invalidates outstanding cookies. A development server with no passcode configured can pass its access check. An explicit passcode submission still requires one to be configured. Permanent provider keys are read server-side. Credentialed upstream requests use manual redirect handling and public errors use short codes. [Access policy](../../src/server/access.ts) · [HTTP errors](../../src/server/http.ts)

| Operation | Coded allowance | What exhaustion means |
| --- | --- | --- |
| Tester access submission | 6 per IP bucket per 10 minutes, then 60 globally per hour | 429. Per-IP check runs first. Rejected guesses beyond that IP’s allowance do not spend the global allowance. Retry hints are ten minutes or one hour, respectively. |
| Directional translation credentials | 60 units per IP bucket per 10 minutes plus `DAILY_SESSION_BUDGET` globally per UTC day | Opening a pair consumes two. Replacing one direction consumes one. IP exhaustion gives 429 with remaining seconds. Daily exhaustion gives 503. Reserved units remain charged when the provider fails. |
| Saudi speech request | 12 per IP bucket per 10 minutes, 3 globally per minute, 10 globally per UTC day | 429. Minute and UTC-day limits use separate codes. A daily-limit response records the UTC day on the client so future Arabic turns can use Live voice immediately. |
| GPT Voice start | Checks the same IP mint counter with a threshold of 30 units per 10 minutes, then its own 6 starts globally per UTC day | 429. The client bounds each session at five minutes and pauses after one minute of input inactivity. Provider-side close scheduling is implemented on Cloudflare. |

The normal credential budget defaults to 300 units if no override is present. The checked-in Cloudflare Worker configurations set it to 100. A single pair can consume more than two across a conversation as directions are replaced. An API check that succeeds before a later bucket or upstream call fails can still increment its own counter. Use actual provider billing records to determine charges. [Counter implementation](../../src/server/access.ts) · [GPT Voice limit](../../src/server/gpt-live.ts) · [Preview configuration](../../wrangler.redesign.jsonc)

Cloudflare resolves its bound `ALO_LIMITS` namespace and uses a singleton named `alo-limits` for the current deployment. A SQLite transaction prunes expired buckets, checks the amount and writes the increment. It trusts the Cloudflare client IP header only with the expected runtime binding. Vercel uses its platform IP header. Other hosts share a fallback bucket. The app hashes the chosen IP value before creating the counter key. Outside Cloudflare, configuring both Upstash variables selects Redis with an atomic operation. Otherwise counters live in one process and reset when it restarts. Shared-store failures deny the operation. [Store selection](../../src/server/access.ts) · [Worker binding](../../src/server/cloudflare.ts) · [SQLite storage](../../cloudflare/rate-limit.ts)

GPT Voice also writes an upstream session ID and deadline to the Cloudflare object. At the deadline, an alarm attaches a control WebSocket, sends a close request and waits for acknowledgement. A missing session is removed. Other failures normally retry after one minute, up to the deadline’s 15-minute retry window. Client End requests closure as well. A hosted alarm firing, provider acknowledgement and final billable duration are distinct observations. On another host, the Cloudflare scheduler is absent. [Alarm implementation](../../cloudflare/rate-limit.ts) · [Client close](../../src/browser/openai-transport.ts)

| Response or symptom | Meaning for a tester or operator |
| --- | --- |
| 400, 403, 413, 415 | Invalid pair or body, origin failed, body too large or unsupported content type. The client must correct the request. |
| 401 | Incorrect tester passcode on the access route, or missing/expired access on a protected route. Return to the tester gate. |
| 429 | A local limit has a retry interval. Some upstream speech-quota responses also map to 429. Use the error code to distinguish them. |
| 502, 503, 504 | Possible causes include upstream permission or availability, missing config, unavailable counter storage, exhausted daily credential budget, unsupported upstream response or a speech first-audio timeout. Inspect the short code and the corresponding route. |
| Audio stops after a successful HTTP response | A later transport disconnect, playback block, interruption or stream error can occur after setup. The conversation's local recovery state carries that information. |

[Error serialization](../../src/server/http.ts) · [Localized messages](../../src/core/messages.ts) · [Saudi speech failure codes](../../src/core/speech-failure.ts)

## What is stored where

| Location | Contents and lifetime |
| --- | --- |
| Active browser memory | Microphone frames, captions, a conversation thread, pending translated audio, most recent replayable reply on turn-based paths, and temporary provider credentials or negotiated call state. End releases audio resources and clears the conversation. A new session starts with a fresh thread. |
| Browser local storage | Provider, selected languages and speaking mode, layout, theme, UI locale, consent choices, install dismissal, Arabic voice, timing and sound preferences, local Saudi quota-day marker, and up to 1,000 turn-based measurement records. Earlier Tarjimak storage keys migrate once. Clearing a migrated value does not restore its old copy. |
| Measurements | Timestamp, provider, language pair and direction, mode, outcome, mute state, sent duration and latency observations. Where available, records also identify the playback voice and a Saudi speech failure category. Measurements exports a local CSV and lets the user clear the records. GPT Voice uses separate session logic and produces no ordinary per-turn metric rows in this build. |
| Browser cookie | The signed eight-hour tester access cookie. It contains an expiry and signature. Browser JavaScript cannot read it. |
| App host | Provider keys and tester configuration, hashed-IP/global/date counters, plus the GPT Voice close record on Cloudflare. The Saudi route processes translated text and returns audio as a stream. Ordinary conversation audio and transcripts have no durable application store. |
| Provider | The selected service processes voice and returns captions and audio. Saudi speech adds a separate Google request for translated Arabic text. The app's consent/privacy screens describe external processing and potential provider retention. Sending `store: false` on the routes that support it expresses an API setting, not an end-to-end retention guarantee. |
| Installed/offline app | The service worker explicitly caches the offline HTML, CSS and JS, the brand SVG and two offline font files. An offline navigation can show that shell after a successful online install. A live conversation requires connectivity. API, active page content, transcripts and audio are excluded. Worker updates wait for older clients to close. |

[Browser storage](../../src/browser/storage.ts) · [Measurement schema](../../src/core/metrics.ts) · [Privacy screen](../../src/app/privacy/page.tsx) · [Offline worker](../../public/sw.js) · [Security headers](../../config/security-headers.mjs)

## Configuration map

| Name | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Runtime secret for Gemini translation credentials and the optional Saudi speech request. |
| `OPENAI_API_KEY` | Runtime secret for GPT translation credentials and GPT Voice setup and scheduled closure. |
| `TESTER_PASSCODE` | Runtime secret for the tester gate and access-cookie signatures. |
| `DAILY_SESSION_BUDGET` | Non-negative integer allowance for ordinary directional credentials, per UTC day. Saudi and GPT Voice use their own coded limits. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Optional shared counter storage on other hosts. Both must be configured to select Redis. |
| `DEPLOYMENT_PLATFORM`, `ALO_LIMITS` | Cloudflare runtime marker and private Durable Object binding. Both must be correct for the Cloudflare store. |
| `SITE_URL` | Optional canonical origin used by site metadata. Separate from credentials and access. |

The example environment file contains field names and a default budget. Keep real values in ignored local configuration or the host’s secret store. The guarded Cloudflare build wrapper excludes local dotenv secrets from the bundle. Its uploader verifies the target Worker before reading local secrets and treats the tester and preview targets differently. A cloned repository can run the offline fixture suite without configuring or contacting a provider. [Environment example](../../.env.example) · [Build wrapper](../../scripts/cloudflare-build.mjs) · [Secret uploader](../../scripts/cloudflare-secrets.mjs) · [Project commands](../../AGENTS.md)
