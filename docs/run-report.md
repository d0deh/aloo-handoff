# Local tester-readiness run

Status: milestones A and B verified; C in progress. Nothing pushed or deployed.

## Findings
- C2 fixed: muted remote media activation and cleanup; real oscillator/WebRTC test receives audio. Removing activation reproduced zero samples and failed the test.
- C1 fixed: signed eight-hour HttpOnly/Secure/Strict tester cookie, constant-time passcode check, access attempt limit, six credential mints/IP/10min, daily credential budget (default 300), Redis REST/memory store.
- C3 fixed: three ready/idle minutes call pause; only a user action creates fresh sessions.
- S1–S11 pending milestone B; presentation pending C.

## Decisions and verification
- A (`675cc5b`): build, lint, typecheck, 59 unit tests and 10 Chromium E2E tests pass.
- A two-way conversation consumes two mint units; failed provider attempts remain counted conservatively.
- Memory counters are per process and reset on restart. Configure both Upstash variables for a shared deployment budget; store failures deny minting.
- Trust Vercel's overwritten IP header only; other hosts share one bucket until a trusted proxy adapter is supplied. No raw IPs are stored.
- Fixed same-origin validation against the incoming Host because Next's listener exposes its bind address in nextUrl; hostile origins still fail.
- Redis uses one atomic EVAL without another dependency; checked https://upstash.com/docs/redis/features/restapi and https://upstash.com/docs/redis/sdks/ts/commands/scripts/eval.
- E2E runs the production build with a nonsecret fixture passcode and empty provider keys. Run build before E2E.
- B: build, lint, typecheck, 76 unit tests and 10 browser tests pass; commit recorded after verification.
- No dependencies added. No features removed in A.

## Needs the owner
- Configure a strong TESTER_PASSCODE, provider keys, daily budget and shared Redis before external testing.
- Live provider protocol, translation quality and billing behavior remain unverified; no provider calls made.
- Real iOS Safari and Android Chrome audio, interruption, echo and rotated Arabic shaping remain pending.
