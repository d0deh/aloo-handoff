import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { outputLanguages, supportsPair } from '../providers/languages';
import { geminiSetup } from '../providers/gemini-instruction';
import type { Language, ProviderId, SessionCredential, Side } from '../providers/types';

export class SessionError extends Error {
  constructor(public code: string, public status: number, public retryAfterSeconds?: number) { super(code); }
}
export function parsePair(value: unknown): {provider: ProviderId; a: Language; b: Language; side?: Side} {
  if (!value || typeof value !== 'object') throw new SessionError('invalid_request', 400);
  const {provider,a,b,side} = value as Record<string, unknown>;
  if (side !== undefined && side !== 'a' && side !== 'b') throw new SessionError('invalid_request',400);
  if (provider !== 'gemini' && provider !== 'openai') throw new SessionError('invalid_provider',400);
  if (typeof a !== 'string' || typeof b !== 'string' || !supportsPair(provider,a as Language,b as Language))
    throw new SessionError('unsupported_pair',400);
  return {provider,a:a as Language,b:b as Language,...(side ? {side} : {})};
}
export async function mintCredentials(provider: ProviderId, targets: Language[], key: string, fetcher: typeof fetch = fetch): Promise<SessionCredential[]> {
  if (!targets.length || targets.length > 2 || targets.some(target => !outputLanguages[provider].includes(target))) {
    throw new SessionError('unsupported_pair',400);
  }
  const now = Date.now();
  // One anonymous conversation-pair identifier, with no account, IP or key input.
  const safetyIdentifier = provider === 'openai' ? createHash('sha256').update(randomUUID()).digest('hex') : '';
  return Promise.all(targets.map(async target => {
    const openai = provider === 'openai';
    const request = openai ? {
      expires_after: {anchor:'created_at',seconds:60},
      session: {model:'gpt-realtime-translate',audio:{
        input:{transcription:{model:'gpt-realtime-whisper'},noise_reduction:{type:'near_field'}},
        output:{language:target},
      }},
    } : {
      uses:1, expireTime:new Date(now+30*60_000).toISOString(), newSessionExpireTime:new Date(now+60_000).toISOString(),
      bidiGenerateContentSetup:geminiSetup(target),
    };
    const response = await fetcher(openai
      ? 'https://api.openai.com/v1/realtime/translations/client_secrets'
      : 'https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
      method:'POST', cache:'no-store', redirect:'manual', signal:AbortSignal.timeout(15_000),
      headers:openai ? {'Content-Type':'application/json',Authorization:`Bearer ${key}`,'OpenAI-Safety-Identifier':safetyIdentifier} : {'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify(request),
    });
    // Do not forward provider error bodies: they can contain credentials or request details.
    if (!response.ok) throw new SessionError(response.status===401||response.status===403?'provider_access_denied':response.status===429?'provider_busy':'provider_unavailable',502);
    let data: Record<string, unknown>;
    try {
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('invalid_response');
      data = body as Record<string, unknown>;
    } catch {
      throw new SessionError('provider_unavailable',502);
    }
    const token = openai ? data.value : data.name;
    const expiresAt = openai ? Number(data.expires_at)*1000 : now+60_000;
    if (typeof token !== 'string' || !token || token === key ||
      (!openai && !token.startsWith('auth_tokens/')) ||
      !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      throw new SessionError('provider_unavailable',502);
    }
    return {token,target,expiresAt};
  }));
}
