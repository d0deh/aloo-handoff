import { LIVE_DAILY_STARTS } from '../src/core/gpt-live';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { MemoryRateLimitStore } from '../src/server/access';
import { createLiveSession, limitLiveStart, liveInstructions, liveOffer } from '../src/server/gpt-live';
import { POST } from '../src/app/api/gpt-live/route';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const request = () => new NextRequest('https://test.example/api/gpt-live', { method: 'POST', headers: { origin: 'https://test.example', 'content-type': 'application/json' }, body: JSON.stringify({ a: 'en', b: 'ar', sdp: 'v=0\r\n' }) });

describe('GPT-Live server boundary', () => {
  it('authenticates before reading the request body', async () => {
    vi.stubEnv('TESTER_PASSCODE', 'fixture-pass');
    const req = request(); const response = await POST(req);
    expect(response.status).toBe(401); expect(req.bodyUsed).toBe(false);
  });
  it('does not contact the provider when the server key is missing', async () => {
    vi.stubEnv('TESTER_PASSCODE', ''); vi.stubEnv('OPENAI_API_KEY', '');
    const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher);
    const response = await POST(request());
    expect(response.status).toBe(503); expect(fetcher).not.toHaveBeenCalled();
  });
  it('keeps credentials server-side and selects client delegation without tools or storage', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ session: { id: 'live_fixture' }, transport: { type: 'webrtc', sdp: 'v=0\r\nanswer' } }), { status: 201 }));
    const result = await createLiveSession(liveOffer({ a: 'en', b: 'ar', sdp: 'v=0\r\noffer' }), 'fixture-secret', fetcher);
    expect(result).toEqual({ sdp: 'v=0\r\nanswer' });
    expect(JSON.stringify(result)).not.toContain('fixture-secret');
    const payload = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(fetcher.mock.calls[0][1].redirect).toBe('manual');
    expect(payload.session).not.toHaveProperty('delegation'); expect(payload.session).toMatchObject({ model: 'gpt-live-1', store: false, audio: { output: { voice: 'gleam' } } });
    expect(payload.session.tools).toBeUndefined();
    expect(payload.session.instructions).toContain('Riyadh');
    expect(payload.session.instructions).toContain('أبغى');
    expect(payload.session.instructions).toContain('متى يطلع الباص');
    expect(liveInstructions('en', 'fr')).not.toContain('Riyadh');
  });
  it('accepts only the two allowed voices and adds delivery lines only for Marin', async () => {
    expect(liveOffer({ a: 'en', b: 'ar', sdp: 'v=0\r\n' }).voice).toBe('gleam');
    expect(liveOffer({ a: 'en', b: 'ar', sdp: 'v=0\r\n', voice: 'marin' }).voice).toBe('marin');
    for (const voice of ['alloy', '', 42, null]) expect(() => liveOffer({ a: 'en', b: 'ar', sdp: 'v=0\r\n', voice })).toThrow();
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ session: { id: 'live_fixture' }, transport: { type: 'webrtc', sdp: 'v=0\r\nanswer' } }), { status: 201 }));
    await createLiveSession(liveOffer({ a: 'en', b: 'ar', sdp: 'v=0\r\n', voice: 'marin' }), 'fixture-secret', fetcher);
    const session = JSON.parse(fetcher.mock.calls[0][1].body).session;
    expect(session.audio.output.voice).toBe('marin');
    expect(session.instructions).toContain('unhurried');
    expect(session.instructions).toContain('say only the translation');
    expect(session.instructions).toContain('بدون نبرة مذيع');
    expect(liveInstructions('en', 'ar')).not.toContain('unhurried');
    expect(liveInstructions('en', 'fr', 'marin')).not.toContain('بدون نبرة مذيع');
  });
  it('fails closed at the daily start limit per UTC day across all IPs', async () => {
    const store = new MemoryRateLimitStore(); const now = Date.now();
    for (let i = 0; i < LIVE_DAILY_STARTS; i++) {
      const req = request();
      // Isolate the shared daily bucket from the separate per-IP cap.
      await limitLiveStart(req, { ...store, take: store.take.bind(store), takeWithRetry: (key, ...args) => key.startsWith('mint:') ? Promise.resolve({ allowed: true, retryAfterSeconds: 0 }) : store.takeWithRetry(key, ...args) }, now);
    }
    await expect(limitLiveStart(request(), { take: store.take.bind(store), takeWithRetry: (key, ...args) => key.startsWith('mint:') ? Promise.resolve({ allowed: true, retryAfterSeconds: 0 }) : store.takeWithRetry(key, ...args) }, now)).rejects.toMatchObject({ code: 'daily_budget_exhausted' });
  });
  it('rejects a malformed answer without calling the SIP-only hangup endpoint', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({session:{id:'live_fixture'},transport:{type:'webrtc',sdp:'bad'}}),{status:201}));
    await expect(createLiveSession(liveOffer({a:'en',b:'ar',sdp:'v=0\r\n'}),'fixture-secret',fetcher)).rejects.toMatchObject({code:'provider_unavailable'});
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
