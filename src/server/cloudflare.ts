import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { RateLimitResult, RateLimitStore } from './access';
import { SessionError } from './session';

interface LimitNamespace {
  getByName(name: string): {
    take(key: string, limit: number, seconds: number, amount: number): Promise<boolean>;
    takeWithRetry(key: string, limit: number, seconds: number, amount: number): Promise<RateLimitResult>;
    scheduleLiveClose?(id: string, deadline: number): Promise<void>;
  };
}

/** A request header cannot opt a non-Cloudflare host into trusting CF headers. */
export function cloudflareLimits(): LimitNamespace | undefined {
  if (process.env.DEPLOYMENT_PLATFORM !== 'cloudflare') return;
  try {
    const env = getCloudflareContext().env as { ALO_LIMITS?: LimitNamespace };
    if (typeof env.ALO_LIMITS?.getByName !== 'function') throw new Error();
    return env.ALO_LIMITS;
  } catch { throw new SessionError('rate_store_unavailable', 503); }
}

export class CloudflareRateLimitStore implements RateLimitStore {
  constructor(private readonly namespace: LimitNamespace) {}
  async take(key: string, limit: number, seconds: number, amount = 1) {
    try {
      // One object holds IP, global and daily buckets across every Worker isolate.
      const result = await this.namespace.getByName('alo-limits').take(key, limit, seconds, amount);
      if (typeof result !== 'boolean') throw new Error();
      return result;
    } catch { throw new SessionError('rate_store_unavailable', 503); }
  }
  async takeWithRetry(key: string, limit: number, seconds: number, amount = 1): Promise<RateLimitResult> {
    try {
      const result = await this.namespace.getByName('alo-limits').takeWithRetry(key, limit, seconds, amount);
      if (!result || typeof result.allowed !== 'boolean' || !Number.isSafeInteger(result.retryAfterSeconds) || result.retryAfterSeconds < 0 || result.retryAfterSeconds > 86400 || (result.allowed && result.retryAfterSeconds !== 0) || (!result.allowed && result.retryAfterSeconds === 0)) throw new Error();
      return result;
    } catch { throw new SessionError('rate_store_unavailable', 503); }
  }
}
