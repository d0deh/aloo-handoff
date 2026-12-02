# Where everything lives

The code is a single Next.js application. The browser runs the interface and audio adapters. The server authorizes testers, controls usage and opens the appropriate provider connection. Most project files by *count* are screenshots from systematic visual checks. For a first reading, open the app modules below and the archive indexes.

| Area | What you will find |
| --- | --- |
| [src/app](../../src/app) | UI routes, real bilingual text, participant controls, styles, fonts, metadata, offline-facing surfaces and the four API route handlers. |
| [src/core](../../src/core) | Conversation state machine, Tap rules, preferences, metrics, participant messages, speech segmentation and the user-visible version. |
| [src/providers](../../src/providers) | Language tables, portable provider protocols, events, prompt construction and audio format helpers. |
| [src/browser](../../src/browser) | Audio engine, recording and playback lifecycle, WebRTC, WebSocket, GPT Voice, Saudi speech, storage and service-worker wiring. |
| [src/server](../../src/server) | Cookie and limits, provider credential exchange, speech relay, GPT Voice call setup, input/error handling and runtime information. |
| [cloudflare](../../cloudflare) and [config](../../config) | Worker entry point, SQLite-backed counter and alarm implementation, and shared HTTP security policy. |
| [public](../../public) and [scripts](../../scripts) | Browser worklets and generated PWA files, icon and offline generators, guarded release scripts, fixture and authorized live-check harnesses. |
| [tests](../../tests) | Unit, integration, fake-microphone and local WebRTC tests, visual matrices, live harness assertions, fixtures and their provenance. |
| [docs](..) | Engineering and release records, tester guide, protocol experiments, live-browser receipts, accessibility and acceptance. The handoff adds a source-checked current reading path. |
| [docs/brand](../brand) and [docs/qa](../qa) | Identity iterations, concept boards, screens, motion examples, historical visual comparisons and checks. The [design tour](design.md) identifies the 1.2 screens. |
| [reports](../../reports) and [research_notes](../../research_notes) | Voice quality research, repository comparisons, original briefs and evidence behind design/engineering decisions. |
| [.agents/skills](../../.agents/skills) and [.impeccable](../../.impeccable) | Team working instructions, RTL and visual-review methods, live-check protocol, and the tracked design review context. |
| [package.json](../../package.json), [lockfile](../../package-lock.json), [Next config](../../next.config.ts) and [OpenNext config](../../open-next.config.ts) | Exact package versions, commands, security headers, build identifier and Cloudflare adapter selection. |
| [AGENTS](../../AGENTS.md), [PRODUCT](../../PRODUCT.md), [DESIGN](../../DESIGN.md), [development notes](../../DEVELOPMENT-NOTES.md), and [run report](../run-report.md) | What the product is for, how the team works, how visuals are specified, and what happened at successive milestones. Read historical instructions in their dated context. |

The [implementation index](implementation-index.md) accounts for the files inside each executable layer and groups the tests by behavior. The [archive map](archive-map.md) locates the separate operations workspace, recovered artwork and older tools.

## Which code should I open first?

1. Open [the Home page](../../src/app/page.tsx). Follow the selected languages through access, consent and starting the microphone.
2. Open [the conversation controller](../../src/core/conversation.ts). Follow a press, release, source caption, translated audio and cleanup. For the single-call voice path open [the GPT Voice controller](../../src/browser/gpt-live-controller.ts).
3. Open [browser audio](../../src/browser/audio.ts) alongside [the capture worklet](../../public/capture-worklet.js). This is where a spoken word becomes packets and returned samples become audible.
4. Open the relevant [API route](../../src/app/api) and follow it into [server code](../../src/server). The [API reference](api.md) explains request and response fields and when a counter changes.
5. Read an existing test covering the behavior you just traced. [Architecture](architecture.md) and the [implementation index](implementation-index.md) link features to the relevant code and tests.

## Revision map

| Reference in this handoff | Original role |
| --- | --- |
| `main` | Reading copy with the 1.2 app, documentation and curated archive. |
| `source-v1.2` · `35a623a` | The deployed app revision corresponding to the original `redesign` branch. |
| `source-default` · `abfed29` | Original repo's older default, `codex/tarjimak`. It is an ancestor of 1.2. |
| `source-main` · `cf806eb` | The original repo's branch named `main`, another ancestor of 1.2. |
| `alo-test-2026-11-13` · `e54a9cd` | Historical release tag retained from the original project. |
| `archive/layout-harness` · `b788723` | The historical work-in-progress layout harness. It diverged from `1eeaebb`. The archive branch has its own older app tree. |

The 1.2 application descends from 87 commits. Git preserves their parentage and original author metadata. To list the complete source inventory, compare only runtime files, or inspect a specific decision:

```sh
git ls-tree -r --name-only source-v1.2
git diff source-v1.2..main -- src public scripts cloudflare config package.json package-lock.json
git log --oneline source-v1.2 -- src/core/tap.ts
git show --stat archive/layout-harness
```

The separate historical [laptop setup](../../LAPTOP_SETUP.md) describes how contributors synchronized the original repository. Its remote and development branch refer to that project. The clone command for this handoff is in [Run and operate Aloo](run-and-operate.md).
