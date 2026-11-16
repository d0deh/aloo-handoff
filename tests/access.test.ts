import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { createHmac } from 'node:crypto';
import { ACCESS_COOKIE, ACCESS_SECONDS, MemoryRateLimitStore, RedisRateLimitStore, clientKey, equalSecret, limitAccess, limitMint, rateStore, requireAccess, signAccess, validAccess } from '../src/server/access';
import { GET as accessStatus, POST as access } from '../src/app/api/access/route';
import { POST as session } from '../src/app/api/session/route';
import { checkRequest, errorResponse } from '../src/server/http';
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const request = (path: string, body: unknown, cookie?: string) => new NextRequest(`https://test.example/api/${path}`, { method: 'POST', headers: { origin: 'https://test.example', 'content-type': 'application/json', ...(cookie ? { cookie: `${ACCESS_COOKIE}=${cookie}` } : {}) }, body: JSON.stringify(body) });
const pair = { provider: 'gemini', a: 'ar', b: 'en' };
describe('tester gate', () => {
  it.each(['a','b'] as const)('mints exactly one opposite-target credential for replacement side %s',async side=>{
    vi.stubEnv('TESTER_PASSCODE','fixture-pass');vi.stubEnv('GEMINI_API_KEY','fixture-key');
    const fetcher=vi.fn().mockImplementation(async()=>new Response(JSON.stringify({name:'auth_tokens/single'})));
    vi.stubGlobal('fetch',fetcher);
    const response=await session(request('session',{...pair,side},signAccess('fixture-pass')));
    expect(response.status).toBe(200);expect(fetcher).toHaveBeenCalledOnce();
    const body=await response.json();expect(Object.keys(body)).toEqual([side==='a'?'toB':'toA']);
    expect(body[side==='a'?'toB':'toA']).toMatchObject({token:'auth_tokens/single',target:side==='a'?'en':'ar'});
    const mint=JSON.parse(fetcher.mock.calls[0][1].body);expect(mint.uses).toBe(1);
    expect(mint.bidiGenerateContentSetup.generationConfig.translationConfig.targetLanguageCode).toBe(side==='a'?'en':'ar');
  });
  it('charges singleton replacements one unit and refuses a pair when only one IP or daily unit remains',async()=>{
    const req=request('session',pair),now=Date.now();let store=new MemoryRateLimitStore();
    for(let index=0;index<29;index++)await limitMint(req,store,now,1);
    await expect(limitMint(req,store,now,2)).rejects.toMatchObject({status:429});
    await expect(limitMint(req,store,now,1)).resolves.toBeUndefined();
    await expect(limitMint(req,store,now,1)).rejects.toMatchObject({status:429});
    vi.stubEnv('DAILY_SESSION_BUDGET','3');store=new MemoryRateLimitStore();
    await limitMint(req,store,now,2);
    await expect(limitMint(req,store,now,2)).rejects.toMatchObject({code:'daily_budget_exhausted'});
    await expect(limitMint(req,store,now,1)).resolves.toBeUndefined();
    await expect(limitMint(req,store,now,1)).rejects.toMatchObject({code:'daily_budget_exhausted'});
  });
  it.each([false,true])('reports only provider availability booleans before Start with access=%s',async signedIn=>{
    vi.stubEnv('TESTER_PASSCODE','fixture-pass');
    vi.stubEnv('OPENAI_API_KEY','');vi.stubEnv('GEMINI_API_KEY','fixture-secret-not-for-client');
    const req=new NextRequest('https://test.example/api/access',{headers:signedIn?{cookie:`${ACCESS_COOKIE}=${signAccess('fixture-pass')}`}:{}});
    const response=await accessStatus(req);
    expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toContain('no-store');
    expect(await response.json()).toEqual({access:signedIn,providers:{openai:false,gemini:true,'gpt-live':false}});
    vi.stubEnv('OPENAI_API_KEY','fixture-openai-secret');vi.stubEnv('GEMINI_API_KEY',' \t ');
    expect(await (await accessStatus(req)).json()).toEqual({access:signedIn,providers:{openai:true,gemini:false,'gpt-live':true}});
  });
  it('accepts the browser-facing Host when Next exposes the bind address', () => {
    const req = new NextRequest('http://0.0.0.0:3000/api/access', { headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json' } });
    expect(() => checkRequest(req)).not.toThrow();
    req.headers.set('origin', 'https://attacker.example'); expect(() => checkRequest(req)).toThrow('invalid_origin');
  });
  it('refuses production mints without configuration or a valid signed cookie before any provider call', async () => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('TESTER_PASSCODE', ''); vi.stubEnv('GEMINI_API_KEY', 'fixture-key');
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    expect((await session(request('session', pair))).status).toBe(503);
    vi.stubEnv('TESTER_PASSCODE', 'fixture-pass');
    expect((await session(request('session', pair))).status).toBe(401);
    expect((await session(request('session', pair, 'forged'))).status).toBe(401);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('rejects changed, expired, future and rotated-passcode cookies', () => {
    const now = 1000000; const signed = signAccess('pass', now);
    expect(validAccess(signed, 'pass', now)).toBe(true);
    expect(validAccess(`${signed}x`, 'pass', now)).toBe(false);
    expect(validAccess(signed, 'changed', now)).toBe(false);
    expect(validAccess(signed, 'pass', now + ACCESS_SECONDS * 1000)).toBe(false);
    expect(validAccess(signAccess('pass', now + 100000), 'pass', now)).toBe(false);
    expect(equalSecret('short', 'different-length')).toBe(false);
  });
  it('requires an Aloo cookie and signature instead of accepting a pre-rename tester session', () => {
    const passcode = 'fixture-pass'; const now = Date.now();
    vi.stubEnv('TESTER_PASSCODE', passcode);
    const expires = String(Math.floor(now / 1000) + ACCESS_SECONDS);
    const legacySignature = createHmac('sha256', passcode).update(`tarjimak-access:${expires}`).digest('base64url');
    const legacy = `${expires}.${legacySignature}`;
    expect(ACCESS_COOKIE).toBe('__Host-alo-access');
    expect(validAccess(legacy, passcode, now)).toBe(false);
    expect(() => requireAccess(request('session', pair, legacy))).toThrow('tester_access_required');
    const signed = signAccess(passcode, now);
    const oldName = new NextRequest('https://test.example/api/session', { headers: { cookie: `__Host-tarjimak-access=${signed}` } });
    expect(oldName.cookies.get('__Host-tarjimak-access')?.value).toBe(signed);
    expect(() => requireAccess(oldName)).toThrow('tester_access_required');
    expect(() => requireAccess(request('session', pair, signed))).not.toThrow();
  });
  it('rejects unauthenticated invalid bodies before reading or validating them', async () => {
    vi.stubEnv('TESTER_PASSCODE', 'fixture-pass');
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    for (const body of ['{broken', JSON.stringify({ provider: 'invalid' })]) {
      const req = new NextRequest('https://test.example/api/session', { method: 'POST', headers: { origin: 'https://test.example', 'content-type': 'application/json' }, body });
      const response = await session(req);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: 'tester_access_required' });
      expect(req.bodyUsed).toBe(false);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('exchanges a passcode for an HttpOnly Secure Strict cookie and rate limits guesses', async () => {
    vi.stubEnv('TESTER_PASSCODE', 'fixture-pass');
    const response = await access(request('access', { passcode: 'fixture-pass' }));
    expect(response.status).toBe(200);
    const cookie = response.headers.get('set-cookie')!;
    expect(cookie).toMatch(/^__Host-alo-access=/);
    expect(cookie).toContain('HttpOnly'); expect(cookie).toContain('Secure'); expect(cookie).toContain('SameSite=strict');
    expect(response.headers.get('cache-control')).toContain('no-store');
    for (let i = 0; i < 5; i++) expect((await access(request('access', { passcode: 'wrong' }))).status).toBe(401);
    const limited = await access(request('access', { passcode: 'fixture-pass' }));
    expect(limited.status).toBe(429); expect(limited.headers.get('retry-after')).toBe('600');
  });
});
describe('global access attempts', () => {
  it('caps different IPs at sixty attempts and resets after one hour', async () => {
    vi.stubEnv('VERCEL', '1');
    let now = 0; const store = new MemoryRateLimitStore(() => now);
    const req = (index: number) => {
      const value = request('access', { passcode: 'wrong' });
      value.headers.set('x-vercel-forwarded-for', `192.0.2.${index}`);
      return value;
    };
    const attempts = await Promise.allSettled(Array.from({ length: 61 }, (_, index) => limitAccess(req(index), store)));
    expect(attempts.filter(result => result.status === 'fulfilled')).toHaveLength(60);
    expect(attempts[60]).toMatchObject({ status: 'rejected', reason: { code: 'global_access_rate_limited', status: 429 } });
    now = 3599999;
    await expect(limitAccess(req(100), store)).rejects.toMatchObject({ status: 429 });
    now = 3600000;
    await expect(limitAccess(req(100), store)).resolves.toBeUndefined();
  });
  it('does not let sixty attempts from one IP exhaust the global bucket for another IP', async () => {
    vi.stubEnv('VERCEL','1');
    const store = new MemoryRateLimitStore(); const req = request('access', {passcode:'wrong'});
    req.headers.set('x-vercel-forwarded-for','192.0.2.1');
    for(let index=0;index<60;index++) {
      if(index<6) await limitAccess(req,store);
      else await expect(limitAccess(req,store)).rejects.toMatchObject({code:'rate_limited',status:429});
    }
    req.headers.set('x-vercel-forwarded-for','192.0.2.2');
    await expect(limitAccess(req,store)).resolves.toBeUndefined();
  });
  it('returns HTTP 429 and an hour retry hint when the shared global counter denies access', async () => {
    vi.stubEnv('TESTER_PASSCODE', 'fixture-pass');
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://fixture.upstash.io'); vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'fixture-token');
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({result:[1,0]}))).mockResolvedValueOnce(new Response(JSON.stringify({result:[0,3600]})));
    vi.stubGlobal('fetch', fetcher);
    const response = await access(request('access', { passcode: 'fixture-pass' }));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'global_access_rate_limited' });
    expect(response.headers.get('retry-after')).toBe('3600');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetcher.mock.calls[1][1].body).slice(2)).toEqual([1, 'alo:access:global', 1, 60, 3600]);
  });
});

describe('mint limits', () => {
  it('returns the shared-store wait from the authenticated session endpoint before provider calls',async()=>{
    vi.stubEnv('TESTER_PASSCODE','fixture-pass');vi.stubEnv('GEMINI_API_KEY','fixture-key');
    vi.stubEnv('UPSTASH_REDIS_REST_URL','https://fixture.upstash.io');vi.stubEnv('UPSTASH_REDIS_REST_TOKEN','fixture-token');
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({result:[0,137]})));vi.stubGlobal('fetch',fetcher);
    const response=await session(request('session',pair,signAccess('fixture-pass')));
    expect(response.status).toBe(429);expect(response.headers.get('retry-after')).toBe('137');
    expect(await response.json()).toEqual({error:'rate_limited'});
    expect(fetcher).toHaveBeenCalledOnce();expect(fetcher.mock.calls[0][0]).toBe('https://fixture.upstash.io');
    expect(JSON.parse(fetcher.mock.calls[0][1].body).slice(-3)).toEqual([2,30,600]);
  });
  it('atomically allows fifteen two-unit conversations per IP and resets after ten minutes', async () => {
    let now = 0; const store = new MemoryRateLimitStore(() => now);
    const req=request('session',pair);
    const attempts = await Promise.allSettled(Array.from({ length: 20 }, () => limitMint(req,store)));
    expect(attempts.filter(result=>result.status==='fulfilled')).toHaveLength(15);
    now = 600000; await expect(limitMint(req,store)).resolves.toBeUndefined();
  });
  it('reports the remaining original mint window on every denied retry', async () => {
    let now = 0; const store = new MemoryRateLimitStore(() => now), req=request('session',pair);
    for(let index=0;index<15;index++)await limitMint(req,store);
    now=431250;
    const first=await limitMint(req,store).catch(error=>error);
    expect(first).toMatchObject({status:429,retryAfterSeconds:169});
    expect(errorResponse(first).headers.get('retry-after')).toBe('169');
    now=599500;
    await expect(limitMint(req,store)).rejects.toMatchObject({retryAfterSeconds:1});
    now=600000;
    await expect(limitMint(req,store)).resolves.toBeUndefined();
  });
  it('returns 429 for per-IP and 503 for global daily budget before minting', async () => {
    const req = request('session', pair); const store = new MemoryRateLimitStore();
    for (let i = 0; i < 15; i++) await limitMint(req, store);
    await expect(limitMint(req, store)).rejects.toMatchObject({ status: 429 });
    vi.stubEnv('DAILY_SESSION_BUDGET', '2');
    const dailyStore = new MemoryRateLimitStore();
    await limitMint(req, dailyStore);
    await expect(limitMint(req, dailyStore)).rejects.toMatchObject({ status: 503, code: 'daily_budget_exhausted' });
    vi.stubEnv('DAILY_SESSION_BUDGET', 'NaN');
    await expect(limitMint(req, new MemoryRateLimitStore())).rejects.toMatchObject({ status: 503 });
  });
  it('does not trust spoofable forwarding headers outside Vercel', () => {
    vi.stubEnv('VERCEL', '');
    const a = request('session', pair); const b = request('session', pair);
    b.headers.set('x-forwarded-for', '123.4.5.6');
    expect(clientKey(a)).toBe(clientKey(b));
  });
  it('uses an atomic Redis EVAL with expiry and fails closed on a store outage', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ result: [1,0] })));
    const store = new RedisRateLimitStore('https://fixture.upstash.io', 'fixture-token', fetcher);
    expect(await store.take('mint:hash', 6, 600, 2)).toBe(true);
    const payload = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(payload[0]).toBe('EVAL'); expect(payload[1]).toContain('EXPIRE'); expect(payload.slice(2)).toEqual([1, 'alo:mint:hash', 2, 6, 600]);
    fetcher.mockResolvedValue(new Response(JSON.stringify({ result: [0,600] })));
    expect(await store.take('mint:hash', 6, 600, 2)).toBe(false);
    fetcher.mockRejectedValue(new Error('private upstream details'));
    await expect(store.take('mint:hash', 6, 600, 2)).rejects.toMatchObject({ code: 'rate_store_unavailable', status: 503 });
  });
  it('returns Redis remaining TTL atomically and rejects malformed store decisions',async()=>{
    const fetcher=vi.fn().mockResolvedValue(new Response(JSON.stringify({result:[0,137]})));
    const store=new RedisRateLimitStore('https://fixture.upstash.io','fixture-token',fetcher);
    expect(await store.takeWithRetry('mint:hash',30,600,2)).toEqual({allowed:false,retryAfterSeconds:137});
    const payload=JSON.parse(fetcher.mock.calls[0][1].body);
    expect(payload[1]).toContain("redis.call('PTTL',KEYS[1])");
    expect(payload.slice(2)).toEqual([1,'alo:mint:hash',2,30,600]);
    for(const result of [[0,0],[0,-1],[0,NaN],[1,100],true]){
      fetcher.mockResolvedValue(new Response(JSON.stringify({result})));
      await expect(store.takeWithRetry('mint:hash',30,600,2)).rejects.toMatchObject({code:'rate_store_unavailable'});
    }
  });
  it('selects Redis only with both configured values', () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://fixture.upstash.io'); vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', '');
    expect(rateStore()).toBeInstanceOf(MemoryRateLimitStore);
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'fixture-token'); expect(rateStore()).toBeInstanceOf(RedisRateLimitStore);
  });
});
