import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { transpileModule, ModuleKind, ScriptTarget } from 'typescript';
import { CloudflareRateLimitStore } from '../src/server/cloudflare';
import { limitLiveStart } from '../src/server/gpt-live';
import { NextRequest } from 'next/server';
import type {RateLimitResult} from '../src/server/access';

// Actual production SQL/class runs in workerd. The test-only fetch entry has no
// external route, credentials or provider calls; Miniflare receives no env file.
const source = transpileModule(readFileSync('cloudflare/rate-limit.ts', 'utf8'), { compilerOptions: { module: ModuleKind.ESNext, target: ScriptTarget.ES2022 } }).outputText;
const script = `${source}
import {createHash, createHmac, timingSafeEqual, randomUUID} from 'node:crypto';
import {isIP} from 'node:net';
export default { async fetch(request, env) {
  if(new URL(request.url).pathname==='/pending-closes')return Response.json(await env.ALO_LIMITS.getByName('alo-limits').pendingLiveCloses());
  if(new URL(request.url).pathname==='/close-count')return env.LIVE_FIXTURE.fetch('https://fixture/count');
  if (new URL(request.url).pathname === '/runtime') {
    const a=createHash('sha256').update('fixture').digest();
    const signal=AbortSignal.timeout(1000);
    return Response.json({hash:a.length,hmac:createHmac('sha256','fixture').update('fixture').digest('hex').length,equal:timingSafeEqual(a,a),uuid:randomUUID().length,ip:isIP('192.0.2.1'),aborted:signal.aborted});
  }
  const [name,...args]=await request.json();
  if(new URL(request.url).pathname==='/schedule-live'){await env.ALO_LIMITS.getByName(name).scheduleLiveClose(...args);return Response.json({ok:true});}
  if(new URL(request.url).pathname==='/take-with-retry')return Response.json(await env.ALO_LIMITS.getByName(name).takeWithRetry(...args));
  return Response.json(await env.ALO_LIMITS.getByName(name).take(...args));
}};`;
let runtime: Miniflare;
let storage: string;
const liveFixture = `let closes=0;export default {fetch(request){
  if(new URL(request.url).pathname==='/count')return Response.json({closes});
  if(request.url!=='https://api.openai.com/v1/live/sessions/live_fixture/attach'||request.headers.get('upgrade')!=='websocket')return new Response('blocked',{status:503});
  const pair=new WebSocketPair();const client=pair[0],server=pair[1];server.accept();server.addEventListener('message',event=>{if(JSON.parse(event.data).type==='session.close'){closes++;server.send(JSON.stringify({type:'session.closed'}));}});
  return new Response(null,{status:101,webSocket:client});
}};`;
const start = () => new Miniflare({ ...convertV4MiniflareOptions({
  workers:[{
    name: 'alo-limits-fixture', modules: true, script,
    compatibilityDate: '2026-11-12', compatibilityFlags: ['nodejs_compat'],
    durableObjects: { ALO_LIMITS: { className: 'AloRateLimiter', useSQLite: true } },
    bindings: { OPENAI_API_KEY: 'fixture-key' },
    serviceBindings: { LIVE_FIXTURE: 'live-fixture' }, outboundService: 'live-fixture',
  },{name:'live-fixture',modules:true,script:liveFixture,compatibilityDate:'2026-11-12'}],
  resourcePersistencePath: storage,
}), cf: false, telemetry: { enabled: false }, enableDevRegistry: false });
const store = () => new CloudflareRateLimitStore({ getByName: name => ({ take: async (key, limit, seconds, amount) => {
  const response=await runtime.dispatchFetch('http://localhost/take', { method: 'POST', body: JSON.stringify([name,key,limit,seconds,amount]) });
  if (!response.ok) throw new Error('fixture runtime failure');
  return response.json() as Promise<boolean>;
},takeWithRetry:async(key,limit,seconds,amount)=>{
  const response=await runtime.dispatchFetch('http://localhost/take-with-retry',{method:'POST',body:JSON.stringify([name,key,limit,seconds,amount])});
  if(!response.ok)throw new Error('fixture runtime failure');
  return response.json() as Promise<RateLimitResult>;
} }) });

beforeAll(async () => { storage=await mkdtemp(join(tmpdir(),'alo-do-fixture-')); runtime=start(); await runtime.ready; });
afterAll(async () => {
  await runtime?.dispose();
  if (storage && resolve(storage).startsWith(resolve(tmpdir())+sep) && storage.includes('alo-do-fixture-')) await rm(storage,{recursive:true,force:true});
});

describe('SQLite Durable Object through RateLimitStore', () => {
  it('refuses the seventh GPT-Live start in the shared SQLite store', async () => {
    const request=new NextRequest('https://test.example/api/gpt-live',{method:'POST'}), shared=store(), now=Date.now();
    for(let i=0;i<6;i++)await limitLiveStart(request,shared,now);
    await expect(limitLiveStart(request,shared,now)).rejects.toMatchObject({code:'daily_budget_exhausted',status:429});
  });
  it('schedules a sideband close and waits for confirmation without a client', async () => {
    const failure = await runtime.dispatchFetch('http://localhost/schedule-live', {method:'POST',body:JSON.stringify(['alo-limits','live_failure',Date.now()+200])});
    expect(failure.ok).toBe(true);
    const response = await runtime.dispatchFetch('http://localhost/schedule-live', {method:'POST',body:JSON.stringify(['alo-limits','live_fixture',Date.now()+250])});
    expect(response.ok).toBe(true);
    await vi.waitFor(async () => expect(await (await runtime.dispatchFetch('http://localhost/close-count')).json()).toEqual({closes:1}), { timeout: 5000 });
  });
  it('stops retrying a session that cannot be attached once its retry window ends', async () => {
    const pending = async () => (await runtime.dispatchFetch('http://localhost/pending-closes')).json();
    const kept = await runtime.dispatchFetch('http://localhost/schedule-live', {method:'POST',body:JSON.stringify(['alo-limits','live_gone_later',Date.now()+100])});
    expect(kept.ok).toBe(true);
    const gone = await runtime.dispatchFetch('http://localhost/schedule-live', {method:'POST',body:JSON.stringify(['alo-limits','live_gone',Date.now()+100,0])});
    expect(gone.ok).toBe(true);
    const before = await pending() as number;
    // The fixture answers 503 for both. One stops at once; the other retries in a minute.
    await vi.waitFor(async () => expect(await pending()).toBe(before - 1), { timeout: 5000 });
    const bad = await runtime.dispatchFetch('http://localhost/schedule-live', {method:'POST',body:JSON.stringify(['alo-limits','live_bad',Date.now()+100,3600001])});
    expect(bad.ok).toBe(false);
  });
  it('serializes concurrent clients at exactly sixty global attempts and thirty per-IP units', async () => {
    const a=store(), b=store();
    const attempts=await Promise.all(Array.from({length:100},(_,i)=>(i%2?a:b).take('access:global',60,3600)));
    expect(attempts.filter(Boolean)).toHaveLength(60);
    const mints=await Promise.all(Array.from({length:30},(_,i)=>(i%2?a:b).takeWithRetry('mint:hash',30,600,2)));
    expect(mints.filter(result=>result.allowed)).toHaveLength(15);
    expect(mints.filter(result=>!result.allowed).every(result=>result.retryAfterSeconds>0&&result.retryAfterSeconds<=600)).toBe(true);
  });
  it('keeps the original SQLite expiry when reporting a later denial and through restart',async()=>{
    expect(await store().takeWithRetry('actual-wait',2,4,2)).toEqual({allowed:true,retryAfterSeconds:0});
    await new Promise(resolve=>setTimeout(resolve,1100));
    const before=await store().takeWithRetry('actual-wait',2,600,2);
    expect(before.allowed).toBe(false);expect(before.retryAfterSeconds).toBeGreaterThan(0);expect(before.retryAfterSeconds).toBeLessThanOrEqual(3);
    await runtime.dispose();runtime=start();await runtime.ready;
    const after=await store().takeWithRetry('actual-wait',2,600,2);
    if(!after.allowed)expect(after.retryAfterSeconds).toBeLessThanOrEqual(before.retryAfterSeconds);
    else expect(after.retryAfterSeconds).toBe(0);
  });
  it('retains counters after a fresh workerd process and enforces the daily two-unit budget', async () => {
    const a=store();
    expect(await a.take('daily:fixture',100,86400,98)).toBe(true);
    await runtime.dispose(); runtime=start(); await runtime.ready;
    expect(await store().take('access:global',60,3600)).toBe(false);
    expect(await store().take('daily:fixture',100,86400,2)).toBe(true);
    expect(await store().take('daily:fixture',100,86400,2)).toBe(false);
  });
  it('resets expired windows without extending them on an accepted later increment', async () => {
    const a=store();
    expect(await a.take('expiry',2,1)).toBe(true);
    await new Promise(resolve=>setTimeout(resolve,600));
    expect(await a.take('expiry',2,60)).toBe(true);
    expect(await a.take('expiry',2,60)).toBe(false);
    await new Promise(resolve=>setTimeout(resolve,600));
    expect(await a.take('expiry',2,1,2)).toBe(true);
    expect(await a.take('zero-budget',0,1)).toBe(false);
  });
  it('supports the app crypto, IP-validation and request timeout APIs in workerd', async () => {
    const response=await runtime.dispatchFetch('http://localhost/runtime');
    expect(await response.json()).toEqual({hash:32,hmac:64,equal:true,uuid:36,ip:4,aborted:false});
  });
});
