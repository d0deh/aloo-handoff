# Aloo / ألوو

Next.js App Router and TypeScript. Home and Conversation are Arabic-first with an English switch. /settings holds the provider (Gemini, GPT, GPT Voice), Tap/Auto, Arabic voice and per-device timing choices (`src/core/tuning.ts`; defaults are the shipped values, each choice validated and saved on its own) and shows the version (`src/core/version.ts`, raised by 0.1 per preview deploy). /debug reads browser-local measurements. /privacy and /terms are bilingual.

## Commands

- `npm ci`, `npm run dev`, `npm run assets`.
- Before every requested milestone commit run `npm run build`, `npm run lint`, `npm run typecheck`, `npm test` and `npm run test:e2e`, in that order. E2E runs the production build on port 3000 with fixture-only credentials and blocked external traffic.
- `npm run live:check -- --fixture` is safe without credentials or network. Any real provider call requires explicit authorization. Follow [alo-live-check](.agents/skills/alo-live-check/SKILL.md).
- Use guarded Cloudflare commands only. See [release and architecture notes](docs/engineering.md) for deploy, settings, motion and security details.
- Deployed layout review uses `playwright.layout-review.config.ts` with `LAYOUT_REVIEW=before|after` and a unique `SELF_REVIEW_RUN_ID`. Its API/provider responses are fixtures; require complete current-run manifests and visual inspection. Layout and self-review captures default to `.live-results/qa/`. Set `TRACK_EVIDENCE=1` for tracked captures. See [alo-rtl-audit](.agents/skills/alo-rtl-audit/SKILL.md) for coverage and commands.

## Boundaries

- Keep `src/core` and `src/providers` portable TypeScript without DOM, React, Next.js or Node imports. Browser media lives in `src/browser`, the UI in `src/app`, and credentials/access/limits in server code.
- Never print, log, or commit keys, passcodes, audio or ordinary transcripts. Only ephemeral provider credentials reach clients. Local metrics contain timings and language codes.
- Authenticate session requests before reading the body. Keep shared atomic access and credential limits. Server availability exposes only booleans. Avoid insecure fallback or implicit provider/model changes.
- Cache only the explicit offline asset allowlist. Keep private UI and Debug noindex, and provider connections restricted to the exact CSP endpoints.
- Keep language name and direction per participant, including in the rotated half. Use [alo-rtl-audit](.agents/skills/alo-rtl-audit/SKILL.md) when touching layout, locale or panel copy.
- Upright is the default conversation layout; face-to-face is a separate device preference. View changes preserve the controller and held pointer. Exchange history stays in active conversation memory, survives explicit recovery, and clears on End; never put it in metrics, storage or logs.
- Follow [DESIGN.md](DESIGN.md), [alo-design-review](.agents/skills/alo-design-review/SKILL.md) and project-local [Impeccable](.agents/skills/impeccable/SKILL.md). Design uses a dark/light token system, IBM Plex Sans/Arabic, solid voice fills and the two-half-disc identity. Telemetry is off. [Setup](docs/impeccable-setup.md)

## Audio invariants

- Gate capture before playback/replay. Flush the first pending packet before classifying a short Hold as silent; measure the 250ms tail from release and guard asynchronous flushes by turn identity. Preserve the Hold release and partial flush, Gemini silence tail (fixed 1.6s by default; Settings may choose the adaptive 1-3s tail), quiet and no-output guards, interruption cleanup, empty-Auto pause and independent interaction timeout.
- A press under 800ms latches until a second tap, 2.5s without words and above-floor energy (4s when the words end mid-sentence; both default values a tester may change in Settings), 6s without words after speech, 7s without speech, or 30s. The latch uses provider source words and a rolling RMS floor and ends through Hold release. Longer presses release on lift.
- A deliberate Hold press may interrupt playback. Stop and clear output before capture; retire used connections so old callbacks cannot own the next turn. Buffer captured input during singleton setup and charge each actual credential. Auto retains its separate late-output guard.
- Pause and End release capture and sockets. Resume and Reconnect require a user action. Unlock and acquire synchronously on that tap before minting. Offline recovery keeps the paused conversation, and End returns focus.
- Validate with [acceptance](docs/acceptance.md) and [run reports](docs/run-report.md). Keep browser fixtures, live provider results and real-phone evidence distinct.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
