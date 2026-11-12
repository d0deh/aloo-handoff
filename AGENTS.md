# Alo

Next.js App Router and TypeScript. Home/conversation, `/debug` measurements/provider selection and bilingual `/privacy`/`/terms`. Arabic default; English switch. Debug is publicly reachable but reads only the current browser's local metrics.

## Commands

- `npm ci`, `npm run dev` for local development.
- `npm run build`, `npm run lint`, `npm run typecheck`, `npm test` for checks.
- Build first, then `npm run test:e2e`; it starts a production server on port 3000 with nonsecret fixture-only provider placeholders and blocked external traffic.
- Screenshots in `docs/qa/overhaul` are preserved on normal test runs. Set `UPDATE_QA=1` to refresh, inspect every changed image, then unset it.
- `npm run assets` regenerates token-derived icons/theme/offline assets; prebuild/predev run it automatically.
- `npm run live:check -- --fixture` is the safe harness command. It bypasses environment/key reads and network; optional `--report path` supports isolated test artifacts.
- The unflagged `npm run live:check` reads `.env.local` and may incur provider charges. Run it only with explicit authorization for live traffic. Never infer authorization from a key's presence. A prior import collision caused unintended calls; see docs/live-check-incident.md.
- The LIVE_FIX task has an explicitly authorized, persistent 50-session Gemini budget (DEPLOY explicitly added 30 to the 20 already used) in `docs/live-fix-budget.json`. Never reset/delete it to gain calls. Its exclusive lease prevents overlapping commands; failed credential attempts consume budget. Use `npm run live:check -- --diagnostic baseline-1 --source en --target ar` for exactly one diagnostic attempt. Do not automatically retry live failures.
- `powershell -File scripts/generate-speech.ps1` regenerates speech/manifest and restores fallback entries on this English-only PC; do not use it to overwrite the current live-generated fixture selection unintentionally. Check actual spokenLanguage/fallback before claiming Arabic/Mandarin input evidence.
- `powershell -File scripts/generate-long-speech.ps1` reproduces only the 6–8 second English experiment fixture. LIVE_FIX explicitly permits saving short translated Arabic/Mandarin WAV fixtures and their sample sentences; this exception is limited to `tests/fixtures/speech/`, with provenance in its manifest. Ordinary conversation audio/transcripts still must never be persisted.
- Unit tests block external fetch/socket connections; Node transport fixtures use loopback. CLI subprocess tests also block env/key reads and all networking. Keep the launcher import inert and implementation filenames unambiguous.
- `node scripts/live-browser.mjs --live [--case en-ar-hold|ar-en-hold|en-ar-auto] [--url https://your-worker.workers.dev]` explicitly runs real browser/provider checks from the repository root, outside CI, against a production build. Normal suites exclude these tests. It reserves two budget units before each session request; no automatic retry. Only fixed metadata/timings are saved, never traces, credentials, ordinary captions or audio. The native fake microphone uses committed speech fixtures.
- Run all five checks before finishing changes. Commit after each requested milestone.

## Boundaries

Keep `src/providers` and `src/core` plain portable TypeScript, free of DOM, React, Next.js and Node imports. Browser media belongs in `src/browser`; access, limits and key handling in `src/server`/API routes. UI components live in `src/app`.

Use Impeccable for visual work and Superpowers for planning, test-first work and debugging when approved and installed; AGENTS.md wins every conflict. Both official packs were reviewed and skipped under this run's no-data-sending/no-global-settings rule; see `docs/skill-review.md`. Continue without them, using these project rules. Generate a reference concept before major visual implementation.

Follow `DESIGN.md` and the Call and answer identity. Shared path geometry lives in `scripts/brand-art.mjs`; `Brand` and the export script reuse it. Keep wordmark scripts paired and upright; no logo in conversation. CSS tokens (palette, five type sizes, spacing, radius, stroke, motion) live only in `src/app/globals.css`. Use logical properties. Self-host IBM Plex Sans/Arabic; retain font license. Arabic/Urdu line height 1.7, Latin 1.5; system fallback for Hindi/Bengali/Chinese. Do not ship generated raster UI or text. Every panel uses that participant's language via `src/core/panel-copy.ts`.

Motion uses the shared 90/220/640 ms tokens and two easing curves: paired greeting strokes on press, small state movement and a one-shot launch. Keep text fully opaque; native snapshots cover only noninteractive shell headings, never controls/conversation. Keep input/audio work synchronous before visual transitions. Voice uses actual post-gate microphone/playback samples, one active RAF, reused analyser buffers and transform/opacity only; no decorative idle loop. Reduced motion removes transitions and uses stationary stepped level bars. `tests/motion.spec.ts` compares same-event capture and audio-clock continuity with the archived pre-motion baseline. `UPDATE_MOTION=1` explicitly refreshes timing receipts and three silent screen recordings; watch them before committing. Never confuse sample-clock/scheduling evidence with acoustic or physical-phone verification.

`APP_NAME_AR` / `APP_NAME_EN` in `src/core/settings.ts` are the single runtime name definitions. Keep the one-time local-storage migration and completion markers; clearing data must never resurrect old records. Cookie rename requires one sign-in. Existing folder/Git/hosting names and historical QA are intentional exceptions, documented in `docs/rename-notes.md`. Provider switch lives only on `/debug`; fresh users default to Gemini, Arabic/English and Hold. Preserve explicit saved provider choices. Home reads only server availability booleans and blocks Start until the selected provider is configured. Exact models: `gpt-realtime-translate`, `gemini-3.5-live-translate-preview`. OpenAI cannot output Arabic/Urdu/Turkish/Bengali: never silently substitute a model. Read both provider research files and current official docs before protocol changes.

Never log credentials, audio or transcripts. Only ephemeral provider credentials reach clients. Metrics contain timings and language codes only, persisted locally. Secrets belong in ignored `.env.local` or deployment environment settings. Production requires a tester passcode. Shared deployments need both Redis variables; the memory fallback resets and is per process. A conversation consumes two credential-budget units. Access attempts are capped globally at 60/hour after the per-IP check. Authenticate session requests before consuming the body.

Gate capture before translated/replayed playback. Clear pending output on pause/end/errors. Resume and reconnect create fresh sessions only after user action. Preserve 250 ms release tail, partial-buffer flush, silent cancellation, completion guard, idle pause and interruption handling. Keep the separate ten-minute screen-interaction deadline independent of VAD/provider events, and pause after five empty Auto turns. Browser Pause releases microphone tracks/capture nodes; Resume must start unlock and acquisition synchronously from its tap before minting. Native hosts must call recordInteraction only for user input; Resume resets both guards. Browser OpenAI needs the muted media activation element. Portable PCM socket mode requires a host socket that supports authorization headers.

Gemini endInput sends a bounded two-second synthetic PCM tail after capture is gated, then audioStreamEnd. Cancel that tail and deferred output through finishTurn on every completed/cancelled turn; never keep microphone capture active to supply padding. Gemini can send continuous exact-zero PCM; do not count it as speech or completion. Preserve bounded interior pauses and quiet nonzero samples, discard terminal zero runs, and preserve original pause durations for replay. Sent-audio metrics include actual synthetic PCM, including partially cancelled tails.

Manifest/Apple metadata and icons derive from CSS tokens through the asset scripts. Offline caching is an explicit six-asset allowlist; never cache API, audio, transcripts or live pages. Do not skipWaiting/claim/reload for updates during a conversation. Keep phone install dismissal/standalone behavior and safe areas, including the rotated panel. Public pages are Home/privacy/terms; debug and private UI states remain noindex. CSP uses exact browser endpoints, with a documented static Next inline-bootstrap exception.

Automated provider fixtures and desktop Chromium do not establish live provider quality or real-device acceptance. Real-phone rotated Arabic verification remains explicitly pending. Keep README, acceptance and run-report aligned with actual evidence.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
