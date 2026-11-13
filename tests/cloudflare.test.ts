import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { CloudflareRateLimitStore } from '../src/server/cloudflare';
import { ACCESS_COOKIE, clientKey, MemoryRateLimitStore, rateStore, signAccess } from '../src/server/access';
import { POST as mint } from '../src/app/api/session/route';

vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: vi.fn() }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
const context = (env: unknown) => vi.mocked(getCloudflareContext).mockReturnValue({ env } as ReturnType<typeof getCloudflareContext>);
const request = (ip: string) => new NextRequest('https://alo.example/api/access', { headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': ip, 'x-vercel-forwarded-for': ip } });

describe('Cloudflare trust boundary', () => {
  it('ignores Cloudflare headers outside the configured runtime, while preserving Vercel', () => {
    vi.stubEnv('VERCEL', ''); vi.stubEnv('DEPLOYMENT_PLATFORM', '');
    expect(clientKey(request('192.0.2.1'))).toBe(clientKey(request('192.0.2.2')));
    expect(getCloudflareContext).not.toHaveBeenCalled();
    vi.stubEnv('VERCEL', '1');
    expect(clientKey(request('192.0.2.1'))).not.toBe(clientKey(request('192.0.2.2')));
  });
  it('uses only a validated CF address with a real configured binding and hashes it', () => {
    vi.stubEnv('DEPLOYMENT_PLATFORM', 'cloudflare'); vi.stubEnv('VERCEL', '');
    context({ ALO_LIMITS: { getByName: vi.fn() } });
    const a = request('192.0.2.1'), b = request('192.0.2.1');
    b.headers.set('x-forwarded-for', '192.0.2.99'); b.headers.set('x-vercel-forwarded-for', '192.0.2.98');
    expect(clientKey(a)).toBe(clientKey(b)); expect(clientKey(a)).toMatch(/^[a-f0-9]{64}$/);
    expect(clientKey(a)).not.toBe(clientKey(request('192.0.2.2')));
    expect(clientKey(request('::1'))).not.toBe(clientKey(a));
    expect(clientKey(request('bad'))).toBe(clientKey(request('192.0.2.1, 192.0.2.2')));
  });
  it('fails closed on missing context or binding instead of selecting memory or Redis', () => {
    vi.stubEnv('DEPLOYMENT_PLATFORM', 'cloudflare');
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://fixture.invalid'); vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'fixture');
    vi.mocked(getCloudflareContext).mockImplementation(() => { throw new Error('private context error'); });
    expect(() => rateStore()).toThrow('rate_store_unavailable');
    context({}); expect(() => rateStore()).toThrow('rate_store_unavailable');
    expect(() => clientKey(request('192.0.2.1'))).toThrow('rate_store_unavailable');
  });
  it('selects the shared store only on Cloudflare', () => {
    vi.stubEnv('DEPLOYMENT_PLATFORM', 'cloudflare'); context({ ALO_LIMITS: { getByName: vi.fn() } });
    expect(rateStore()).toBeInstanceOf(CloudflareRateLimitStore);
    vi.stubEnv('DEPLOYMENT_PLATFORM', ''); vi.stubEnv('UPSTASH_REDIS_REST_URL', ''); vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    expect(rateStore()).toBeInstanceOf(MemoryRateLimitStore);
  });
});

describe('Cloudflare RateLimitStore interface', () => {
  it('uses one named object for all IP/global keys and preserves amount and TTL', async () => {
    const take = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const getByName = vi.fn(() => ({ take, takeWithRetry:vi.fn() })); const store = new CloudflareRateLimitStore({ getByName });
    expect(await store.take('mint:hash', 6, 600, 2)).toBe(true);
    expect(await store.take('access:global', 60, 3600)).toBe(false);
    expect(getByName.mock.calls).toEqual([['alo-limits'], ['alo-limits']]);
    expect(take.mock.calls).toEqual([['mint:hash', 6, 600, 2], ['access:global', 60, 3600, 1]]);
  });
  it('redacts RPC errors and rejects malformed replies, with no local fallback', async () => {
    const take = vi.fn().mockRejectedValueOnce(new Error('private binding details')).mockResolvedValueOnce(1);
    const store = new CloudflareRateLimitStore({ getByName: () => ({ take, takeWithRetry:vi.fn() }) });
    await expect(store.take('daily:2026-11-12', 100, 86400, 2)).rejects.toMatchObject({ code: 'rate_store_unavailable', status: 503 });
    await expect(store.take('daily:2026-11-12', 100, 86400, 2)).rejects.toMatchObject({ code: 'rate_store_unavailable', status: 503 });
  });
  it('forwards the atomic remaining wait and fails closed on invalid countdowns',async()=>{
    const takeWithRetry=vi.fn().mockResolvedValue({allowed:false,retryAfterSeconds:172});
    const store=new CloudflareRateLimitStore({getByName:()=>({take:vi.fn(),takeWithRetry})});
    expect(await store.takeWithRetry('mint:hash',30,600,2)).toEqual({allowed:false,retryAfterSeconds:172});
    expect(takeWithRetry).toHaveBeenCalledWith('mint:hash',30,600,2);
    takeWithRetry.mockResolvedValue({allowed:false,retryAfterSeconds:0});
    await expect(store.takeWithRetry('mint:hash',30,600,2)).rejects.toMatchObject({code:'rate_store_unavailable'});
  });
  it('denies an authenticated HTTP mint on a DO outage before any provider request', async () => {
    vi.stubEnv('DEPLOYMENT_PLATFORM','cloudflare'); vi.stubEnv('TESTER_PASSCODE','fixture-pass'); vi.stubEnv('GEMINI_API_KEY','fixture-key');
    context({ALO_LIMITS:{getByName:()=>({take:async()=>{throw new Error('private upstream details');}})}});
    const fetcher=vi.fn(); vi.stubGlobal('fetch',fetcher);
    const req=new NextRequest('https://alo.example/api/session',{method:'POST',headers:{origin:'https://alo.example','content-type':'application/json','cf-connecting-ip':'192.0.2.1',cookie:`${ACCESS_COOKIE}=${signAccess('fixture-pass')}`},body:JSON.stringify({provider:'gemini',a:'en',b:'ar'})});
    const response=await mint(req);
    expect(response.status).toBe(503); expect(await response.json()).toEqual({error:'rate_store_unavailable'});
    expect(fetcher).not.toHaveBeenCalled();
  });
});
