# Codex: review and harden GPT-Live before the uncle uses it

Repo `C:\Users\Admin\Desktop\tarjimak`, branch `redesign`. Preview Worker `alo-next` only; never touch `alo-test`.
Read AGENTS.md first. Never print, log or commit keys, passcodes, audio or transcripts.

## Context
Claude moved GPT-Live audio off the main thread (commits `be96300`, `1cf98f9`):
- the mic track goes straight into the RTCPeerConnection;
- the remote stream plays through `BrowserAudio.output`;
- capture frames are used only for the mic gate.
The user tested it and it is better. Your job is to find what is still wrong. Be harsh, and do not report "looks good" without evidence.

## Tasks (in order, stop and report if one is blocked)
1. **Critical review of `be96300`.** Read the diff in `src/browser/openai-transport.ts`, `src/browser/gpt-live-controller.ts`, `src/browser/audio.ts`, `src/core/gpt-live.ts`. List real bugs only, each with file:line and a concrete failure scenario. Check especially:
   - Pause, Resume and End: are the mic track, remote nodes and `<audio>` element all released? Can old callbacks drive a new session?
   - The mic gate: can it stay closed forever, or open while the reply is still playing (echo)?
   - Mute: does `setMuted` actually silence the direct output?
   - The 60s idle pause and the 5-min limit still fire.
   Fix confirmed bugs with tests.
2. **Billing safety on the deployed preview.** The money is real and shared with another app. Confirm from code and, if possible, Worker logs (guarded Cloudflare commands only) that the server-side close alarm ends a session at 5 min even if the tab is killed. Earlier you saw the alarm retry after End; find out why and fix it if it is a bug. Confirm the daily cap (6 starts) is enforced on the deployed Durable Object, not only locally. Do not start real sessions just to test this; one short session is allowed if there is no other way.
3. **iPhone risk.** On iOS Safari/Chrome (WebKit), playing a remote WebRTC stream through Web Audio (`createMediaStreamSource`) has a history of being silent. Research current WebKit behavior. If it is a real risk, add the smallest fallback (e.g. play the remote stream through the `<audio>` element unmuted when the Web Audio path stays silent), keeping desktop on the current path. Say clearly what you could not verify without a real iPhone.

## Done means
- `npm run build`, `lint`, `typecheck`, `test`, `test:e2e` pass in that order.
- Commit with clear messages and push `redesign`.
- Deploy to alo-next only if code changed: `npm run build:cloudflare -- --target alo-next`, then `node scripts/cloudflare-build.mjs deploy --target alo-next`, then the headers check.
- Report in under 25 lines:
  - bugs found and fixed;
  - bugs found and not fixed;
  - billing findings;
  - the iPhone verdict;
  - real OpenAI seconds used.

## Budget
- Lean tokens. Don't re-read files.
- No screenshots unless something visual changed.
- At most 1 real GPT-Live session, under 60 s.
- No new dependencies.
- If a task balloons past about 30 minutes, stop it and report.
