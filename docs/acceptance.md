# Acceptance record — 12 November 2026

This record distinguishes implementation checks from live provider and real-phone evidence. No credentials were available for live requests. Browser provider fixtures cannot establish speech translation quality.

| Requested check | Result |
|---|---|
| Arabic → English and English → Arabic in one conversation | Gemini protocol/routing implemented; live acceptance pending key. Impossible for the specified OpenAI model because Arabic output is unsupported. |
| Arabic ↔ Mandarin end to end | Gemini `zh-Hans` path implemented; live speech acceptance pending key. Same OpenAI limitation. |
| App never translates its own playback, both modes | Unit/worklet gating tests pass; browser simulated-audio checks are recorded below. Physical acoustic echo and network-delay behavior remain phone tests. |
| Pause, resume, end, replay, mute | State-machine tests pass; browser fixture checks recorded below. |
| Captions remain on correct language side | Source-direction mapping unit tested; browser fixture checks recorded below. |
| Both providers work and switch on Home | UI/protocol tested, including capability filtering. Live authenticated sessions pending both keys. |
| No API key in client bundle/network | Server keys are only accessed in the server route; boundary tests reject key echo and sanitize errors. Browser carries ephemeral session credentials by design. No real-key network check was possible. |

Build, lint, strict TypeScript and all 48 unit tests pass. All 6 Chromium browser tests pass against the local production build, using controlled microphone and Gemini WebSocket fixtures. These cover ar/en and ar/zh directions, caption sides, physical track gates during playback and replay, mute gain, pause/resume/new sessions, end/track cleanup, consent persistence, reconnect, Auto fallback and permission denial. Thirteen built client JavaScript files scanned: zero API-key variable names, OpenAI secret-key markers, or x-goog-api-key headers. This is structural/fixture evidence, not a scan with live credentials.

Screenshots: [Home](qa/home-ar-mobile.png), [Conversation fixture](qa/conversation-fixture-mobile.png).

Source commit deployed: `3b8244dda3b28b58259c30be8926ab70d01a27c1`. A later documentation-only commit may contain this completed record.

## Hosted verification

- URL: https://tarjimak.vercel.app
- Deployment: `dpl_FDJUzzEjwumP7i1bwS92BA3k7wTh`, production, READY; remote build succeeded.
- Stable alias and `/manifest.webmanifest` return 200 without authentication. Service worker registers; Arabic/English interface switch hydrates and changes direction.
- Hosted session route returns 503 `provider_not_configured` for both providers and 400 `unsupported_pair` for OpenAI Arabic; responses are `no-store, private`.
- No unexpected production page errors observed; deliberately tested 503/400 requests produce expected browser network errors. The protected deployment hostname's manifest can hit Vercel SSO/CORS; use the stable production alias above for PWA tests.
- Neither provider key is configured. No fabricated translation, latency statistics or live provider success is reported.

Unverified device checks: iOS Safari and Android Chrome microphone permissions, user-gesture unlock, speaker/mic echo, mute/replay acoustics, Wake Lock and screen sleep, OS interruption/background behavior, installed-PWA behavior, Saudi dialects and crowded-Hajj noise. Target medians and p95 remain unmeasured with real providers.

## Responsive and debug verification

Home and conversation checked at 320x568, 390x844, 844x390 and 1440x900. No horizontal overflow; all conversation controls remain accessible. The narrow debug Clear button issue was fixed and rechecked. CSV export and grouped median/p95 were validated using explicitly labeled fixtures; these are not live provider measurements. See [layout evidence](qa/layout-results.json).
