# Run and operate Aloo

The full source and automated tests work without provider keys. Trying a real conversation requires a configured translation service. To try the hosted build, the owner supplies the tester passcode separately.

## Start a clean copy

Use a GitHub account that has accepted the invitation to this private repository. Install Git and Node.js 24.x with npm. The handoff was checked on Windows with Node 24.12.0 and npm 11.6.2.

```sh
git clone https://github.com/d0deh/aloo-handoff.git
cd aloo-handoff
npm ci
npx playwright install chromium
npm run dev
```

Open `http://localhost:3000` on the same computer. Home starts in Arabic and the language switch opens the English interface. Settings lists the three services. Without a configured provider, you can inspect the screens and run the scripted conversations in the browser suite. The [illustrated tour](design.md) follows a complete example.

On a separate phone, microphone access needs a trusted HTTPS origin or device-local localhost. A laptop's plain-HTTP LAN address is a different origin. The [tester preview](https://alo-next.d0deh7.workers.dev) is ready for an authorized phone session.

## Reproduce the checks

Stop the dev server and leave port 3000 free. Run the following from the repository root in order. Playwright serves the production output made by the first command.

```sh
npm run build
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

| Command | What it does |
| --- | --- |
| `npm run build` | Regenerates icons, offline assets and theme output, then builds the production app. |
| `npm run lint` | Checks application, test and archived JavaScript in ESLint's scope. |
| `npm run typecheck` | Checks TypeScript for the app and the Cloudflare runtime. |
| `npm test` | Runs Vitest regressions on conversation logic, provider protocols, routes, host behavior and audio processing. |
| `npm run test:e2e` | Starts its own server with fixture credentials. Chromium uses controlled media and blocked external traffic. Optional evidence captures have their own flags. |
| `npm start` | Serves the existing production build. |
| `npm run live:check -- --fixture` | Runs the separate credential-free protocol harness. It writes to ignored `.live-results/reports/live-check.md` by default. The optional `--report` argument chooses a different output path. [Handoff fixture result](../fixture-check-2026-12-02.md) |

Unflagged live checks and hosted conversation tests can create billable provider sessions. The project requires explicit authorization for those runs, including the case and budget. Its persistent test ledger is separate from the hosted app's daily counters. [Project instructions](../../AGENTS.md) · [Live-check procedure](../../.agents/skills/alo-live-check/SKILL.md) · [Browser configuration](../../playwright.config.ts)

## Configure your own server

Copy `.env.example` to the ignored file `.env.local`. On PowerShell use `Copy-Item .env.example .env.local`. On macOS/Linux use `cp .env.example .env.local`. The real values stay on the server. See the [configuration table](api.md#configuration-map) for all variable names.

Set a private tester passcode. For live use, configure the key for the selected service. The app uses the Google key for Gemini translation and the optional Saudi speech request. The OpenAI key is used by GPT and GPT Voice. The ordinary per-day credential allowance defaults to 300. Both checked-in Cloudflare targets set it to 100. A two-way setup consumes two units and subsequent reconnects and replacements can consume more. Saudi speech and GPT Voice have separate limits. An allowance controls requests. It does not guarantee a currency ceiling.

The local Node process can use in-memory counters. On a supported multi-instance host configure both Upstash REST variables for shared counters. Cloudflare uses its own SQLite-backed Durable Object, which also schedules GPT Voice closure attempts. Moving the app to another host requires accounting for that host-specific lifecycle. [Limits and storage](api.md)

## Hosting and releases

| Target | Purpose |
| --- | --- |
| `alo-next` | Current preview, with its own Worker, self-binding and counter state. [Settings and build ID](https://alo-next.d0deh7.workers.dev/settings) · [Preview configuration](../../wrangler.redesign.jsonc) |
| `alo-test` | Earlier tester deployment with separate state. This is the build wrapper's default target when no target is given. [Tester site](https://alo-test.d0deh7.workers.dev) · [Configuration](../../wrangler.jsonc) |

The Cloudflare build uses the pinned OpenNext adapter. To prepare the preview artifact locally use `npm run build:cloudflare -- --target alo-next`. The wrapper excludes dotenv contents, supplies the public origin and records the Worker and config hashes. Deployment separately verifies that the artifact belongs to the selected target. The [guarded release runbook](../redesign-preview.md) covers deploy, secret provisioning and public checks. Its historical version IDs and budgets are dated evidence. Reading or cloning the GitHub repo does not grant hosting or billing access.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| GitHub shows 404 | Use the account invited by the owner and accept the private repository invitation. |
| A service is unavailable | Check the configured key and selected pair. GPT translation's six supported output languages exclude Arabic. Gemini and GPT Voice have separate capabilities. |
| The tester form reappears | The signed cookie expires after eight hours. Use the owner's current passcode. Observe any retry countdown. |
| The microphone never starts | Use HTTPS or device-local localhost. Check the browser permission and OS input. Press Start or Resume directly. |
| A connection drops | Return online and press Resume or Reconnect when offered. End releases the resources and clears the exchange. |
| Captions appear without sound | Check the translation mute control and device output route. Try replay for eligible turn-based replies. Measurements distinguishes provider audio arrival, playback onset and Saudi fallback. |
| A limit appears | Check the wait time and which service refused. Repeated starts, replacement credentials and speech requests can each use allowance. |
| The offline shell appears | It works after an earlier successful online visit. Open a network connection for translation. |
| Local and deployed build codes differ | Settings shows the Git commit present at build time. The handoff's documentation adds commits above the deployed app. Compare the runtime paths using the [revision map](source-map.md#revision-map). |

For device audio, speaker echo, installation or Saudi delivery, see the [outstanding acceptance checks](verification.md).
