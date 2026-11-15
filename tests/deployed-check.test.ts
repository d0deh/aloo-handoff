import { describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { deploymentOrigin, parseArguments, runDeployedCheck, safeHeaders } from '../scripts/deployed-check.mjs';
import { securityHeaders, serviceWorkerCacheControl } from '../config/security-headers.mjs';

const origin = 'https://alo-test.d0deh7.workers.dev';
const options = (check: string, followUp = false) => ({ url: origin, check, followUp });
function response(body: string, status = 200, extra: Record<string, string> = {}) {
  return new Response(body, { status, headers: Object.fromEntries([...securityHeaders().map(({ key, value }) => [key, value]), ['Content-Type', 'application/json'], ['Cache-Control', 'no-store, private'], ['X-Alo-Rate-Store', 'sqlite-durable-object'], ...Object.entries(extra)]) });
}
function denial(status: number, error: string, retry?: string) {
  return response(JSON.stringify({ error, token: 'DO-NOT-LOG', transcript: 'DO-NOT-LOG' }), status, retry ? { 'Retry-After': retry } : {});
}
const manifest = { id: '/', start_url: '/', scope: '/', name: 'ألوو', short_name: 'Aloo', display: 'standalone', orientation: 'portrait', lang: 'ar', dir: 'rtl', theme_color: '#FFFFFF', background_color: '#FFFFFF', icons: [
  { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
] };
function resources(url: string) {
  const path = new URL(url).pathname;
  const type = path === '/' || path.endsWith('.html') ? 'text/html' : path.endsWith('.js') ? 'application/javascript' : path.endsWith('.css') ? 'text/css' : path.endsWith('.png') ? 'image/png' : path.endsWith('.svg') ? 'image/svg+xml' : path.endsWith('.woff2') ? 'font/woff2' : path.endsWith('.ico') ? 'image/x-icon' : path.endsWith('.txt')?'text/plain':path.endsWith('.xml')?'application/xml':'application/json';
  const body = path === '/' ? `<meta property="og:image" content="${origin}/opengraph.png"/><link href="/_next/static/media/fixture.woff2"/><link href="https://external.invalid/ignored.woff2"/>PRIVATE-PAGE-CONTENT` : path === '/manifest.webmanifest' ? JSON.stringify(manifest) : path==='/robots.txt'?`Sitemap: ${origin}/sitemap.xml`:path==='/sitemap.xml'?['/','/privacy','/terms'].map(suffix=>`<loc>${origin}${suffix}</loc>`).join(''):'{}';
  return response(body, 200, { 'Content-Type': type, 'Cache-Control': path === '/sw.js' ? serviceWorkerCacheControl : path.startsWith('/_next/static/') ? 'public, max-age=31536000, immutable' : 'no-store, private' });
}

describe('deployed checks remain explicit and credential-free', () => {
  it('keeps preview reports in the redesign phase and rejects unrelated Workers',()=>{
    const preview='https://alo-next.d0deh7.workers.dev';
    expect(parseArguments(['--url',preview,'--phase','fix','--check','headers'])).toMatchObject({url:preview,phase:'fix'});
    expect(parseArguments(['--url',preview,'--phase','layout','--check','headers'])).toMatchObject({url:preview,phase:'layout'});
    expect(()=>parseArguments(['--url',origin,'--phase','layout','--check','headers'])).toThrow('origin_phase_mismatch');
    expect(()=>parseArguments(['--url',origin,'--phase','fix','--check','headers'])).toThrow('origin_phase_mismatch');
    expect(parseArguments(['--url',preview,'--phase','redesign','--check','headers'])).toMatchObject({url:preview,phase:'redesign'});
    expect(()=>parseArguments(['--url',preview,'--check','headers'])).toThrow('origin_phase_mismatch');
    expect(()=>parseArguments(['--url',origin,'--phase','redesign','--check','headers'])).toThrow('origin_phase_mismatch');
    expect(()=>deploymentOrigin('https://unrelated.d0deh7.workers.dev')).toThrow('invalid_deployment_url');
  });
  it('requires an HTTPS workers.dev origin and rejects ambiguous CLI flags before IO', () => {
    expect(parseArguments(['--url', origin, '--check', 'headers'])).toEqual({ url: origin, check: 'headers', phase: 'initial', followUp: false });
    for (const url of ['http://alo.example.workers.dev', 'https://example.com', `${origin}/path`, `${origin}?secret=x`, 'https://user:password@alo.example.workers.dev', 'https://alo.example.workers.dev:8443', 'https://workers.dev']) expect(() => deploymentOrigin(url)).toThrow('invalid_deployment_url');
    for (const args of [['--checks', 'headers'], ['--check', 'headers', '--check', 'limits'], ['--check', 'headers', '--follow-up'], ['--check', 'headers', '--phase', '../escape'], ['--check', 'header'], ['--check', 'headers', '--report', 'x']]) expect(() => parseArguments(['--url', origin, ...args])).toThrow();
  });
  it('importing is inert in a guarded subprocess', () => {
    const script = `process.loadEnvFile=()=>{throw Error('environment read')}; globalThis.fetch=()=>{throw Error('network')}; process.env=new Proxy(process.env,{get(target,key){if(/API_KEY|PASSCODE/.test(String(key)))throw Error('credential read');return Reflect.get(target,key)}}); await import('./scripts/deployed-check.mjs'); console.log('inert');`;
    const child = spawnSync(process.execPath, ['--experimental-strip-types', '--import', './tests/no-external-network.ts', '--input-type=module', '-e', script], { encoding: 'utf8' });
    expect(child.status).toBe(0); expect(child.stdout.trim()).toBe('inert');
  });
  it('checks exact production policy, assets, fonts and static manifest without retaining page bodies', async () => {
    const fetcher = vi.fn(async (url: string) => resources(url));
    const report = await runDeployedCheck(options('headers'), fetcher);
    expect(report.passed).toBe(true); expect(report.records).toHaveLength(20);
    expect(report.providerCalls).toBe(0); expect(JSON.stringify(report)).not.toContain('PRIVATE-PAGE-CONTENT');
    expect(fetcher.mock.calls.every(([url]) => url.startsWith(origin + '/'))).toBe(true);
    expect(report.records.find(record => record.path === '/sw.js')?.checks).toContainEqual({ name: 'service-worker-no-cache', pass: true });
  });
  it('rejects preview metadata accidentally compiled with the production origin',async()=>{
    const preview='https://alo-next.d0deh7.workers.dev';
    const report=await runDeployedCheck({url:preview,check:'headers'},async(url:string)=>resources(url));
    expect(report.passed).toBe(false);
    expect(report.records.flatMap(record=>record.checks.filter(check=>!check.pass).map(check=>check.name))).toEqual(expect.arrayContaining(['social-image-origin','metadata-origin']));
  });
  it('fails CSP drift, cached workers, invalid manifests, absent fonts and wrong MIME independently', async () => {
    const report = await runDeployedCheck(options('headers'), async (url: string) => {
      const path = new URL(url).pathname;
      if (path === '/') return response('<html></html>', 200, { 'Content-Type': 'text/html', 'Content-Security-Policy': "default-src *" });
      if (path === '/manifest.webmanifest') return response(JSON.stringify({ ...manifest, scope: '/other/', icons: [] }));
      if (path === '/sw.js') return response('{}', 200, { 'Content-Type': 'text/html', 'Cache-Control': 'public, max-age=10000' });
      return resources(url);
    });
    expect(report.passed).toBe(false);
    const failures = report.records.flatMap(record => record.checks.filter(check => !check.pass).map(check => check.name));
    expect(failures).toEqual(expect.arrayContaining(['content-security-policy', 'self-hosted-fonts-found', 'manifest-shell', 'content-type', 'service-worker-no-cache']));
  });
  it('rejects an offline-shell redirect without following an off-origin Location', async () => {
    const fetcher = vi.fn(async (url: string, init: RequestInit) => {
      expect(init.redirect).toBe('manual');
      if (new URL(url).pathname === '/offline.html') return response('', 307, { 'Content-Type': 'text/html', Location: 'https://unrelated.invalid/offline' });
      return resources(url);
    });
    const report = await runDeployedCheck(options('headers'), fetcher);
    expect(report.passed).toBe(false);
    const offline = report.records.find(record => record.path === '/offline.html');
    expect(offline && 'status' in offline ? offline.status : undefined).toBe(307);
    expect(offline?.checks).toContainEqual({ name: 'status-200', pass: false });
    expect(fetcher.mock.calls.every(([url]) => url.startsWith(origin + '/'))).toBe(true);
    expect(JSON.stringify(report)).not.toContain('unrelated.invalid');
  });
  it('sends invalid JSON with exact same Origin and no cookies; requires 401 before parsing', async () => {
    const fetcher = vi.fn(async () => denial(401, 'tester_access_required'));
    const report = await runDeployedCheck(options('unauthenticated'), fetcher);
    expect(report.passed).toBe(true);
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(`${origin}/api/session`, expect.objectContaining({ method: 'POST', body: '{invalid-json', headers: { Origin: origin, 'Content-Type': 'application/json' }, redirect: 'manual', credentials: 'omit', cache: 'no-store', signal: expect.any(AbortSignal) }));
    expect(JSON.stringify(report)).not.toContain('DO-NOT-LOG');
    const wrong = await runDeployedCheck(options('unauthenticated'), async () => denial(400, 'invalid_request'));
    expect(wrong.passed).toBe(false); expect(JSON.stringify(wrong)).not.toContain('invalid_request');
  });
  it('retains only allowlisted public headers and never logs response/exception details', async () => {
    const headers = new Headers({ 'Set-Cookie': 'secret=hidden', Authorization: 'Bearer hidden', 'X-Token': 'hidden', 'CF-Ray': '1234567890abcdef-RUH', 'CF-Cache-Status': 'DYNAMIC', 'X-Alo-Rate-Store': 'sqlite-durable-object', 'Retry-After': '600' });
    expect(safeHeaders(headers)).toEqual({ 'cf-ray': '1234567890abcdef-RUH', 'cf-cache-status': 'DYNAMIC', 'x-alo-rate-store': 'sqlite-durable-object', 'retry-after': '600' });
    const report = await runDeployedCheck(options('unauthenticated'), async () => { throw new Error('secret credential exception'); });
    expect(report.passed).toBe(false); expect(JSON.stringify(report)).not.toMatch(/secret|credential exception/); expect(report.records[0]).toHaveProperty('error', 'request_failed');
  });
  it('caps incorrect access attempts at six plus a denial and observes persistence on an explicit follow-up', async () => {
    let count = 0;
    const fetcher = vi.fn(async (_url: string, init: RequestInit) => {
      expect(init.body).toBe('{"passcode":""}');
      return ++count > 6 ? denial(429, 'rate_limited', '600') : denial(401, 'invalid_passcode');
    });
    const first = await runDeployedCheck(options('limits'), fetcher);
    expect(first.passed).toBe(true); expect(count).toBe(7);
    const second = await runDeployedCheck(options('limits', true), fetcher);
    expect(second.passed).toBe(true); expect(count).toBe(8);
    expect(second.limitsCaveat).toContain('do not prove');
    expect(second.records.at(-1)?.checks).toEqual([{ name: 'separate-process-limit-persists', pass: true }]);
  });
  it('does not retry a missing limit, global limit, unexpected success, redirect, or unavailable store', async () => {
    const neverLimits = vi.fn(async () => denial(401, 'invalid_passcode'));
    expect((await runDeployedCheck(options('limits'), neverLimits)).passed).toBe(false); expect(neverLimits).toHaveBeenCalledTimes(7);
    const followUp = vi.fn(async () => denial(401, 'invalid_passcode'));
    expect((await runDeployedCheck(options('limits', true), followUp)).passed).toBe(false); expect(followUp).toHaveBeenCalledOnce();
    for (const [status, code] of [[429, 'global_access_rate_limited'], [200, ''], [302, ''], [503, 'rate_store_unavailable']] as const) {
      const fetcher = vi.fn(async () => denial(status, code, '3600'));
      expect((await runDeployedCheck(options('limits'), fetcher)).passed).toBe(false); expect(fetcher).toHaveBeenCalledOnce();
    }
  });
});
