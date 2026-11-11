# Tarjimak

Next.js App Router, TypeScript and Tailwind. Two public screens; /debug is local-only measurement UI. Arabic default; English switch; RTL.

OpenAI is the default AI provider; its switch lives only on /debug. Arabic conversation pairs require Gemini. APP_NAME_AR in src/core/settings.ts is the only runtime definition of the Arabic app name. Mute affects translated playback and must use speaker icons. Real-phone Arabic rotation verification is explicitly pending; do not equate desktop fixtures with device acceptance.

Commands: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`.

Keep provider protocol code in src/providers plain TypeScript. Browser media belongs in src/browser. Never import DOM/Next.js into providers. All design tokens live in src/app/globals.css.

Never log credentials, audio or transcripts. Only ephemeral tokens reach clients. Metrics contain timings and language codes only; persist locally. Credentials stay in ignored .env.local or Vercel environment variables.

Exact requested models: gpt-realtime-translate and gemini-3.5-live-translate-preview. OpenAI cannot output Arabic, Urdu, Turkish or Bengali. Do not silently replace it. Read docs/openai-research.md and docs/gemini-research.md before protocol changes.

Capture must be gated before any translated/replayed audio plays. Clear pending output on pause/end/errors. Resume/reconnect is a fresh user action. Keep automated fixture evidence separate from real provider/phone acceptance. Commit after each milestone.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
