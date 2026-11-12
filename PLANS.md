# Alo public tester release — 12 November 2026

Execute DEPLOY_PROMPT.md unattended. Free Cloudflare only; preserve the existing ledger and extend the explicit cap from 40 to 50 (20 already used, 30 additional authorized). Never expose credentials. One commit per milestone after build, lint, typecheck, unit and production browser checks. Push the existing remote after completion.

## 1. Real browser conversation locally
- [x] Explicit opt-in, non-CI Playwright live harness, native Chromium fixture microphone, real UI and provider transport.
- [x] Source caption, translation and non-silent gated playback in both directions in Hold and once in Auto; record timings and fix with regressions.
- [x] Gemini default for new users, preserve saved provider, show missing provider configuration before Start.
- [x] Five checks and milestone commit.

## 2. Cloudflare runtime
- [x] Current official Cloudflare/OpenNext/local Next documentation; compatible adapter, Vercel remains buildable.
- [x] Atomic shared Durable Object RateLimitStore, fail closed, trusted Cloudflare IP, interface tests.
- [x] Verify crypto/timers, static assets/fonts, security headers/CSP, manifest/service worker and platform settings.
- [x] Encrypted Gemini/passcode secrets via stdin, daily budget 100, deploy command and short README instructions.
- [x] Five checks and milestone commit.

## 3. Deploy and prove
- [ ] Free workers.dev HTTPS deployment; headers/CSP, access, 401/429, manifest and shared-limit receipts.
- [ ] Live caption and audio in both directions through public URL.
- [ ] Emulated iPhone and Android first-time path, screenshots, pause/resume/end.
- [ ] Arabic-first tester guide under 25 lines; five checks and milestone commit.

## 4. Design and final proof
- [ ] Project-local official Impeccable with telemetry off, no Live mode; written critique under 40 lines before fixes.
- [ ] Fix ten documented issues: custom paired lettering, two-voice mark, participant-colored Home, arm's-length conversation and every secondary state.
- [ ] Before/after evidence, tokens/AA/motion retained, reference concept before major implementation.
- [ ] Redeploy and repeat deployed checks, including real translation and playback.
- [ ] README/AGENTS/acceptance current; dated run report under 50 lines with resources/removal, timings, session use, commits and physical-phone limitations.
- [ ] Five checks, final milestone commit, push, public link and three tester steps.
