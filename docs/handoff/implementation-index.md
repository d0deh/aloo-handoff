# Implementation index

Use this index to find the file that owns a behavior, then jump to its tests. For example, a microphone button that stops too soon leads to the Tap detector in **Conversation rules**. Missing translated sound leads to the scheduler in **Browser audio and networking**. A refused new session leads to the endpoint and its server services.

The paths below cover the application, build and operations tools, public assets, and automated test tree of the version 1.2 source snapshot (`35a623a`). All links open files in this repository.

## Screens and routes

The App Router lives in `src/app/`. The conversation replaces Home on the same URL. Settings, measurements and legal documents have their own routes.

| Responsibility | Files |
| --- | --- |
| Home and session entry. Loads preferences and access status, opens consent and passcode dialogs, chooses the controller, starts or reconnects, and returns Home on End. | [page.tsx](../../src/app/page.tsx) |
| Shared document structure, bundled fonts and metadata. A script applies stored locale and theme before the first paint. | [layout.tsx](../../src/app/layout.tsx) · [preferences-script.ts](../../src/app/preferences-script.ts) |
| Browser shell around all routes. Handles lost network, embedded browsers, offline retry and service-worker registration. | [app-shell.tsx](../../src/app/app-shell.tsx) |
| Keyboard and pointer conversation controls, upright and table layouts, thread, listener reader, meters and recovery messages. | [conversation-view.tsx](../../src/app/conversation-view.tsx) |
| Passcode form, language picker and mobile install instructions. Each owns its focus, pending and dismissal behavior. | [access-form.tsx](../../src/app/access-form.tsx) · [language-picker.tsx](../../src/app/language-picker.tsx) · [install-control.tsx](../../src/app/install-control.tsx) |
| UI language and document direction, and the System/Dark/Light theme controls. | [locale.tsx](../../src/app/locale.tsx) · [theme-control.tsx](../../src/app/theme-control.tsx) |
| Shared symbol and wordmark component, and directional and nondirectional SVG interface icons. | [brand.tsx](../../src/app/brand.tsx) · [ui.tsx](../../src/app/ui.tsx) |
| Global color, spacing and type tokens and Home rules, shell and auxiliary screen styles, and conversation-specific layout. | [globals.css](../../src/app/globals.css) · [shell.css](../../src/app/shell.css) · [conversation.css](../../src/app/conversation.css) |
| Settings controls for provider, mode, timing, Arabic voice and sound. The route layout supplies server-rendered metadata. | [settings/page.tsx](../../src/app/settings/page.tsx) · [settings/layout.tsx](../../src/app/settings/layout.tsx) |
| Measurements screen for local timing rows, summaries, export and clear. The route layout supplies metadata. | [debug/page.tsx](../../src/app/debug/page.tsx) · [debug/layout.tsx](../../src/app/debug/layout.tsx) |
| Bilingual privacy and terms documents and the metadata layouts for those two routes. | [privacy/page.tsx](../../src/app/privacy/page.tsx) · [privacy/layout.tsx](../../src/app/privacy/layout.tsx) · [terms/page.tsx](../../src/app/terms/page.tsx) · [terms/layout.tsx](../../src/app/terms/layout.tsx) |
| Loading announcement, recoverable application error and missing-page screens. | [loading.tsx](../../src/app/loading.tsx) · [error.tsx](../../src/app/error.tsx) · [not-found.tsx](../../src/app/not-found.tsx) |
| Localized page titles, descriptions and route visibility policy. Client hooks synchronize them with the current screen. | [metadata-copy.ts](../../src/app/metadata-copy.ts) · [page-metadata.ts](../../src/app/page-metadata.ts) |
| Installation manifest, search crawler rules and sitemap. | [manifest.ts](../../src/app/manifest.ts) · [robots.ts](../../src/app/robots.ts) · [sitemap.ts](../../src/app/sitemap.ts) |
| Bundled Latin type at 400, 500 and 600, bundled Arabic type at the same weights, and the font license. | [fonts/IBMPlexSans-400.woff2](../../src/app/fonts/IBMPlexSans-400.woff2) · [fonts/IBMPlexSans-500.woff2](../../src/app/fonts/IBMPlexSans-500.woff2) · [fonts/IBMPlexSans-600.woff2](../../src/app/fonts/IBMPlexSans-600.woff2) · [fonts/IBMPlexSansArabic-400.woff2](../../src/app/fonts/IBMPlexSansArabic-400.woff2) · [fonts/IBMPlexSansArabic-500.woff2](../../src/app/fonts/IBMPlexSansArabic-500.woff2) · [fonts/IBMPlexSansArabic-600.woff2](../../src/app/fonts/IBMPlexSansArabic-600.woff2) · [fonts/IBMPlex-OFL.txt](../../src/app/fonts/IBMPlex-OFL.txt) |

## API routes and server services

The files under `src/app/api/` are the HTTP entry points. The files under `src/server/` implement the operations and security checks behind them.

| Responsibility | Files |
| --- | --- |
| Read tester access and service availability, or check a submitted tester passcode and issue its cookie. | [access/route.ts](../../src/app/api/access/route.ts) |
| Request short-lived translation credentials for an allowed pair and speaker direction. | [session/route.ts](../../src/app/api/session/route.ts) |
| Request a stream of synthesized Saudi Arabic audio from translated text. | [arabic-voice/route.ts](../../src/app/api/arabic-voice/route.ts) |
| Exchange a GPT Voice WebRTC offer for the provider answer, subject to access and start limits. | [gpt-live/route.ts](../../src/app/api/gpt-live/route.ts) |
| Cookie signing and verification, hashed client keys, rate-store selection, and access, credential and Saudi-speech limits. | [access.ts](../../src/server/access.ts) |
| Shared same-origin and JSON checks, bounded streaming body reader, cache policy and safe API errors. | [http.ts](../../src/server/http.ts) |
| Pair validation and minting of provider-scoped, short-lived credentials. | [session.ts](../../src/server/session.ts) |
| Validate translated Arabic input, call the second Google speech model and normalize its streamed response. | [arabic-speech.ts](../../src/server/arabic-speech.ts) |
| Validate GPT Voice offers and speaker selection, compose interpreter instructions, enforce start limits and create the session. | [gpt-live.ts](../../src/server/gpt-live.ts) |
| Adapter between the server's rate-store interface and the Worker Durable Object binding. | [cloudflare.ts](../../src/server/cloudflare.ts) |
| Server-side palette import and its generated colors for e.g. manifest and metadata. The icon builder derives the JSON from CSS. | [theme.ts](../../src/server/theme.ts) · [theme.generated.json](../../src/server/theme.generated.json) |

## Browser audio and networking

Files under `src/browser/` interact with browser APIs. The same displayed words can arrive through the turn-based controller or the separate GPT Voice session.

| Responsibility | Files |
| --- | --- |
| Microphone acquisition, capture worklet, track gating, output scheduling, replay, meters, interruption and audio resource cleanup. | [audio.ts](../../src/browser/audio.ts) |
| Reply loudness measurements, leveling and peak limiting for the packet playback path. | [playback-level.ts](../../src/browser/playback-level.ts) |
| Client-side streaming of the secondary Saudi voice response, handling of failure and local limits. | [arabic-speech.ts](../../src/browser/arabic-speech.ts) |
| Owns the continuous hands-free GPT Voice session, direct microphone/remote audio and pause/resume lifecycle. | [gpt-live-controller.ts](../../src/browser/gpt-live-controller.ts) |
| OpenAI WebRTC transport for the translation protocol and GPT Voice, including peer connection, channel events and cleanup. | [openai-transport.ts](../../src/browser/openai-transport.ts) |
| Browser WebSocket transport used for Gemini, with socket lifecycle and send/backpressure handling. | [socket-transport.ts](../../src/browser/socket-transport.ts) |
| Calls the app's credentials endpoint and maps errors for the turn-based controller. | [session.ts](../../src/browser/session.ts) |
| Legacy storage migration and retrieval, locale/consent/theme/install keys. | [storage.ts](../../src/browser/storage.ts) |
| Phone and embedded-browser identification and optional Android touch feedback. | [platform.ts](../../src/browser/platform.ts) |
| Timed direction-aware page transitions, cancellation and reduced-motion behavior. | [motion.ts](../../src/browser/motion.ts) |
| Service-worker registration and handling of unavailable or failed registration. | [service-worker.ts](../../src/browser/service-worker.ts) |

## Conversation rules and provider protocols

The portable rules under `src/core/` and protocol code under `src/providers/` can be exercised with fake time, audio and transports.

| Responsibility | Files |
| --- | --- |
| Turn-based state machine for Gemini/GPT. Owns active side and history, capture, directional credentials, turn completion, interruption, playback/replay, recovery and timing events. | [conversation.ts](../../src/core/conversation.ts) |
| Continuous GPT Voice utterance fragments, language attribution and microphone gate. | [gpt-live.ts](../../src/core/gpt-live.ts) |
| Tap-versus-hold thresholds, rolling room-noise floor, word and energy silence, unfinished-phrase detection and turn caps. | [tap.ts](../../src/core/tap.ts) |
| Translated speech segmentation, batched short replies and first-audio constraints. Typed Saudi playback failures are defined separately. | [speech-sentences.ts](../../src/core/speech-sentences.ts) · [speech-failure.ts](../../src/core/speech-failure.ts) |
| Turn timing schema, bounded local measurement parsing, percentile summaries and CSV conversion. | [metrics.ts](../../src/core/metrics.ts) |
| Product names, valid settings, defaults and legacy settings. Sound/timing options and build-facing version number. | [settings.ts](../../src/core/settings.ts) · [tuning.ts](../../src/core/tuning.ts) · [version.ts](../../src/core/version.ts) |
| First-turn and status text in the participants’ languages, recovery actions/messages in those languages and general Arabic/English error copy. | [panel-copy.ts](../../src/core/panel-copy.ts) · [conversation-copy.ts](../../src/core/conversation-copy.ts) · [messages.ts](../../src/core/messages.ts) |
| Shared language, provider, side, audio, event, credential and transport types. Language names, writing directions and pair allowlists. | [types.ts](../../src/providers/types.ts) · [languages.ts](../../src/providers/languages.ts) |
| Gemini live translation events and audio, including end-of-turn timing. Setup and language instructions are composed separately. | [gemini.ts](../../src/providers/gemini.ts) · [gemini-instruction.ts](../../src/providers/gemini-instruction.ts) |
| OpenAI translation protocol and the PCM transport used by the direct harness. Browser WebRTC transport is in the browser layer above. | [openai.ts](../../src/providers/openai.ts) |
| Base64, little-endian PCM16 encode/decode and streaming resampling for capture and playback. | [pcm.ts](../../src/providers/pcm.ts) |

## Cloudflare and shared policy

| Responsibility | Files |
| --- | --- |
| Worker that delegates requests to the built OpenNext handler, exposes the Durable Object class and marks API responses with their configured rate-store type. | [worker.ts](../../cloudflare/worker.ts) |
| SQLite-backed Durable Object counters and session-deadline alarms, including the attempt to close GPT Voice server-side. | [rate-limit.ts](../../cloudflare/rate-limit.ts) |
| TypeScript checks for the Cloudflare runtime and its Worker types. | [tsconfig.json](../../cloudflare/tsconfig.json) |
| One security-header policy for application responses, deployed static assets and service-worker cache control. | [security-headers.mjs](../../config/security-headers.mjs) |

## Shipping browser assets

Files under `public/` are served directly. See the build scripts below for regenerated files.

| Responsibility | Files |
| --- | --- |
| Audio thread worklet that buffers actual mic samples, gates by capture generation, flushes partial packets and keeps its audible output silent. | [capture-worklet.js](../../public/capture-worklet.js) |
| OpenAI worklets that feed a WebRTC source and collect translated samples on the packet-based path. | [openai-audio-worklet.js](../../public/openai-audio-worklet.js) |
| Normal SVG app symbol and its safer maskable crop. Standard, Apple, maskable and browser icon exports. | [icon.svg](../../public/icon.svg) · [icon-maskable.svg](../../public/icon-maskable.svg) · [icon-192.png](../../public/icon-192.png) · [icon-512.png](../../public/icon-512.png) · [apple-touch-icon.png](../../public/apple-touch-icon.png) · [icon-maskable-512.png](../../public/icon-maskable-512.png) · [favicon.ico](../../public/favicon.ico) |
| Sharing image used in social link previews. | [opengraph.png](../../public/opengraph.png) |
| Offline entry page with synchronized app names, generated styles and standalone client script for locale, theme and connection retry. | [offline.html](../../public/offline.html) · [offline.css](../../public/offline.css) · [offline.js](../../public/offline.js) |
| Locally served font copies needed to render that shell without the network. | [offline-fonts/latin.woff2](../../public/offline-fonts/latin.woff2) · [offline-fonts/arabic.woff2](../../public/offline-fonts/arabic.woff2) |
| Generated versioned service worker for the dedicated offline shell, and static response headers for the Worker asset layer. | [sw.js](../../public/sw.js) · [_headers](../../public/_headers) |

## Build, operations and experiments

The `scripts/` directory contains both the normal asset/build tools and optional experiments. Live experiments use separate flags, limits and receipts. Historical experiments describe what was measured at the time.

| Responsibility | Files |
| --- | --- |
| Two authored half-disc paths and export geometry. The builder applies the CSS palette, exports icons/social art and writes the server palette. | [brand-art.mjs](../../scripts/brand-art.mjs) · [build-icons.mjs](../../scripts/build-icons.mjs) |
| Build offline styles and fonts, synchronize offline name, derive cache version and asset headers. The service worker is generated from this template. | [build-offline.mjs](../../scripts/build-offline.mjs) · [service-worker.template.js](../../scripts/service-worker.template.js) |
| Build, preview and deployment wrapper for OpenNext plus its inherited dotenv-read guard. | [cloudflare-build.mjs](../../scripts/cloudflare-build.mjs) · [cloudflare-env-guard.cjs](../../scripts/cloudflare-env-guard.cjs) |
| Named Worker/account targets and scoped secret upload through Wrangler stdin. | [deployment-targets.mjs](../../scripts/deployment-targets.mjs) · [cloudflare-secrets.mjs](../../scripts/cloudflare-secrets.mjs) |
| Deployment response/resource and status checks, browser installability and offline checks, and choice of tracked or local evidence paths. | [deployed-check.mjs](../../scripts/deployed-check.mjs) · [deployed-browser-check.mjs](../../scripts/deployed-browser-check.mjs) · [evidence-paths.mjs](../../scripts/evidence-paths.mjs) |
| Direct provider experiment entry point, harness-only TypeScript loader and runner with fixture/live modes, diagnostics and report rendering. | [live-check.mjs](../../scripts/live-check.mjs) · [live-check-loader.mjs](../../scripts/live-check-loader.mjs) · [live-check-runner.ts](../../scripts/live-check-runner.ts) |
| Node WebSocket transport with bounded send behavior for command-line experiments. | [node-socket.ts](../../scripts/node-socket.ts) |
| Durable local task-budget ledger, lease and unit reservation logic used by the live experiments. | [live-budget.ts](../../scripts/live-budget.ts) |
| Browser experiment entry point, supported cases/target/request limits and WAV preparation for its synthetic microphone. | [live-browser.mjs](../../scripts/live-browser.mjs) · [live-browser-options.mjs](../../scripts/live-browser-options.mjs) · [live-browser-input.mjs](../../scripts/live-browser-input.mjs) |
| Speech WAV parsing, provenance, resampling and optional saving of translated fixture speech. Windows scripts regenerate the short and long source samples. | [speech.ts](../../scripts/speech.ts) · [generate-speech.ps1](../../scripts/generate-speech.ps1) · [generate-long-speech.ps1](../../scripts/generate-long-speech.ps1) |
| Arabic register experiment sample/marker rules. Gemini tail experiments vary end signals and silence, and run repeated turns with measured timing. | [polish-dialect.ts](../../scripts/polish-dialect.ts) · [polish-tail.ts](../../scripts/polish-tail.ts) · [polish-tail-series.ts](../../scripts/polish-tail-series.ts) |

## Find the tests by feature

Vitest discovers the unit tests. Playwright runs the configured browser suites. Browser fixtures replace access, microphone or provider traffic for deterministic scenarios. The live browser suites have a separate configuration and explicit gates.

| Responsibility | Files |
| --- | --- |
| Tester access, cookies, counters and preference for a particular rate store. Passcode modal behavior, pending states, focus, keyboard cancellation and small-screen layout. | [access.test.ts](../../tests/access.test.ts) · [access-modal.test.ts](../../tests/access-modal.test.ts) · [access-modal.spec.ts](../../tests/access-modal.spec.ts) · [access-design.spec.ts](../../tests/access-design.spec.ts) |
| Session credentials, browser requests and error mapping, network policy, server security and provider availability in the UI. | [session.test.ts](../../tests/session.test.ts) · [browser-session.test.ts](../../tests/browser-session.test.ts) · [security.test.ts](../../tests/security.test.ts) · [provider-availability.spec.ts](../../tests/provider-availability.spec.ts) |
| Gemini and OpenAI protocols, OpenAI PCM transport, continuous GPT Voice core, browser controller and server/session handling. | [gemini.test.ts](../../tests/gemini.test.ts) · [openai.test.ts](../../tests/openai.test.ts) · [openai-pcm.test.ts](../../tests/openai-pcm.test.ts) · [gpt-live-core.test.ts](../../tests/gpt-live-core.test.ts) · [gpt-live-controller.test.ts](../../tests/gpt-live-controller.test.ts) · [gpt-live.test.ts](../../tests/gpt-live.test.ts) |
| Turns, direction changes and replayed sequences, tap detection and synthetic input data. | [conversation.test.ts](../../tests/conversation.test.ts) · [turn-replay.test.ts](../../tests/turn-replay.test.ts) · [tap.test.ts](../../tests/tap.test.ts) · [fixtures/turn-replay/scenarios.json](../../tests/fixtures/turn-replay/scenarios.json) |
| Arabic speech stream/fallback, sentence correction and segmentation, and reply loudness and clipping. | [arabic-speech.test.ts](../../tests/arabic-speech.test.ts) · [speech-sentences.test.ts](../../tests/speech-sentences.test.ts) · [playback-level.test.ts](../../tests/playback-level.test.ts) |
| Capture and playback scheduling, worklet behavior, measurement helpers and capture corroboration. | [browser-audio.test.ts](../../tests/browser-audio.test.ts) · [pcm-playback.test.ts](../../tests/pcm-playback.test.ts) · [worklets.test.ts](../../tests/worklets.test.ts) · [capture-probe.test.ts](../../tests/capture-probe.test.ts) · [capture-probe.ts](../../tests/capture-probe.ts) |
| Preferences, setting changes and failed writes, individual tuning choices and migration from the earlier storage namespace. | [settings.test.ts](../../tests/settings.test.ts) · [settings.spec.ts](../../tests/settings.spec.ts) · [tuning.test.ts](../../tests/tuning.test.ts) · [storage-migration.test.ts](../../tests/storage-migration.test.ts) · [storage-migration.spec.ts](../../tests/storage-migration.spec.ts) |
| Localization and script direction, participant recovery, visible app messages and accessible brand/UI semantics, search metadata and contrast. | [localization.test.ts](../../tests/localization.test.ts) · [conversation-copy.test.ts](../../tests/conversation-copy.test.ts) · [ui.test.ts](../../tests/ui.test.ts) · [metadata.test.ts](../../tests/metadata.test.ts) · [brand.test.ts](../../tests/brand.test.ts) |
| Measurements aggregation and debug view. | [metrics.test.ts](../../tests/metrics.test.ts) · [debug-design.spec.ts](../../tests/debug-design.spec.ts) |
| Installed shell, offline behavior, install instructions, installation metadata, generated branding and cache scope. | [install-design.spec.ts](../../tests/install-design.spec.ts) · [installability.test.ts](../../tests/installability.test.ts) · [shell-actions.spec.ts](../../tests/shell-actions.spec.ts) · [offline-branding.test.ts](../../tests/offline-branding.test.ts) · [service-worker.test.ts](../../tests/service-worker.test.ts) |
| End-to-end flows, both speaker directions, fixtures, local access cookie, WebRTC loopback and key design/shell regressions. | [e2e.spec.ts](../../tests/e2e.spec.ts) · [browser.spec.ts](../../tests/browser.spec.ts) · [design-pass.spec.ts](../../tests/design-pass.spec.ts) · [fix-ui.spec.ts](../../tests/fix-ui.spec.ts) |
| Viewport/layout interactions, gesture races, caption history, interruptions, language fields, clipping, listener reading, Auto controls and recovery status. | [layout-home.spec.ts](../../tests/layout-home.spec.ts) · [layout-conversation.spec.ts](../../tests/layout-conversation.spec.ts) · [layout-interruptions.spec.ts](../../tests/layout-interruptions.spec.ts) · [layout-leftovers.spec.ts](../../tests/layout-leftovers.spec.ts) · [layout-listener.spec.ts](../../tests/layout-listener.spec.ts) · [auto-dock.spec.ts](../../tests/auto-dock.spec.ts) · [auto-recovery-status.spec.ts](../../tests/auto-recovery-status.spec.ts) |
| Visual state matrices and actions across screens, orientations, locales and themes, and shared state definitions/scenario drivers. | [redesign-matrix.spec.ts](../../tests/redesign-matrix.spec.ts) · [redesign-conversation-matrix.ts](../../tests/redesign-conversation-matrix.ts) · [self-review-actions.spec.ts](../../tests/self-review-actions.spec.ts) · [self-review-auto-matrix.ts](../../tests/self-review-auto-matrix.ts) · [layout-review-states.ts](../../tests/layout-review-states.ts) |
| Motion rules and cancellation, view changes, optional motion recordings and continuity of audio and controls. | [motion.test.ts](../../tests/motion.test.ts) · [motion.spec.ts](../../tests/motion.spec.ts) · [motion-lifecycle.spec.ts](../../tests/motion-lifecycle.spec.ts) · [motion-recordings.spec.ts](../../tests/motion-recordings.spec.ts) |
| Cloudflare build guard, secret handling, Worker routing, storage behavior and deployment/browser-check harness. | [cloudflare.test.ts](../../tests/cloudflare.test.ts) · [cloudflare-storage.test.ts](../../tests/cloudflare-storage.test.ts) · [cloudflare-secrets.test.ts](../../tests/cloudflare-secrets.test.ts) · [cloudflare-build.test.ts](../../tests/cloudflare-build.test.ts) · [deployed-check.test.ts](../../tests/deployed-check.test.ts) · [deployed-browser-check.test.ts](../../tests/deployed-browser-check.test.ts) |
| Default-deny external network policy used by tests, Playwright browser mocks plus checks for the mocks themselves, and synthetic conversation helpers. | [no-external-network.ts](../../tests/no-external-network.ts) · [network-guard.test.ts](../../tests/network-guard.test.ts) · [browser-fixtures.ts](../../tests/browser-fixtures.ts) · [browser-fixtures.test.ts](../../tests/browser-fixtures.test.ts) · [conversation-fixture.ts](../../tests/conversation-fixture.ts) |
| Direct harness, budget ledger, Node socket and scripted speech parsing. Tail timing and dialect experiments, including a fixed Gemini event fixture. | [live-check.test.ts](../../tests/live-check.test.ts) · [live-budget.test.ts](../../tests/live-budget.test.ts) · [node-socket.test.ts](../../tests/node-socket.test.ts) · [speech.test.ts](../../tests/speech.test.ts) · [polish-tail.test.ts](../../tests/polish-tail.test.ts) · [polish-tail-series.test.ts](../../tests/polish-tail-series.test.ts) · [polish-dialect.test.ts](../../tests/polish-dialect.test.ts) · [fixtures/gemini-live-tail.json](../../tests/fixtures/gemini-live-tail.json) |
| Live browser harness options, controlled input, interruption stops, layout plan, PCM and native audio evidence logic. These unit files exercise the harness. | [live-browser.test.ts](../../tests/live-browser.test.ts) · [live-controlled-input.test.ts](../../tests/live-controlled-input.test.ts) · [live-interruption-stop.test.ts](../../tests/live-interruption-stop.test.ts) · [live-layout-harness.test.ts](../../tests/live-layout-harness.test.ts) · [live-pcm-evidence.test.ts](../../tests/live-pcm-evidence.test.ts) · [live-pcm-native.test.ts](../../tests/live-pcm-native.test.ts) |
| Opt-in conversation and layout browser scenarios, their plan and evidence capture, and the reporter that restricts output. | [live/conversation.live.ts](../../tests/live/conversation.live.ts) · [live/layout.live.ts](../../tests/live/layout.live.ts) · [live/layout-plan.ts](../../tests/live/layout-plan.ts) · [live/layout-evidence.ts](../../tests/live/layout-evidence.ts) · [live/browser-evidence.ts](../../tests/live/browser-evidence.ts) · [live/safe-reporter.ts](../../tests/live/safe-reporter.ts) |
| Opt-in measurement helpers for controlled input, PCM evidence and sound timing. | [live/controlled-input.ts](../../tests/live/controlled-input.ts) · [live/pcm-evidence.ts](../../tests/live/pcm-evidence.ts) · [live/sound-measurement.ts](../../tests/live/sound-measurement.ts) |
| Speech fixture provenance, initial WAVs, separate live-derived samples and the longer English example and its description. See the manifest before assuming a sample’s actual language. | [fixtures/speech/README.md](../../tests/fixtures/speech/README.md) · [fixtures/speech/manifest.json](../../tests/fixtures/speech/manifest.json) · [fixtures/speech/en.wav](../../tests/fixtures/speech/en.wav) · [fixtures/speech/ar.wav](../../tests/fixtures/speech/ar.wav) · [fixtures/speech/zh.wav](../../tests/fixtures/speech/zh.wav) · [fixtures/speech/ar-live.wav](../../tests/fixtures/speech/ar-live.wav) · [fixtures/speech/zh-live.wav](../../tests/fixtures/speech/zh-live.wav) · [fixtures/speech/en-long.wav](../../tests/fixtures/speech/en-long.wav) · [fixtures/speech/en-long.json](../../tests/fixtures/speech/en-long.json) |

The index was checked against the tracked tree at `35a623a`. It links every file in these six directories, including 79 files under `src/`, 25 under `scripts/`, 3 under `cloudflare/`, 1 under `config/`, 17 under `public/` and 106 under `tests/`.
