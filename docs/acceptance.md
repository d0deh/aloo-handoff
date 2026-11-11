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

Build, lint, strict TypeScript and unit tests pass. Browser test counts, deployment URL and final source commit are added after final verification.

Unverified device checks: iOS Safari and Android Chrome microphone permissions, user-gesture unlock, speaker/mic echo, mute/replay acoustics, Wake Lock and screen sleep, OS interruption/background behavior, installed-PWA behavior, Saudi dialects and crowded-Hajj noise. Target medians and p95 remain unmeasured with real providers.
