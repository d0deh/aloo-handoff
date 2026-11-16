// Explicit deployment checks only. Importing this module reads no environment or network.
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { qaEvidencePath } from './evidence-paths.mjs';
import { securityHeaders, serviceWorkerCacheControl } from '../config/security-headers.mjs';
import {DEPLOYMENT_ORIGINS,DEPLOYMENT_TARGETS} from './deployment-targets.mjs';

const expectedHeaders = securityHeaders(false);
const errorCodes = new Set(['tester_access_required', 'invalid_passcode', 'rate_limited', 'global_access_rate_limited']);
export function deploymentOrigin(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('invalid_deployment_url'); }
  if (!DEPLOYMENT_ORIGINS.includes(url.origin) || url.port || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('invalid_deployment_url');
  return url.origin;
}
export function parseArguments(args) {
  const options = { url: '', check: '', phase: 'initial', followUp: false };
  const seen = new Set();
  for (let index = 0; index < args.length; index++) {
    const flag = args[index];
    if (seen.has(flag)) throw new Error('duplicate_argument');
    seen.add(flag);
    if (flag === '--track-evidence') { Object.assign(options, { trackEvidence: true }); continue; }
    if (flag === '--follow-up') { options.followUp = true; continue; }
    if (!['--url', '--check', '--phase'].includes(flag) || !args[index + 1] || args[index + 1].startsWith('--')) throw new Error('invalid_arguments');
    options[flag.slice(2)] = args[++index];
  }
  options.url = deploymentOrigin(options.url);
  if (!['headers', 'unauthenticated', 'limits'].includes(options.check) || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(options.phase) || options.followUp && options.check !== 'limits') throw new Error('invalid_arguments');
  if((options.url===DEPLOYMENT_TARGETS['alo-next'].origin)!==(['redesign','fix','layout'].includes(options.phase)))throw Error('origin_phase_mismatch');
  return options;
}
export function safeHeaders(headers) {
  const result = {};
  for (const { key } of expectedHeaders) {
    const value = headers.get(key);
    if (value !== null) result[key.toLowerCase()] = value.slice(0, 4096);
  }
  for (const key of ['cache-control', 'content-type', 'pragma']) {
    const value = headers.get(key);
    if (value !== null) result[key] = value.slice(0, 256);
  }
  const ray = headers.get('cf-ray');
  if (ray && /^[a-f0-9]{16,32}-[A-Z]{3}$/i.test(ray)) result['cf-ray'] = ray;
  const cache = headers.get('cf-cache-status');
  if (cache && /^(HIT|MISS|DYNAMIC|BYPASS|EXPIRED|STALE|UPDATING|REVALIDATED)$/.test(cache)) result['cf-cache-status'] = cache;
  if (headers.get('x-alo-rate-store') === 'sqlite-durable-object') result['x-alo-rate-store'] = 'sqlite-durable-object';
  const retry = headers.get('retry-after');
  if (retry && /^\d{1,6}$/.test(retry)) result['retry-after'] = retry;
  return result;
}
function headerChecks(response, api = false) {
  const checks = expectedHeaders.map(({ key, value }) => ({ name: key.toLowerCase(), pass: response.headers.get(key) === value }));
  if (api) checks.push({ name: 'private-no-store', pass: /\bno-store\b/.test(response.headers.get('cache-control') ?? '') && /\bprivate\b/.test(response.headers.get('cache-control') ?? '') }, { name: 'durable-object-store', pass: response.headers.get('x-alo-rate-store') === 'sqlite-durable-object' });
  return checks;
}
function manifestChecks(manifest) {
  const icons = Array.isArray(manifest?.icons) ? manifest.icons : [];
  return [{ name: 'manifest-shell', pass: !!manifest && manifest.id === '/' && manifest.start_url === '/' && manifest.scope === '/' && manifest.display === 'standalone' && manifest.orientation === 'portrait' && manifest.lang === 'ar' && manifest.dir === 'rtl' && typeof manifest.name === 'string' && !!manifest.name.trim() && typeof manifest.short_name === 'string' && !!manifest.short_name.trim() },
    { name: 'manifest-theme', pass: /^#[a-f0-9]{6}$/i.test(manifest?.theme_color ?? '') && manifest.theme_color === manifest.background_color },
    ...[['/icon-192.png', '192x192', 'any'], ['/icon-512.png', '512x512', 'any'], ['/icon-maskable-512.png', '512x512', 'maskable']].map(([src, sizes, purpose]) => ({ name: `manifest-${purpose}-${sizes}`, pass: icons.some(icon => icon.src === src && icon.sizes === sizes && icon.type === 'image/png' && icon.purpose === purpose) }))];
}
const resources = [
  ['/', /text\/html/], ['/api/access', /application\/json/], ['/manifest.webmanifest', /application\/(manifest\+json|json)/],
  ['/robots.txt', /text\/plain/], ['/sitemap.xml', /(application|text)\/xml/],
  ['/sw.js', /(application|text)\/javascript/], ['/capture-worklet.js', /(application|text)\/javascript/], ['/openai-audio-worklet.js', /(application|text)\/javascript/],
  ['/offline.html', /text\/html/], ['/offline.css', /text\/css/], ['/offline.js', /(application|text)\/javascript/], ['/icon.svg', /image\/svg\+xml/],
  ['/icon-192.png', /image\/png/], ['/icon-512.png', /image\/png/], ['/icon-maskable-512.png', /image\/png/], ['/apple-touch-icon.png', /image\/png/],
  ['/favicon.ico', /image\/(x-icon|vnd.microsoft.icon)/], ['/offline-fonts/latin.woff2', /(font\/woff2|application\/font-woff2)/], ['/offline-fonts/arabic.woff2', /(font\/woff2|application\/font-woff2)/],
];
/** @param {{url:string,check:string,followUp?:boolean}} options
 * @param {(url:string,init:RequestInit)=>Promise<Response>} [fetcher] */
export async function runDeployedCheck(options, fetcher = globalThis.fetch) {
  const origin = deploymentOrigin(options.url);
  if (!['headers', 'unauthenticated', 'limits'].includes(options.check) || options.followUp && options.check !== 'limits') throw new Error('invalid_arguments');
  const records = [];
  async function request(path, init = {}, mime, extra = []) {
    let response;
    try { response = await fetcher(`${origin}${path}`, { ...init, redirect: 'manual', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15_000) }); }
    catch { records.push({ path, status: null, headers: {}, checks: [{ name: 'request-completed', pass: false }], error: 'request_failed' }); return null; }
    const record = { path, status: response.status, headers: safeHeaders(response.headers), checks: [...headerChecks(response, path.startsWith('/api/')), ...extra] };
    if (mime) record.checks.push({ name: 'content-type', pass: mime.test(response.headers.get('content-type') ?? '') });
    records.push(record);
    return { response, record };
  }
  async function denial(path, body) {
    const item = await request(path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body }, /application\/json/);
    if (!item) return null;
    let code = 'unrecognized_error';
    try { const payload = await item.response.json(); if (errorCodes.has(payload?.error)) code = payload.error; } catch {}
    item.record.error = code;
    return item;
  }
  if (options.check === 'headers') {
    for (const [path, mime] of resources) {
      const item = await request(path, {}, mime);
      if (!item) continue;
      item.record.checks.push({ name: 'status-200', pass: item.response.status === 200 });
      if (path === '/sw.js') item.record.checks.push({ name: 'service-worker-no-cache', pass: item.response.headers.get('cache-control') === serviceWorkerCacheControl });
      if (path === '/manifest.webmanifest') {
        try { item.record.checks.push(...manifestChecks(await item.response.json())); }
        catch { item.record.checks.push({ name: 'manifest-json', pass: false }); }
      } else if (path === '/') {
        // Only same-origin Next font paths are followed; page text is never reported.
        let body = ''; try { body = await item.response.text(); } catch {}
        const imageTags=body.match(/<meta\b[^>]*property=["']og:image["'][^>]*>/g)??[];
        item.record.checks.push({name:'social-image-origin',pass:imageTags.some(tag=>tag.includes(`content="${origin}/opengraph.png"`)||tag.includes(`content='${origin}/opengraph.png'`))});
        const fonts = [...new Set(body.match(/\/_next\/static\/media\/[a-zA-Z0-9._-]+\.woff2/g) ?? [])].slice(0, 8);
        item.record.checks.push({ name: 'self-hosted-fonts-found', pass: fonts.length > 0 });
        for (const font of fonts) {
          const fontItem = await request(font, {}, /font\/woff2|application\/font-woff2/);
          if (fontItem) fontItem.record.checks.push({ name: 'status-200', pass: fontItem.response.status === 200 }, { name: 'immutable-static-cache', pass: /max-age=31536000/.test(fontItem.response.headers.get('cache-control') ?? '') && /\bimmutable\b/.test(fontItem.response.headers.get('cache-control') ?? '') });
        }
      } else if(path==='/robots.txt'||path==='/sitemap.xml'){
        let body='';try{body=await item.response.text();}catch{}
        const locations=[...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
        item.record.checks.push({name:'metadata-origin',pass:path==='/robots.txt'?body.split(/\r?\n/).includes(`Sitemap: ${origin}/sitemap.xml`):locations.length===3&&['/','/privacy','/terms'].every(suffix=>locations.includes(origin+suffix))});
      } else await item.response.body?.cancel().catch(() => {});
    }
  } else if (options.check === 'unauthenticated') {
    const item = await denial('/api/session', '{invalid-json');
    if (item) item.record.checks.push({ name: 'auth-before-invalid-body', pass: item.response.status === 401 && item.record.error === 'tester_access_required' });
  } else {
    // Seven requests maximum: six incorrect attempts, then one expected denial.
    // Follow-up is a separate explicit process invocation and sends only one.
    let limited = false;
    for (let index = 0; index < (options.followUp ? 1 : 7); index++) {
      const item = await denial('/api/access', JSON.stringify({ passcode: '' }));
      if (!item) break;
      const isLimit = item.response.status === 429 && item.record.error === 'rate_limited' && item.response.headers.get('retry-after') === '600';
      item.record.checks.push({ name: 'expected-access-denial', pass: isLimit || !options.followUp && index < 6 && item.response.status === 401 && item.record.error === 'invalid_passcode' });
      if (isLimit) { limited = true; break; }
      if (item.response.status !== 401 || item.record.error !== 'invalid_passcode') break;
    }
    records.push({ path: '/api/access', checks: [{ name: options.followUp ? 'separate-process-limit-persists' : 'per-ip-limit-observed', pass: limited }] });
  }
  return { checkedAt: new Date().toISOString(), origin, check: options.check, followUp: !!options.followUp, passed: records.length > 0 && records.every(record => record.checks.every(check => check.pass)), providerCalls: 0,
    limitsCaveat: options.check === 'limits' ? 'A follow-up process can establish persistence across clients. Requests do not prove they ran in distinct Worker isolates; the public store header is deployment configuration evidence.' : undefined,
    installabilityCaveat: options.check === 'headers' ? 'Static manifest/resource checks only; browser installability is verified by the separate browser harness.' : undefined, records };
}
export async function main(args = process.argv.slice(2)) {
  const options = parseArguments(args);
  const report = await runDeployedCheck(options);
  const directory = resolve(qaEvidencePath('deployed', 'trackEvidence' in options), options.phase);
  await mkdir(directory, { recursive: true });
  const path = resolve(directory, `${options.check}${options.followUp ? '-follow-up' : ''}.json`);
  await writeFile(path, JSON.stringify(report, null, 2) + '\n');
  console.log(`${options.check}: ${report.passed ? 'passed' : 'failed'}; safe report: ${path}`);
  if (!report.passed) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => { console.error('Deployment check failed; no response body or credentials logged.'); process.exitCode = 1; });
}
