import { DurableObject } from 'cloudflare:workers';

/** Fixed-window counters; only this Worker can call the private namespace. */
export class AloRateLimiter extends DurableObject<{ OPENAI_API_KEY?: string }> {
  constructor(ctx: DurableObjectState, env: { OPENAI_API_KEY?: string }) {
    super(ctx, env);
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS buckets (key TEXT PRIMARY KEY, count INTEGER NOT NULL, expires INTEGER NOT NULL)');
    ctx.storage.sql.exec('CREATE INDEX IF NOT EXISTS buckets_expiry ON buckets (expires)');
    ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS live_deadlines (id TEXT PRIMARY KEY, deadline INTEGER NOT NULL)');
  }

  async scheduleLiveClose(id: string, deadline: number) {
    if (!/^live_[A-Za-z0-9_-]{1,128}$/.test(id) || !Number.isSafeInteger(deadline) || deadline < Date.now() - 60000 || deadline > Date.now() + 600000) throw new Error('invalid_session');
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO live_deadlines (id, deadline) VALUES (?, ?)', id, deadline);
    const earliest = this.ctx.storage.sql.exec<{ deadline: number }>('SELECT MIN(deadline) AS deadline FROM live_deadlines').toArray()[0].deadline;
    await this.ctx.storage.setAlarm(earliest);
  }

  async alarm() {
    const due = this.ctx.storage.sql.exec<{ id: string }>('SELECT id FROM live_deadlines WHERE deadline <= ?', Date.now()).toArray();
    await Promise.all(due.map(async session => {
      try {
      if (!this.env.OPENAI_API_KEY) throw new Error('provider_not_configured');
      const response = await fetch(`https://api.openai.com/v1/live/sessions/${encodeURIComponent(session.id)}/attach`, { headers: { Upgrade: 'websocket', Authorization: `Bearer ${this.env.OPENAI_API_KEY}` }, signal: AbortSignal.timeout(10000) });
      // The session may already have ended. A 404 is not confirmation of its
      // final usage, but retaining it would retry a nonexistent session forever.
      if (response.status === 404) { this.ctx.storage.sql.exec('DELETE FROM live_deadlines WHERE id = ?', session.id); return; }
      const socket = response.webSocket;
      if (response.status !== 101 || !socket) throw new Error('close_attach_failed');
      socket.accept();
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => { socket.close(); reject(new Error('close_unconfirmed')); }, 12000);
        socket.addEventListener('message', event => {
          try {
            const message = JSON.parse(String(event.data)) as { type?: unknown };
            if (message.type === 'session.closed') { clearTimeout(timeout); socket.close(); resolve(); }
          } catch { /* Ignore malformed or unrelated events without logging them. */ }
        });
        socket.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('close_unconfirmed')); });
        socket.addEventListener('close', () => { clearTimeout(timeout); reject(new Error('close_unconfirmed')); });
        socket.send(JSON.stringify({ type: 'session.close' }));
      });
      this.ctx.storage.sql.exec('DELETE FROM live_deadlines WHERE id = ?', session.id);
      } catch {
        // Retry independently so one unavailable session cannot block others.
        this.ctx.storage.sql.exec('UPDATE live_deadlines SET deadline = ? WHERE id = ?', Date.now() + 60000, session.id);
      }
    }));
    const next = this.ctx.storage.sql.exec<{ deadline: number | null }>('SELECT MIN(deadline) AS deadline FROM live_deadlines').toArray()[0].deadline;
    if (next !== null) await this.ctx.storage.setAlarm(Math.max(Date.now(), next));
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
