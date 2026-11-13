import { DurableObject } from 'cloudflare:workers';

/** Fixed-window counters; only this Worker can call the private namespace. */
export class AloRateLimiter extends DurableObject<unknown> {
  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS buckets (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS buckets_expiry ON buckets (expires)');
  }

  take(key: string, limit: number, seconds: number, amount = 1): boolean {
    return this.takeWithRetry(key, limit, seconds, amount).allowed;
  }

  takeWithRetry(key: string, limit: number, seconds: number, amount = 1): { allowed: boolean; retryAfterSeconds: number } {
    if (typeof key !== 'string' || !key.length || key.length > 200 || !Number.isSafeInteger(limit) || limit < 0 || !Number.isSafeInteger(seconds) || seconds < 1 || seconds > 86400 || !Number.isSafeInteger(amount) || amount < 1) throw new Error('invalid_counter');
    return this.ctx.storage.transactionSync(() => {
      const sql = this.ctx.storage.sql, now = Date.now();
      sql.exec('DELETE FROM buckets WHERE expires <= ?', now);
      const bucket = sql.exec<{ count: number; expires: number }>('SELECT count, expires FROM buckets WHERE key = ?', key).toArray()[0];
      const count = bucket?.count ?? 0;
      if (amount > limit - count) return { allowed: false, retryAfterSeconds: bucket ? Math.max(1, Math.ceil((bucket.expires - now) / 1000)) : seconds };
      sql.exec('INSERT INTO buckets (key, count, expires) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET count = excluded.count', key, count + amount, bucket?.expires ?? now + seconds * 1000);
      return { allowed: true, retryAfterSeconds: 0 };
    });
  }
}
