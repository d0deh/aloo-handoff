import type { ConversationSettings } from '../core/conversation';
import type { SessionCredential, Side } from '../providers/types';

export class CredentialRequestError extends Error {
  constructor(code: string, public readonly retryAfterSeconds?: number) { super(code); }
}

/** The credential wait is bounded too: a stalled server must not leave the mic
 * acquired indefinitely while the conversation says Connecting. */
export async function requestCredentials(settings: ConversationSettings, side?: Side, fetcher = fetch): Promise<Partial<Record<Side, SessionCredential>>> {
  const deadline = AbortSignal.timeout(20000);
  try {
    const response = await fetcher('/api/session', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...settings,...(side ? {side} : {})}), signal:deadline,
    });
    const result = await response.json();
    if (!response.ok) {
      const header = response.headers.get('Retry-After');
      const seconds = header && /^\d+$/.test(header) ? Number(header) : header ? Math.ceil((Date.parse(header) - Date.now()) / 1000) : NaN;
      const retryAfterSeconds = response.status === 429 && Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= 86400 ? seconds : undefined;
      throw new CredentialRequestError(result.error || 'connection_failed', retryAfterSeconds);
    }
    return side === 'a' ? {a:result.toB} : side === 'b' ? {b:result.toA} : {a:result.toB,b:result.toA};
  } catch (error) {
    if (deadline.aborted) throw new Error('connection_timeout');
    throw error;
  }
}
