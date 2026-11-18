# Goal

Make Tarjimak feel like an installed phone app when opened from a link on iPhone and Android, and get it ready for its first live test, in one unattended run. It stays a Next.js site on Vercel; do not start a native rewrite. I am away for several hours. Do not stop to ask questions. When something is ambiguous, pick the simplest option that fits this brief, record it in `docs/run-report.md`, and keep going.

# Context

- Read `AGENTS.md`, `README.md`, `docs/run-report.md` and `docs/acceptance.md` first. `REVIEW.md` (untracked, do not delete) has the earlier findings; its "Minor" and "Unverified" sections are used below.
- The owner's uncle will judge this by installing it on his phone from a link. First impression matters more than new features. Do not add conversation features that are not listed here.
- Before any Next.js change read the relevant guide in `node_modules/next/dist/docs/`. Before any provider change reread both research files and the live official docs.
- Check current iOS Safari and Android Chrome documentation for installed web apps (manifest, standalone display, microphone permission, Wake Lock, audio unlock) instead of relying on memory. Record anything that limits us in the run report.

# How to work

1. Replace `PLANS.md` with the milestones below, each with its acceptance check. Update it as you go. If you lose context, reread it and continue from the first unfinished milestone.
2. One milestone at a time. After each: `npm run build`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`. Fix failures, then commit on the current branch.
3. A test for every behavior change. New screens get screenshots in `docs/qa/overhaul/` at 375x812 and 1280x800 in Arabic and English; look at each one and fix what is wrong.
4. Do not push, deploy, change Vercel settings, create accounts or add paid services. No new dependency unless a milestone cannot be done without it; say why in the report.
5. If a milestone is blocked, write why in the run report, skip it, continue.

# Milestone 1: leftover fix

In `src/server/access.ts` `limitAccess`, take the per-IP bucket first and the global bucket second, so attempts already rejected per IP do not consume the global 60 per hour. Test: 60 requests from one IP leave a second IP able to attempt.

# Milestone 2: installed-app shell

Direction: for a volunteer who installs this once and opens it many times a day in a crowd; it should feel as native as Apple Translate does, with no trace of a browser.

- **Manifest:** `display: standalone`, portrait orientation, `start_url` and `scope` at `/`, `lang`/`dir` for Arabic, name from `APP_NAME_AR` with an English short name, theme and background colors taken from the existing tokens.
- **App icon:** design one mark and build it as SVG in code, using only existing color tokens. Generate a concept first, then draw the final by hand in SVG. No text inside the icon. Export from that SVG with a small script: 192 and 512 PNG, a maskable 512 with safe padding, a 180 apple-touch-icon, favicon. Commit the script and the outputs.
- **iOS:** the Apple web-app meta tags current docs call for, a status bar style that matches the app background, `viewport-fit=cover`, and safe-area insets through `env(safe-area-inset-*)` on every screen, so the rotated top panel's talk button clears the notch and the bottom one clears the home indicator. Test with simulated insets.
- **Native feel:** no pull-to-refresh or overscroll bounce inside the conversation, no text selection or long-press callout on controls, no double-tap zoom, no tap highlight flash, no layout jump when the address bar would hide (use dynamic viewport units). Text in captions stays selectable.
- **Install screen:** when the site is opened in a browser tab on a phone, Home shows one install control. On Android use the `beforeinstallprompt` event. On iOS Safari show the two-step Share then Add to Home Screen instruction with the real icons, in the UI language. Hide all of it when already running standalone. Dismissal is remembered locally. This is the one place instructional text is allowed.
- **In-app browsers:** when opened inside WhatsApp, Instagram or similar in-app browsers where the microphone or install will not work, show a single screen that says to open the link in Safari or Chrome, with a copy-link button.
- **Offline and updates:** a small localized offline screen instead of the browser error; when a new service worker is ready, apply it on next launch, never mid-conversation. The service worker must never cache API responses, audio or transcripts.
- **Launch polish:** an app-colored loading state on launch with no white flash, and on Android a short vibration when a hold starts and a different one when a press is refused. Guard for platforms without the API.

# Milestone 3: launch checklist

- Per-page title and meta description in both languages; one Open Graph image built from the SVG mark; `/debug`, the passcode screen and the conversation are `noindex`.
- `robots.txt` and `sitemap.xml` listing public pages only.
- A terms page next to the privacy page, both languages, plain wording, linked from Home.
- A Content-Security-Policy and the usual security headers in `next.config.ts`, allowing only this origin plus the exact OpenAI and Google endpoints the app calls. Prove with an e2e test that the fixture conversation still runs under it and the console is clean.
- From `REVIEW.md` "Minor": add the `server-only` guard to server modules, send the OpenAI safety identifier as a hash that is not tied to a person, stop the microphone tracks on Pause if resume can reacquire them from the Resume tap, replace one-timeout-per-frame scheduling. Skip any that the current code already handles and say so.
- Every async action has a loading state and an error state; list any you had to add.

# Milestone 4: live-check harness

Nobody has ever run this app against a real provider. Make the first live test a single command.

- Add `npm run live:check`. It reads keys from `.env.local`, mints credentials through the same server code the app uses, and runs short spoken samples through each provider using the portable transports from Node, in both directions for one pair each (OpenAI: English and Mandarin; Gemini: English and Arabic).
- Speech samples: generate short WAV files locally with the operating system's speech engine through a script, and commit them under `tests/fixtures/speech/`. If a language voice is missing, record that and use what exists.
- For each direction, write to `docs/live-check.md`: whether setup was accepted, the exact setup message shape that worked, whether source and translated transcripts arrived, the language codes returned, time to first translated audio, and any error payload with secrets removed. Never write audio, transcripts longer than the sample sentence, or credentials.
- This must settle the "Unverified" items in `REVIEW.md` about the Gemini setup shape and the Mandarin language code. If a provider rejects the current shape, try the alternative shape from the official guide, record which one works, and fix the provider module with a test.
- If a key is missing, the command exits with a clear message for that provider and still runs the other. With no keys, verify the harness against the existing fixtures and leave it ready. Never claim a live result you did not get.
- It must refuse to run more than 12 sessions per invocation.

# Milestone 5: native path, on paper only

Write `docs/native-plan.md`, under 60 lines, checked against current official docs: what it takes to ship this as a Play Store app (Trusted Web Activity) and an App Store app (a thin wrapper around the site versus a React Native client using the portable provider code), what each needs from the owner (accounts, fees, a Mac or a cloud build service, review risks for a wrapper app), and your recommendation. Do not build any of it.

# Constraints

- `src/providers` and `src/core` stay free of DOM, React, Next.js and Node imports. The harness lives outside them.
- Do not change model names or substitute models. Capture stays gated before playback. Resume and reconnect stay user actions.
- Never log credentials, audio or transcripts. Metrics stay timings and language codes.
- Design rules from the last run still apply: tokens only in `src/app/globals.css`, logical properties, IBM Plex, no gradients, glows, emoji icons, shadows, uppercase labels or marketing words, motion under 200 ms and off under reduced motion.

# Done when

- All five checks pass on the final commit.
- Lighthouse or an equivalent manifest check reports the site installable; record the result.
- New screenshots exist and you have looked at them.
- `README.md`, `AGENTS.md` and `docs/acceptance.md` match the new behavior.
- `docs/run-report.md` has a new dated section under 60 lines: one line per milestone item with status and commit hash, decisions made, anything removed, platform limits you found, and "Needs the owner" as numbered steps in the order to do them, ending with how to install the app on an iPhone and an Android phone.
