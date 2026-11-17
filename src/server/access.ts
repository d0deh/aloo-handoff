import 'server-only';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { NextRequest } from 'next/server';
import { SessionError } from './session';
import { cloudflareLimits, CloudflareRateLimitStore } from './cloudflare';

export const ACCESS_COOKIE = '__Host-alo-access';
export const ACCESS_SECONDS = 8 * 60 * 60;
const digest = (value: string) => createHash('sha256').update(value).digest();
export function equalSecret(a: string, b: string) { return timingSafeEqual(digest(a), digest(b)); }
const signature = (payload: string, passcode: string) => createHmac('sha256', passcode).update(`alo-access:${payload}`).digest('base64url');
export function signAccess(passcode: string, now = Date.now()) {
  const payload = String(Math.floor(now / 1000) + ACCESS_SECONDS);
  return `${payload}.${signature(payload, passcode)}`;
}
export function validAccess(value: string | undefined, passcode: string, now = Date.now()) {
  if (!value || value.length > 100) return false;
  const [expires, mac, extra] = value.split('.');
  const time = Number(expires);
  return !extra && !!mac && /^\d+$/.test(expires) && time > now / 1000 && time <= now / 1000 + ACCESS_SECONDS && equalSecret(mac, signature(expires, passcode));
}
export function requireAccess(request: NextRequest) {
  const passcode = process.env.TESTER_PASSCODE;
  if (!passcode) {
    if (process.env.NODE_ENV === 'production') throw new SessionError('tester_not_configured', 503);
    return;
  }
  if (!validAccess(request.cookies.get(ACCESS_COOKIE)?.value, passcode)) throw new SessionError('tester_access_required', 401);
}
/** Only trust the IP header overwritten by our known deployment proxy. */
export function clientKey(request: NextRequest) {
  if (cloudflareLimits()) {
    const ip = request.headers.get('cf-connecting-ip')?.trim();
    return digest(ip && isIP(ip) ? ip : 'local-or-untrusted-proxy').toString('hex');
  }
  const ip = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for') : null;
  return digest(ip?.split(',')[0].trim() || 'local-or-untrusted-proxy').toString('hex');
}
export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };
export interface RateLimitStore {
  take(key: string, limit: number, seconds: number, amount?: number): Promise<boolean>;
  takeWithRetry(key: string, limit: number, seconds: number, amount?: number): Promise<RateLimitResult>;
}
export class MemoryRateLimitStore implements RateLimitStore {
  private buckets = new Map<string, { count: number; expires: number }>();
  constructor(private readonly now = Date.now) {}
  async take(key: string, limit: number, seconds: number, amount = 1) {
    return (await this.takeWithRetry(key, limit, seconds, amount)).allowed;
  }
  async takeWithRetry(key: string, limit: number, seconds: number, amount = 1) {
    const now = this.now();
    for (const [key, bucket] of this.buckets) if (bucket.expires <= now) this.buckets.delete(key);
    let bucket = this.buckets.get(key);
    if (!bucket) {
      if (this.buckets.size >= 10000) throw new SessionError('rate_store_unavailable', 503);
      bucket = { count: 0, expires: now + seconds * 1000 }; this.buckets.set(key, bucket);
    }
    if (bucket.count + amount > limit) return { allowed: false, retryAfterSeconds: Math.ceil((bucket.expires - now) / 1000) };
    bucket.count += amount; return { allowed: true, retryAfterSeconds: 0 };
  }
}
const takeWithRetryScript = `local n=tonumber(redis.call('GET',KEYS[1]) or '0')
if n+tonumber(ARGV[1])>tonumber(ARGV[2]) then
  local ttl=redis.call('PTTL',KEYS[1])
  if ttl<0 then return {0,tonumber(ARGV[3])} end
  return {0,math.max(1,math.ceil(ttl/1000))}
end
local v=redis.call('INCRBY',KEYS[1],ARGV[1])
if v==tonumber(ARGV[1]) then redis.call('EXPIRE',KEYS[1],ARGV[3]) end
return {1,0}`;
export class RedisRateLimitStore implements RateLimitStore {
  constructor(private readonly url: string, private readonly token: string, private readonly fetcher = fetch) {}
  async take(key: string, limit: number, seconds: number, amount = 1) {
    return (await this.takeWithRetry(key, limit, seconds, amount)).allowed;
  }
  async takeWithRetry(key: string, limit: number, seconds: number, amount = 1): Promise<RateLimitResult> {
    try {
      const response = await this.fetcher(this.url, { method: 'POST', headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(['EVAL', takeWithRetryScript, 1, `alo:${key}`, amount, limit, seconds]), cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error();
      const body = await response.json();
      const result = body.result;
      if (body.error || !Array.isArray(result) || result.length !== 2 || ![0, 1].includes(result[0]) || !Number.isSafeInteger(result[1]) || result[1] < 0 || result[1] > 86400 || (result[0] === 1 && result[1] !== 0) || (result[0] === 0 && result[1] === 0)) throw new Error();
      return { allowed: result[0] === 1, retryAfterSeconds: result[1] };
    } catch { throw new SessionError('rate_store_unavailable', 503); }
  }
}
const memory = new MemoryRateLimitStore();
export function rateStore(): RateLimitStore {
  const namespace = cloudflareLimits();
  if (namespace) return new CloudflareRateLimitStore(namespace);
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } = process.env;
  return url && token ? new RedisRateLimitStore(url, token) : memory;
}
export async function limitAccess(request: NextRequest, store = rateStore()) {
  if (!await store.take(`access:${clientKey(request)}`, 6, 600)) throw new SessionError('rate_limited', 429);
  if (!await store.take('access:global', 60, 3600)) throw new SessionError('global_access_rate_limited', 429);
}
export async function limitMint(request: NextRequest, store = rateStore(), now = Date.now(), units: 1 | 2 = 2) {
  // Charge the actual credentials: a new pair costs two; a Hold replacement one.
  // A brisk Hold conversation renews one connection per turn.
  const result = await store.takeWithRetry(`mint:${clientKey(request)}`, 60, 600, units);
  if (!result.allowed) throw new SessionError('rate_limited', 429, result.retryAfterSeconds);
  const budget = Number(process.env.DAILY_SESSION_BUDGET ?? '300');
  if (!Number.isSafeInteger(budget) || budget < 0) throw new SessionError('budget_not_configured', 503);
  const day = new Date(now).toISOString().slice(0, 10);
  const seconds = Math.ceil((Date.parse(`${day}T00:00:00Z`) + 86400000 - now) / 1000);
  if (!await store.take(`daily:${day}`, budget, seconds, units)) throw new SessionError('daily_budget_exhausted', 503);
}

export async function limitSaudiSpeech(request: NextRequest, store = rateStore(), now = Date.now()) {
  const ip = await store.takeWithRetry(`tts:${clientKey(request)}`, 12, 600);
  if (!ip.allowed) throw new SessionError('rate_limited', 429, ip.retryAfterSeconds);
  // Google exposes the active project quota in AI Studio. Bound preview use
  // conservatively and still expect the upstream service to refuse sometimes.
  const minute = await store.takeWithRetry('tts:minute',3,60);
  if (!minute.allowed) throw new SessionError('speech_minute_limit',429,minute.retryAfterSeconds);
  const day = new Date(now).toISOString().slice(0, 10);
  const seconds = Math.ceil((Date.parse(`${day}T00:00:00Z`) + 86400000 - now) / 1000);
  const daily = await store.takeWithRetry(`tts:daily:${day}`, 10, seconds);
  if (!daily.allowed) throw new SessionError('daily_budget_exhausted', 429, daily.retryAfterSeconds);
}
