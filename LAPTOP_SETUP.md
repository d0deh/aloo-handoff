# Aloo laptop setup (Windows)

The current development work is on `redesign`. The GitHub default branch is older, so select the branch explicitly. This is a private repository: sign in to GitHub as an account with access before cloning.

## Install and clone

1. Install Git for Windows and Node.js 24.x, including npm. The desktop was tested with Node 24.12.0 and npm 11.6.2. Install GitHub CLI (`gh`) if you want to authenticate over HTTPS with it; otherwise configure Git authentication through your existing Git credential manager.
2. In PowerShell, sign in with `gh auth login` if using GitHub CLI. Choose GitHub.com and HTTPS, and follow its authentication prompts. Run `gh auth setup-git` to configure Git to use that sign-in.
3. Choose a folder on the laptop, then run:

```powershell
git clone --branch redesign --single-branch https://github.com/d0deh/tarjimak.git
cd tarjimak
npm ci
npx playwright install chromium
```

`npm ci` installs the locked dependencies; the Playwright command installs the browser used by the tests. Neither Docker, Git submodules nor Git LFS objects are required for the current project.

## Local configuration

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Set `TESTER_PASSCODE` to a private passcode and add `OPENAI_API_KEY` and/or `GEMINI_API_KEY` for the provider you actually intend to use. Obtain values through a secure password manager or another encrypted transfer from the desktop or the provider accounts. Never paste them into chat, commit them, or name server secrets with a `NEXT_PUBLIC_` prefix. The app and fixture tests can be developed without provider keys, but real translation requires the appropriate key and may incur charges.

`DAILY_SESSION_BUDGET` controls the local credential budget. The optional `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are for a shared atomic store on supported non-Cloudflare hosts. Local development uses in-memory counters and needs no database setup. The deployed Cloudflare Worker uses its own bound SQLite Durable Object; its state and Cloudflare account access do not come with a Git clone. Production credentials and any deployment access must be set up separately; do not deploy merely to validate this setup.

`.env.local` is intentionally ignored by Git. Other ignored material includes local Cloudflare state (`.wrangler`), private test evidence (`.live-results`) and generated output. Copies of the reviewed historical root prompts are in `research_notes/handover-history`; new root prompts remain ignored. Review and transfer any needed irreplaceable files separately through an encrypted channel; keep secrets and private audio or transcripts out of Git. Browser-local settings and metrics also do not travel with the repository.

The desktop also has a separate `C:\Users\Admin\Documents\ChatGPT\ALO OPS\work` workspace containing historical Aloo research, evidence, logs and a modified older `layout-live-harness` checkout. It is not part of this repository. If you need that history on the laptop, review it and arrange a separate encrypted backup; it may contain sensitive test evidence and should not be uploaded wholesale to GitHub. Do not overwrite the current `redesign` source with the old checkout.

To find any separately preserved branches, run `git ls-remote --heads origin`. A branch named `codex/backup-layout-harness-20261118`, if present, is an old work-in-progress snapshot for reference, not the current development branch. Fetch and inspect it separately before using any of its changes.

## Run and check

```powershell
npm run dev
```

Open `http://localhost:3000`. Stop the development server with Ctrl+C before the browser tests, which start their own production server on port 3000. Phone microphone testing requires HTTPS or localhost on the phone itself.

Before a requested milestone commit, run the project checks in this order:

```powershell
npm run build
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

The browser suite uses fixture credentials and blocks external test traffic. `npm run live:check -- --fixture` is a separate credential-free protocol check. Real provider tests require explicit authorization under `AGENTS.md` and can cost money. Read `AGENTS.md`, `README.md` and the linked local skills before continuing development; the `.agents` instructions are included in the repository. The repository alone does not transfer this computer's Codex chats, account sessions, or globally installed tools and skills.

On a fresh Windows clone, the build can change the generated cache version in `public/sw.js` because its asset hash depends on checked-out file bytes and line endings. The build and tests can still pass. Check `git status` and review `git diff` before committing; do not assume this generated change is part of your feature. The dependency installer may also report advisories: review `npm audit` before choosing updates, rather than running an automatic fix on the project lockfile.

## Continue work and return to the desktop

On the laptop, start by checking `git status` and `git pull --ff-only origin redesign` when your worktree is clean. Make and test your changes, review `git status` and `git diff`, explicitly stage only intended files, then commit and push:

```powershell
git add -- path/to/reviewed-file
git commit -m "Describe the change"
git push origin redesign
```

On the desktop, first inspect `git status` and preserve or commit any local work. Then run `git fetch origin`, inspect incoming changes, and, if `redesign` has no divergent local work, run `git pull --ff-only origin redesign`. If the fast-forward is refused or either machine has uncommitted work, inspect and reconcile it before proceeding; do not reset or force-push. Keep each machine's `.env.local` private and configured separately.
