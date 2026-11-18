# Alo engineering and release notes

## Tests and live operations

Run the five checks from AGENTS.md. E2E runs on port 3000 with nonsecret fixture placeholders. Unit tests prohibit external fetch/sockets, Node transport fixtures use loopback, and CLI subprocess fixtures also block environment reads and all networking. Keep launchers inert on import and implementation filenames unambiguous.

Use the project [RTL audit](../.agents/skills/alo-rtl-audit/SKILL.md) for screenshot refresh and the [live check skill](../.agents/skills/alo-live-check/SKILL.md) for diagnostics, deployed receipts, and fixture generation restrictions.

## Hosting and limits

Use `npm run build:cloudflare`, `npm run preview:cloudflare` and `npm run deploy:cloudflare` only through the guarded wrapper. Raw OpenNext can embed local dotenv secrets. The wrapper hides dotenv files, clears secret build variables and verifies that the bundled environment is empty. `node scripts/cloudflare-secrets.mjs --upload` sends only the two authorized secrets via Wrangler stdin to the existing alo-test Worker. It never creates a project or prints child output. The production footprint stays on the Free plan with DAILY_SESSION_BUDGET=100, one Worker, one SQLite Durable Object, no R2/KV. Any explicitly authorized comparison preview has its own documented procedure.

Require a tester passcode in production. Store secrets in ignored .env.local or deployment environment settings. The bound SQLite Durable Object supplies shared atomic counters and fails closed when unavailable. Other shared hosts require both Redis variables. Memory fallback is local-only and resets per process. Cloudflare trusts CF-Connecting-IP only after validating its runtime and binding. Vercel keeps its own trusted header. Unknown hosts share one bucket. An initial conversation consumes two credential units; a replacement for one direction consumes one. Per-IP access checks precede the global 60/hour bucket. Authenticate session requests before consuming their body.

Keep the six-asset offline allowlist. Never cache API, audio, transcripts or live pages. Do not skipWaiting, claim or reload while updating during a conversation. Public pages are Home, Privacy and Terms. Debug and private UI states remain noindex. CSP retains exact browser endpoints and the documented static Next inline-bootstrap exception.

## Settings and provider behavior

APP_NAME_AR and APP_NAME_EN in src/core/settings.ts are the runtime name constants. Keep one-time migration and completion markers so clearing data never resurrects old records. The cookie rename requires one sign-in. Preserve existing folder, Git and hosting names and historical QA exceptions in [rename notes](rename-notes.md).

Fresh users default to Gemini, Arabic/English and Hold. Honor saved explicit provider choices. Provider and speaking mode are selected on `/settings`. The `/debug` page shows measurements. Home reads server availability booleans and blocks Start for an unconfigured selection. Use the exact models gpt-realtime-translate and gemini-3.5-live-translate-preview. OpenAI cannot output Arabic, Urdu, Turkish or Bengali. Read both provider research files and current official docs before protocol changes. Every panel uses that participant's language through src/core/panel-copy.ts.

## Audio and interaction

- Gate capture before translated or replayed playback. Clear pending output on pause, end or errors. Resume and Reconnect create fresh sessions only after user action. Pause releases microphone tracks and capture nodes. Resume must start unlock and acquisition synchronously on the tap before minting.
- Hold accepts a press during playback or its guard: gate capture, synchronously stop/clear playback, retire used connections, close the old local turn, then capture. Keep the untouched opposite connection. Reusing a spoken direction mints one fresh credential on the first voiced frame; quiet taps do not mint. Buffer at least 300 ms of onset and all input during setup, bounded to 10.5 seconds with a 10-second setup deadline. Provider identity and controller epoch reject stale callbacks.
- Hold exposes readiness 350 ms after playback drain without falsely declaring provider completion. Until the next press or final completion, any late continuation still belongs to that exchange. Auto retains provider completion or the three-second Gemini quiet fallback, followed by an 800 ms quarantine; OpenAI uses 2.5 seconds of quiet. Later input/output invalidates stale completion. Reject pre-voice output and leading exact-zero PCM; the response deadline starts after buffered input can be sent. Quiet fallback is heuristic, not proof of provider completion.
- Preserve the 250 ms Hold release tail, partial buffer flush, silent cancellation, completion and no-output guards, idle pause and interruption handling. Keep the independent ten-minute screen-interaction deadline despite VAD/provider events and pause after five empty Auto turns. Native hosts recordInteraction only for user input. Resume resets both guards.
- Browser OpenAI needs the muted media activation element. Portable PCM socket mode requires a host socket that supports authorization headers.
- Gemini endInput gates capture, sends 1.6 s of paced synthetic PCM and then audioStreamEnd in both modes. The verified 1.5 s candidate motivated the extra 100 ms. Cancel the tail and deferred output through finishTurn on completion or cancellation. Never keep the mic active for padding. Discard terminal exact-zero PCM, retain bounded interior pauses and quiet nonzero samples, and preserve replay pauses. Count all actual synthetic PCM sent including partial tails. See [measurements](polish-tail.md).
- Access, consent and install use native modals and close offline. Offline retains the route, pauses active audio, and exposes the paused conversation once online. Resume remains explicit. A failed conversation retains Reconnect. End restores focus to Start.

## Design and motion

The older Call and answer identity, IBM Plex and blue/cream theme are documented at [the end of the polish release](run-report.md) and in the Git history. The redesign brief supersedes those identity rules. Keep a single token source in src/app/globals.css, shared brand geometry in scripts/brand-art.mjs, upright bilingual lettering, no logo in conversation and no generated raster UI or raster text. Keep locale-specific font handling and system fallback for Hindi, Bengali and Chinese. Derive manifest/Apple metadata and icon exports from CSS tokens. Preserve install dismissal/standalone behavior and safe areas including the rotated panel.

Use one active animation frame loop and reused sample buffers. Voice response follows actual post-gate microphone/playback levels. Animate transform and opacity without fading text legibility, delaying audio or adding decorative idle loops. Keep reduced motion functional with stepped stationary levels. The historical polish used 90/220/640 ms and two curves, paired waiting strokes, a one-shot launch and noninteractive-only native snapshots. These visual details yield to the approved redesign while their capture, activation and accessibility constraints stay in effect.

`tests/motion.spec.ts` compares same-event capture and sample-clock continuity against archived pre-motion evidence. UPDATE_MOTION=1 deliberately refreshes timing receipts and three silent screen recordings. Watch them before committing. Real-device rotated Arabic, native installation and acoustic verification remain pending. See [motion evidence](qa/motion/README.md).

Impeccable uses the project-local cache through process-only IMPECCABLE_HOME, telemetry off, and ordinary browser review without the Live overlay. DEPLOY authorized the official pack and catalog requests after [the historical skip](skill-review.md). Superpowers remains uninstalled. Use a reference concept before major visual implementation. See [setup](impeccable-setup.md).
