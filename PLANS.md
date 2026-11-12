# ASTRA run — installed web app and first live-test readiness

Constraints: local branch only; do not push, deploy, change Vercel, add paid services/accounts or make live provider calls. Preserve untracked ASTRA_PROMPT.md and REVIEW.md. Milestone 4 must fixture-test only and not use local provider keys. An unintended test-import live invocation is documented in docs/live-check-incident.md; corrected tests block external networking and explicit fixture mode blocks key/environment access.

After EACH milestone: build, lint, typecheck, unit, E2E; fix failures and commit. New screens: Arabic/English 375x812 and 1280x800 screenshots, individually inspected. Final commit repeats all five checks.

## 1. Access limit order
- [x] Per-IP before global; regression 60 attempts from one IP leaves another able to attempt.
- [x] All five checks pass (92 unit, 19 E2E); local milestone commit.

## 2. Installed-app shell
- [x] Official platform docs; concept then SVG mark/export script/icons; manifest/meta/theme.
- [x] Safe areas incl rotated panel, native interaction/viewport behavior and Android haptics.
- [x] Localized install/in-app-browser/offline/loading screens; standalone and dismiss behavior.
- [x] Offline navigation fallback and deferred service-worker updates without private caching.
- [x] Installability/manifest check, behavior tests and reviewed screenshot matrix; all five checks and commit.

## 3. Launch checklist
- [x] Bilingual per-page SEO/OG, noindex states, robots/sitemap and linked terms/privacy.
- [x] CSP/security headers with fixture conversation/console proof.
- [x] server-only guards, anonymous hashed OpenAI safety identifier, Pause releases mic and Resume reacquires; assess already-fixed scheduling.
- [x] Async loading/error audit, tests/screenshots; all five checks and commit.

## 4. Live-check harness
- [x] Single live:check command, same minting code, portable Node transports, <=12 sessions, keys optional per provider.
- [x] OS-generated speech WAVs/script, safe report/setup/language/timing diagnostics and alternative Gemini shape path if needed.
- [x] Fixture tests including missing keys/budgets/redaction; docs/live-check.md explicitly not live.
- [x] All five checks and commit.

## 5. Native path on paper
- [x] Current official docs; native-plan under60 lines with TWA/wrapper/RN requirements and recommendation.
- [x] README/AGENTS/acceptance current; dated report section under60 lines with milestone item status/commits and ordered owner steps ending phone install.
- [x] Milestone five checks passed (146 unit/36 E2E); final delivery repeats all five after the commit-hash report update. Incident disclosed; no authorized live/phone acceptance claimed.

## Authorized Gemini live follow-up — 12 November 2026
The owner's latest instruction explicitly authorizes a real Gemini live-check invocation, overriding the earlier fixture-only constraint for this follow-up. OpenAI was deliberately disabled.
- [x] npm run live:check completed with four Gemini attempts, all setup accepted, exit 1; no schema rejection or alternate shape.
- [x] docs/live-check.md records two English-to-target no-output timeouts and two English-fallback reverse directions; only en codes observed. Translation/native-input acceptance remains pending.
- [x] Key remains ignored/untracked and absent from the sanitized report; no provider code, push or deployment change.
