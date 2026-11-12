# Alo rename — 12 November 2026

Runtime names come from `APP_NAME_AR` and `APP_NAME_EN` in `src/core/settings.ts`. Package, cookies, counter prefixes, worklets, worker caches, download names and local storage use Alo/alo. Storage migration reads each prior key once, copies before deleting, preserves the new value on conflicts and keeps a completion marker after Clear. A failed copy retains the old data and uses it in memory. The prior explicit Gemini setting is preserved. Offline locale follows the same rules. Old cookies/signatures are rejected; one sign-in is expected.

The previous namespace is retained as code points only where migration requires it, not as visible branding. The current source/public and production server/static output are searched for `tarjimak` and `ترجمك`.

Intentional leftovers elsewhere:

- The unchanged local folder `C:\Users\Admin\Desktop\tarjimak`, branch `codex/tarjimak`, existing remote/repository and Vercel project/domain, as explicitly required. No infrastructure rename or publish occurred.
- `.next/required-server-files.js` and `.next/required-server-files.json` contain the actual absolute checkout path. These generated server manifests cannot literally be free of the folder name while the folder remains unchanged. They are not browser branding. No generated manifest was falsified.
- Old `.next/dev` is stale, ignored development output. Automatic approval review blocked its removal with the reason “blocked by policy”; it is retained and is not part of production server/static output.
- Owner briefs `ASTRA_PROMPT.md`, `LIVE_FIX_PROMPT.md`, `NEXT_PROMPT.md`, `REVIEW.md` remain untracked and untouched.
- Historical `docs/qa/layout-results.json`, `docs/qa/ui-revision-results.json`, `docs/qa/real-device-status.md`, `docs/qa/overhaul/installed-design.md`, earlier concept images and old Git history retain original evidence. Rename notes are added rather than rewriting past observations.
- `tests/access.test.ts`, `tests/service-worker.test.ts`, `tests/storage-migration.test.ts` and `tests/storage-migration.spec.ts` deliberately name old cookies/cache/storage inputs to test compatibility and rejection. The current fixture names use Alo.
- This inventory, the QA rename note and run report mention the former name to explain these exceptions.

Canonical metadata is derived from `SITE_URL` when explicitly configured, otherwise Vercel's existing `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`, then local localhost. This updates branding without inventing an `alo.vercel.app` deployment or changing any existing hosting project. See [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables).
