import type { ConversationSettings } from '../core/conversation';
import type { SessionCredential, Side } from '../providers/types';

/** The credential wait is bounded too: a stalled server must not leave the mic
 * acquired indefinitely while the conversation says Connecting. */
export async function requestCredentials(settings: ConversationSettings, fetcher = fetch): Promise<Record<Side, SessionCredential>> {
  const deadline = AbortSignal.timeout(20000);
  try {
    const response = await fetcher('/api/session', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(settings), signal:deadline,
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'connection_failed');
    return {a:result.toB,b:result.toA};
  } catch (error) {
    if (deadline.aborted) throw new Error('connection_timeout');
    throw error;
  }
}
