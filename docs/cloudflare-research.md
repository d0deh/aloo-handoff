# Cloudflare deployment research

Checked 2026-11-12 against current official documentation, public npm metadata, this app's source, and installed Next.js documentation. This is an implementation recommendation, not deployment or live-provider evidence. No account settings, credentials or application code were changed during research.

## Adapter and versions

- Cloudflare now recommends **vinext** for new Next.js applications; it is a beta Vite implementation of the Next API. For this existing app, **OpenNext is the smaller change**: it adapts the existing `next build` output and preserves the ordinary Node/Vercel build. This is our project-specific choice, not a claim that OpenNext is Cloudflare's new default. [Cloudflare Next guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) · [OpenNext guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/)
- Public npm metadata on this date: `@opennextjs/cloudflare@1.20.17` accepts Next `>=15.5.29 <16 || >=16.4.5`; installed **16.4.6 qualifies**. Its Wrangler peer is `^4.148.0`; current `wrangler@4.161.0` requires Node `>=22.12.0`. Pin these versions and retain the lockfile; do not downgrade Next. [Adapter metadata](https://registry.npmjs.org/%40opennextjs%2Fcloudflare/latest) · [Wrangler metadata](https://registry.npmjs.org/wrangler/latest)
- OpenNext supports Next's Node runtime, including App Router/Route Handlers. Keep `runtime = 'nodejs'`; do not convert to Edge. Windows support is limited, so an adapter build/workerd preview must prove this checkout works before deployment; ordinary Next tests alone are insufficient. [OpenNext compatibility](https://opennext.js.org/cloudflare)

## Minimal app-specific shape

Keep `npm run build` unchanged. Separate guarded adapter build/preview/deploy scripts invoke `opennextjs-cloudflare`; asset generation runs first. Inspection of pinned OpenNext found that `compileEnvFiles` embeds all local dotenv values into Worker initialization. The wrapper deliberately hides dotenv files, clears provider/passcode build variables, disables telemetry, and rejects nonempty bundled dotenv data before preview/deploy. A fixture subprocess tests the installed extractor and inherited child behavior. Use these scripts, not the raw adapter CLI. No vinext migration, R2 bucket, image service, custom domain or remote development binding is required for this app.

Use `open-next.config.ts` with `defineCloudflareConfig({ incrementalCache: staticAssetsIncrementalCache, enableCacheInterception: true })`, importing the override from `@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache`. It serves the existing prerendered pages from read-only Static Assets; dynamic API routes remain uncached. This app does not use ISR/revalidation, so it needs no revalidation queue/tag cache. [OpenNext caching](https://opennext.js.org/cloudflare/caching)

Proposed Wrangler shape; choose one unused app-specific Worker name and record it before creating anything:

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "alo-test",
  "main": "cloudflare/worker.ts",
  "compatibility_date": "2026-11-12",
  "compatibility_flags": ["nodejs_compat"],
  "assets": { "directory": ".open-next/assets", "binding": "ASSETS" },
  "services": [{ "binding": "WORKER_SELF_REFERENCE", "service": "alo-test" }],
  "durable_objects": {
    "bindings": [{ "name": "ALO_LIMITS", "class_name": "AloRateLimiter" }]
  },
  "exports": {
    "AloRateLimiter": { "type": "durable-object", "storage": "sqlite" }
  },
  "vars": { "DEPLOYMENT_PLATFORM": "cloudflare", "DAILY_SESSION_BUDGET": "100" },
  "observability": { "enabled": false }
}
```

`cloudflare/worker.ts` delegates `fetch` to the generated `.open-next/worker.js` and exports only the app's limiter class. Keep `cloudflare:workers` imports in this deployment entry/class, out of portable core/providers and ordinary Next route dependencies. Resolve the binding in a server-only adapter through `getCloudflareContext().env`; missing Cloudflare bindings must fail closed, not silently select memory. [Custom Worker](https://opennext.js.org/cloudflare/howtos/custom-worker) · [Bindings](https://opennext.js.org/cloudflare/bindings)

The current DO lifecycle configuration uses `exports` with `storage: "sqlite"`. Legacy `migrations`/`new_sqlite_classes` remains documented, but **do not combine the two**. Verify the pinned Wrangler schema during local validation. [DO class lifecycle, updated 2026-09-28](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/)

## Shared limits and trusted address

- Use one named DO instance for all limiter keys, not one per IP: the existing per-IP, 60/hour access-global and daily mint counters must share durable state across every Worker location. Implement the existing `RateLimitStore.take` contract with indexed SQLite keys, count and expiry; compare/increment inside synchronous `storage.transactionSync`. Preserve amount=2 per conversation, first-use window expiry, UTC daily boundary and rejected-attempt semantics. Expire old rows opportunistically; no polling timer is needed. [SQLite transactions](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/)
- Catch binding/RPC/storage failures at the server boundary and return the existing unavailable response. Never substitute process memory after a shared-store failure. Retain Redis for Vercel and memory only for the existing local/test use. Test concurrency, expiry, the exact global boundary, two-unit mint accounting and store failures without provider requests.
- Select Cloudflare trust from the deployed runtime/configuration and actual binding context, **never from the presence of a request header**. On that path only, read `CF-Connecting-IP`, validate a single address and hash it before storage. Preserve the existing Vercel-only `x-vercel-forwarded-for` branch; unknown hosts use the shared fallback. Do not trust arbitrary `X-Forwarded-For`.
- Cloudflare's direct ingress supplies the client address. Same-zone Worker subrequests can alter it via `x-real-ip`; cross-zone subrequests use a fixed Workers address. Therefore it is a rate-limit hint, not identity/authentication. Keep global counters and passcode enforcement; do not add a forwarding Worker or general header override. [Cloudflare request headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/)

## Runtime, headers and privacy

- Existing HMAC, SHA-256, timing-safe comparison and random UUID use supported `node:crypto` APIs. Node compatibility is enabled by default for dates from 2026-08-04; retaining the explicit flag is accepted. Keep `server-only` boundaries and verify both Next and workerd builds. [Crypto support](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/)
- Workers supports timers, with documented timing restrictions. Existing fetch timeouts belong inside request handling; `AbortSignal.timeout` requires an active request. Gemini input/playback timers run in the browser and need no server rewrite. [Timers](https://developers.cloudflare.com/workers/runtime-apis/nodejs/timers/) · [AbortSignal context](https://developers.cloudflare.com/changelog/post/2026-08-19-abort-signal-global-scope/)
- Next's local `maxDuration` documentation says platforms may interpret that build metadata. Do not assume the route's `maxDuration=30` enforces a Worker deadline: HTTP Worker wall time lasts while the client stays connected, and Free CPU limits are separate. Keep explicit upstream timeouts. Browser/provider WebSockets stay direct; the Worker only authenticates and mints credentials. [Workers duration](https://developers.cloudflare.com/workers/platform/limits/#duration)
- `next/font/local` keeps IBM Plex self-hosted in generated assets. Public worklets, manifest, icons, offline allowlist and `sw.js` remain files, not a Worker service-worker implementation. Preserve the existing delayed update behavior.
- Next `headers()` does **not** cover public/static files served directly by Workers Static Assets. Generate `public/_headers` from the same security-policy values used by Next: common CSP/security headers, immutable caching only for `/_next/static/*`, and `Cache-Control: no-cache, no-store, must-revalidate` for `/sw.js`. `_headers` does not cover dynamic Worker responses, so retain Next headers too. Inspect actual responses for Home/API/font/worklet/manifest/SW; never cache access/session responses. [OpenNext static headers](https://opennext.js.org/cloudflare/caching#static-assets-caching) · [Cloudflare headers](https://developers.cloudflare.com/workers/static-assets/headers/)
- Runtime provider/passcode values must be encrypted Worker secrets, absent from config, client bundles, build substitutions and logs. Wrangler supports `secret put`/`secret bulk` through stdin; upload only the explicitly authorized values. Normal deploys preserve secrets. `.env.local` is local-only and must never become an uploaded asset. [Runtime variables](https://opennext.js.org/cloudflare/howtos/env-vars) · [Wrangler secrets](https://developers.cloudflare.com/workers/wrangler/commands/workers/#secret)

## Free-plan bounds and removal

- Current Workers limits: **100,000 requests/day, 10 ms CPU/invocation, 128 MB memory, 1-second startup, 64 MiB uncompressed bundle**, 20,000 static files and 25 MiB per file. Current docs explicitly have no compressed bundle limit; older 3/10 MiB guidance is stale. Static asset requests are free; requests executing Worker code consume its allowance. Measure dry-run size/startup and real API CPU/error behavior; do not enable Paid if these limits block the app. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- Free DOs require SQLite: 100,000 requests/day, 13,000 GB-s/day, 5 million rows read/day, 100,000 rows written/day, 5 GB stored total. Exceeding a Free limit fails operations; daily allowances reset at 00:00 UTC. Avoid scans and alarms; the app's daily credential cap of 100 units permits at most 50 fresh two-session conversations. These hosting allowances do not make Gemini traffic free. [DO pricing, updated 2026-10-18](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- Record the new Worker's exact name, URL and its DO class/namespace; create no unrelated resources. For later authorized removal, inspect `wrangler delete --name <recorded-name> --dry-run` first. If retiring the DO separately, remove its binding/class, deploy an `exports` tombstone with `state: "deleted"`, then remove the app Worker. Namespace deletion permanently destroys its counters; it must never be used to reset a live budget. Confirm only recorded app resources are removed, leaving unrelated Workers untouched. [Worker deletion](https://developers.cloudflare.com/workers/wrangler/commands/workers/#delete) · [DO deletion](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/#delete-a-durable-object-class)

## Local implementation evidence, 2026-11-12

- Guarded OpenNext 1.20.17/Next 16.4.6 build passed on this Windows host. Generated dotenv module contains exactly three empty maps. The ordinary Next build/typecheck remains supported; the root agent owns the final five-check gate.
- Actual workerd SQLite tests accepted exactly 60 of 100 concurrent global attempts, enforced two-unit accounting, preserved window expiry and retained counters across a fresh process. Crypto/HMAC/timing-safe comparison/UUID/IP parsing/request AbortSignal checks passed. Mocked binding failures produce HTTP 503 before any provider call.
- Local adapter preview returned 200 with CSP/nosniff on Home/privacy/terms/manifest/SW/worklet/font. Manifest is standalone; SW is no-store. Passcode cookie/401/429 passed. A second fresh preview process still returned 429 with `X-Alo-Rate-Store: sqlite-durable-object`, proving the app's local store persisted. No authenticated provider mint or live provider traffic was run for these checks.
- No-write Wrangler dry run: **5,064.30 KiB uncompressed / 1,077.91 KiB gzip**, 80 asset files. Local startup profile: 136.8 ms window, **40.9 ms active** including 1.5 ms GC. This is local startup sampling, not deployed per-request CPU evidence; Free's separate 10 ms request budget still needs deployed observation.
- The adapter's preliminary `getPlatformProxy` warns about the custom DO absent from its temporary proxy. Actual Wrangler preview loads the custom Worker class successfully, as the HTTP and restart checks establish. No extra Worker was created to silence the warning.
- Root agent's Chrome observation: Workers **Free / $0 / Current plan**, 100,000 requests/day and 10 ms CPU; SQLite DO free allowance shown as 100,000 requests/day and 5 GB. Inventory held only the existing `reems-town` Pages project, left untouched; `alo-test` was unused. Root completed authorized OAuth using account/user read and Worker script write scopes plus offline access; no paid interaction or project creation had occurred at this check.
- `scripts/cloudflare-secrets.mjs --upload` is separately guarded, inert on import, refuses CI, verifies the exact configured existing Worker before reading local secrets, and sends only Gemini/passcode JSON over stdin with redacted child logging. Five fixture tests passed; research/implementation agent did not execute an actual upload or read actual key files.
- `npm audit --omit=dev` reports zero advisories. All-dependency audit reports nine moderate build/lint-chain advisories through glob/minimatch; no blanket fix or adapter downgrade was applied.

At that earlier handoff, deployment and public proof were pending; the completed deployment evidence is below. Local preview and desktop automation do not establish physical-phone acceptance.

## Deployed evidence

The authorized Free Worker is https://alo-test.d0deh7.workers.dev, with AloRateLimiter/ALO_LIMITS SQLite storage, static assets and its self-binding. Gemini and tester access values were uploaded only as encrypted runtime secrets. No R2/KV, domain/DNS or other project was created or changed.

The first deployment exposed two adapter details: Static Assets redirected `/offline.html`, so `assets.html_handling` is explicitly `none`; static metadata needed the public `SITE_URL` at build time, now allowlisted from Wrangler vars without importing secrets. [Cloudflare HTML handling](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/)

M3 public headers/CSP/fonts/assets/manifest, unauthenticated invalid-body401, access429 and fresh-process429 after redeployment passed. Real browser Gemini Hold in both directions and Auto returned captions and gated audio; phone-emulated Pause/Resume/End closed every native socket and microphone track. Public Chromium reported zero manifest/installability errors and served the six-asset offline shell from its service worker with zero network sends. Receipts: `docs/qa/deployed/before-design`.

M4 deployment version `3b081b87-8718-4641-b6f8-78edc9154336` uploaded 5065.83 KiB uncompressed / 1078.05 KiB gzip with reported 28 ms startup. Public API success verifies those requests ran within the active Free service; per-request CPU was not independently measured. Windows/adapter preview warnings did not prevent the actual Worker wrapper from exporting the Durable Object. Final public headers, access/401/429, manifest, both Hold directions and Auto passed. One worker-control offline probe timed out; two fresh probes passed without app changes, so the cause remains unresolved. All receipts, including the failed probe and diagnostic repeat, are retained under `docs/qa/deployed/after-design`.
