# Tarjimak

Next.js App Router, TypeScript and Tailwind. Two public screens; /debug is local-only measurement UI. Arabic default; English switch; RTL.

Commands: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`.

Keep provider protocol code in src/providers plain TypeScript. Browser media belongs in src/browser. Never import DOM/Next.js into providers. All design tokens live in src/app/globals.css.

Never log credentials, audio or transcripts. Only ephemeral tokens reach clients. Metrics contain timings and language codes only; persist locally. Credentials stay in ignored .env.local or Vercel environment variables.

Exact requested models: gpt-realtime-translate and gemini-3.5-live-translate-preview. OpenAI cannot output Arabic, Urdu, Turkish or Bengali. Do not silently replace it. Read docs/provider-research.md before protocol changes.

Capture must be gated before any translated/replayed audio plays. Clear pending output on pause/end/errors. Resume/reconnect is a fresh user action. Keep automated fixture evidence separate from real provider/phone acceptance. Commit after each milestone.
