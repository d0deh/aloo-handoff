# ASTRA run — installed web app and first live-test readiness

Local branch only. No push, deploy, Vercel change, paid services, accounts or live provider calls. Preserve untracked ASTRA_PROMPT.md and REVIEW.md. No keys are available; milestone 4 builds and fixture-tests the harness only.

After EACH milestone: build, lint, typecheck, unit, E2E; fix failures and commit. New screens: Arabic/English 375x812 and 1280x800 screenshots, individually inspected. Final commit repeats all five checks.

## 1. Access limit order
- [x] Per-IP before global; regression 60 attempts from one IP leaves another able to attempt.
- [x] All five checks pass (92 unit, 19 E2E); local milestone commit.

## 2. Installed-app shell
- [ ] Official platform docs; concept then SVG mark/export script/icons; manifest/meta/theme.
- [ ] Safe areas incl rotated panel, native interaction/viewport behavior and Android haptics.
- [ ] Localized install/in-app-browser/offline/loading screens; standalone and dismiss behavior.
- [ ] Offline navigation fallback and deferred service-worker updates without private caching.
- [ ] Installability/manifest check, behavior tests and reviewed screenshot matrix; all five checks and commit.

## 3. Launch checklist
- [ ] Bilingual per-page SEO/OG, noindex states, robots/sitemap and linked terms/privacy.
- [ ] CSP/security headers with fixture conversation/console proof.
- [ ] server-only guards, anonymous hashed OpenAI safety identifier, Pause releases mic and Resume reacquires; assess already-fixed scheduling.
- [ ] Async loading/error audit, tests/screenshots; all five checks and commit.

## 4. Live-check harness
- [ ] Single live:check command, same minting code, portable Node transports, <=12 sessions, keys optional per provider.
- [ ] OS-generated speech WAVs/script, safe report/setup/language/timing diagnostics and alternative Gemini shape path if needed.
- [ ] Fixture tests including missing keys/budgets/redaction; docs/live-check.md explicitly not live.
- [ ] All five checks and commit.

## 5. Native path on paper
- [ ] Current official docs; native-plan under60 lines with TWA/wrapper/RN requirements and recommendation.
- [ ] README/AGENTS/acceptance current; dated report section under60 lines with milestone item status/commits and ordered owner steps ending phone install.
- [ ] All five checks, final milestone commit then all five on that final commit. Report no live/phone claims.
