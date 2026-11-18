# Goal

Put Alo on Cloudflare at a public HTTPS link the owner can send to his uncle today, and prove before handing over the link that a real conversation works through it in a real browser. Then raise the design from acceptable to good. One unattended run. Do not stop to ask questions; choose the simplest option that fits, record it in `docs/run-report.md`, keep going.

# Authorizations from the owner

- You may use the Cloudflare account that is signed in in Chrome on this PC: sign in with `wrangler login` (approve the consent screen in that Chrome session) or use the dashboard there. Use the free plan only. Create one Worker project for this app and the storage it needs. Do not touch any other project, domain, DNS zone, billing setting or account setting. Do not add a payment method or accept a paid plan. If Cloudflare asks for anything paid, stop that path and report.
- You may deploy to Cloudflare and redeploy as needed. You may push to the existing GitHub remote.
- Live Gemini traffic is authorized for this run: 30 more sessions on top of the 20 already used, enforced by the existing budget file mechanism (extend it explicitly and say so in the report; do not reset it).
- The Gemini key is in `.env.local`. Send it to Cloudflare only as an encrypted secret through wrangler's stdin. Never print it, log it, commit it, or put it in a command line that is echoed.
- The tester passcode is given in the chat message that started this run. Store it only as a Cloudflare secret and in `.env.local`. If none was given, generate a four-word passphrase and state it once in your final message, nowhere else.
- You may install Impeccable for Codex, project-scoped, from the official `pbakaus/impeccable` repo following its README. The owner accepts its external design-catalog fetching. Turn telemetry off if there is a setting. Do not use its Live mode. Do not install anything else.

# Rules

Read `AGENTS.md`, `README.md`, `DESIGN.md` and the last two sections of `docs/run-report.md` first. Replace `PLANS.md` with the milestones below. All five checks before each commit, a test for each behavior change, one commit per milestone. Read the current official Cloudflare and OpenNext docs and the Next.js docs in `node_modules/next/dist/docs/` before choosing how to deploy; do not rely on memory for any of it.

# Milestone 1: a real browser conversation, locally

The earlier live check ran from Node. The browser path (short-lived token, browser WebSocket, worklets, playback gate) has never met the real provider.

- Add a Playwright live test, excluded from the normal suites and from CI, that starts the production build with the real key, launches Chromium with a fake microphone fed from the committed speech samples, and drives the real UI: passcode, Start, hold, release, wait. Assert from the page that a source caption, a translated caption and non-silent translated audio at the playback gate all arrive, for English to Arabic and Arabic to English, in hold mode and once in Auto mode.
- Fix whatever fails, in the app, with fixture regression tests. Record timings.
- Make Gemini the default provider for new users, since the app's purpose needs Arabic and OpenAI cannot output it. Keep the switch on `/debug`. If the selected provider has no key on the server, the app must say so plainly on Home before Start instead of failing mid-conversation. Update `AGENTS.md`.

# Milestone 2: run on Cloudflare

- Get the app running on Cloudflare Workers with the adapter the current docs recommend for this Next.js version. If this Next.js version is not supported there, find the smallest change that works and explain it. Vercel stays buildable; do not break it.
- Things that will need work, verify each: Node APIs used by `src/server` (crypto, timers) under the Workers runtime; the server-only font and asset pipeline; the security headers and CSP from `next.config.ts` actually being sent; the service worker and manifest paths; `maxDuration` and other Vercel-only settings.
- Client IP: on Cloudflare trust `CF-Connecting-IP` only, in the same spirit as the existing Vercel-only rule. Other hosts keep the shared bucket.
- Rate limits and the daily budget must be shared and atomic on Cloudflare, where in-memory state is per isolate and vanishes. Implement the existing `RateLimitStore` interface on a free Cloudflare primitive that gives atomic counting (prefer a Durable Object; explain if you choose otherwise). Store failure still denies minting. Tests through the interface.
- Secrets: `GEMINI_API_KEY`, `TESTER_PASSCODE`. Plain variable: `DAILY_SESSION_BUDGET` at 100 for this test.
- Add `npm run deploy:cloudflare` and a short section in `README.md`.

# Milestone 3: deploy and prove it

- Deploy. Use the free `workers.dev` address.
- Against the deployed link, run: the header and CSP check, the passcode flow, the 401 and 429 paths, manifest installability, and the Milestone 1 live browser conversation in both directions. A deploy is not done until a translated caption and audio have come back through the public link.
- Check from the response headers and a second run that the rate limit is truly shared, not per isolate.
- Then emulate an iPhone and an Android phone in Playwright (size, touch, user agent) against the deployed link and walk the whole first-time path: open link, passcode, install screen, consent, microphone prompt, a conversation, pause, resume, end. Screenshot each step into `docs/qa/deployed/`. Fix what breaks and redeploy.
- Write `docs/tester-guide.md`: under 25 lines, in Arabic first and English second, for a non-technical person: open the link in Safari or Chrome, enter the passcode, add to the home screen, allow the microphone, how to hold and speak, what to do if it goes quiet. No passcode in the file.

# Milestone 4: design, from acceptable to good

Use Impeccable. The reviewer's notes on the current state, to address specifically:

- The wordmark is close to plain bold IBM Plex. Redraw it as real lettering where the Latin and Arabic share stroke endings, weight and rhythm, and where the two-stroke mark is built into or beside it with intent.
- The mark alone reads as a smile. Either make the "two voices" idea legible or pick the stronger of the saved alternatives. Say which and why.
- Home is a tidy form with a logo on top. It should feel like the front of a product: the two language choices are the two people, in the same two colours they have in the conversation, so Home already explains the conversation screen without words.
- The conversation screen is the product. Review it at arm's length on a 375 px screen: is the translated line unmistakably the biggest thing, is it obvious whose turn it is from across the phone, is the rotated half as comfortable as the near half, does the centre strip look designed or leftover.
- Check every state for the quality bar, not only the happy path: passcode, consent, install, offline, 404, error, paused, idle-paused, limit reached, provider not configured, `/debug`.
- Run a written critique first (`docs/brand/critique.md`, under 40 lines, blunt), then fix the top ten problems it names. Show before and after for each in `docs/qa/design-pass/`.
- Rules that still hold: tokens only in `globals.css`, AA contrast, the motion system, no gradients, glows, glass, emoji icons, decorative shadows, uppercase labels, taglines, marketing words, or text inside raster images. Arabic first.
- Redeploy after this milestone and rerun the Milestone 3 deployed checks.

# Done when

- The public link works end to end and you have seen a live translation come back through it after the final deploy.
- All five checks pass on the final commit; the commit is pushed.
- `README.md`, `AGENTS.md`, `docs/acceptance.md` are current.
- `docs/run-report.md` has a new dated section under 50 lines: the link, what was created in Cloudflare and how to delete it, live sessions used, timings, each milestone's status with commit, what broke and how it was fixed, what is still unverified on physical phones, and "Needs the owner".
- Your final chat message gives the link first, then the three steps the uncle should follow, then anything that did not work. Never claim something you did not observe.
