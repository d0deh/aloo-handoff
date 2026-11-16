import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST } from '../src/app/api/arabic-voice/route';
import { ACCESS_COOKIE, MemoryRateLimitStore, limitSaudiSpeech, signAccess } from '../src/server/access';
import { streamSaudiSpeech } from '../src/server/arabic-speech';
import { speakSaudiArabic } from '../src/browser/arabic-speech';

const origin = 'https://alo-next.d0deh7.workers.dev';
const phrase = 'وين المدخل؟';
const passcode = 'local-test-only';
const key = 'speech-fixture-key';

function request(body: string, authorized: boolean, actualOrigin = origin) {
  return new NextRequest(`${origin}/api/arabic-voice`, {
    method: 'POST', body,
    headers: { origin: actualOrigin, 'Content-Type': 'application/json',
      ...(authorized ? { cookie: `${ACCESS_COOKIE}=${signAccess(passcode)}` } : {}) },
  });
}

function event(bytes: number[]) {
  return `data: ${JSON.stringify({event_type:'step.delta',delta:{type:'audio',mime_type:'audio/l16',data:Buffer.from(bytes).toString('base64')}})}\n\n`;
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

it('authenticates before reading speech input and rejects foreign or invalid requests without contacting Google', async () => {
  vi.stubEnv('TESTER_PASSCODE', passcode);
  vi.stubEnv('GEMINI_API_KEY', key);
  const fetcher = vi.fn();vi.stubGlobal('fetch', fetcher);
  expect((await POST(request('{bad', false))).status).toBe(401);
  expect((await POST(request(JSON.stringify({text:phrase}), true, 'https://unrelated.invalid'))).status).toBe(403);
  expect((await POST(request(JSON.stringify({text:'untranslated words'}), true))).status).toBe(400);
  expect((await POST(request(JSON.stringify({text:'ص'.repeat(2200)}), true))).status).toBe(413);
  expect((await POST(request(JSON.stringify({text:'ص'.repeat(601)}), true))).status).toBe(400);
  expect(fetcher).not.toHaveBeenCalled();
});

it('forwards only the sentence to the fixed speech model and streams PCM before upstream completion', async () => {
  vi.stubEnv('TESTER_PASSCODE', passcode);vi.stubEnv('GEMINI_API_KEY', key);
  let upstream!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({ start(controller){upstream = controller;} });
  const fetcher = vi.fn<typeof fetch>(async () => new Response(stream, {headers:{'Content-Type':'text/event-stream'}}));
  vi.stubGlobal('fetch', fetcher);
  const pending = POST(request(JSON.stringify({text:phrase}), true));
  const bytes = new TextEncoder().encode(event([0,128,255,127]));
  upstream.enqueue(bytes.subarray(0, 12));upstream.enqueue(bytes.subarray(12));
  const response = await pending;
  expect(response.headers.get('cache-control')).toContain('no-store');
  expect(response.headers.get('content-type')).toBe('audio/pcm;rate=24000');
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/interactions');
  expect(new Headers(init?.headers).get('x-goog-api-key')).toBe(key);
  const body = JSON.parse(String(init?.body));
  expect(body).toMatchObject({model:'gemini-3.1-flash-tts-preview',store:false,stream:true,generation_config:{speech_config:[{voice:'Sulafat'}]}});
  expect(body.input.split('Transcript:\n')[1]).toBe(phrase);
  const reader = response.body!.getReader();
  expect(Array.from((await reader.read()).value!)).toEqual([0,128,255,127]);
  await reader.cancel();
  expect(init?.signal?.aborted).toBe(true);
});

it('bounds minute and daily speech quotas separately from live credentials', async () => {
  let now=3000;
  const store = new MemoryRateLimitStore(() => now);
  const incoming = request('{}', true);
  for (let i = 0; i < 3; i++) await limitSaudiSpeech(incoming, store, now);
  await expect(limitSaudiSpeech(incoming, store, now)).rejects.toMatchObject({status:429,code:'speech_minute_limit',retryAfterSeconds:60});
  now+=60000;await limitSaudiSpeech(incoming, store, now);
  const full = new MemoryRateLimitStore(() => 3000);
  await full.take('tts:daily:1970-01-01',10,86397,10);
  await expect(limitSaudiSpeech(incoming, full, 3000)).rejects.toMatchObject({status:429,code:'daily_budget_exhausted'});
});

it('rejects wrong upstream PCM format with a fixed failure', async () => {
  const fetcher = vi.fn<typeof fetch>(async () => new Response(event([0,1]).replace('audio/l16','audio/mp3'), {headers:{'Content-Type':'text/event-stream'}}));
  await expect(streamSaudiSpeech(phrase,key,new AbortController().signal,fetcher))
    .rejects.toMatchObject({status:502,code:'speech_unavailable'});
});

it('rejects upstream redirects without forwarding the key or sentence', async () => {
  const fetcher = vi.fn<typeof fetch>(async () => new Response(null, {
    status: 307, headers: { Location: 'https://unrelated.invalid/voice' },
  }));
  await expect(streamSaudiSpeech(phrase, key, new AbortController().signal, fetcher))
    .rejects.toMatchObject({ status: 502, code: 'speech_unavailable' });
  expect(fetcher).toHaveBeenCalledOnce();
  expect(fetcher.mock.calls[0][1]?.redirect).toBe('manual');
});

it('reassembles split little-endian samples and plays a partial final audio packet', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(Uint8Array.from([0]));
      controller.enqueue(Uint8Array.from([128,255,127]));
      controller.close();
    },
  }), {headers:{'Content-Type':'audio/pcm;rate=24000'}})));
  const emit = vi.fn();await speakSaudiArabic(phrase, new AbortController().signal, emit);
  expect(emit).toHaveBeenCalledOnce();expect(emit.mock.calls[0][0].sampleRate).toBe(24000);
  expect(Array.from(emit.mock.calls[0][0].samples)).toEqual([-1,32767/32768]);
});

it('delivers the first complete samples before the HTTP body closes',async()=>{
  let upstream!:ReadableStreamDefaultController<Uint8Array>;
  const stream=new ReadableStream<Uint8Array>({start(controller){upstream=controller;}});
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(stream,{headers:{'Content-Type':'audio/pcm;rate=24000'}})));
  const emit=vi.fn(),playing=speakSaudiArabic(phrase,new AbortController().signal,emit);
  upstream.enqueue(Uint8Array.from([0,64]));
  await vi.waitFor(()=>expect(emit).toHaveBeenCalledOnce());
  upstream.close();await playing;
});

it('aborts an upstream request that has no first audio by the short deadline',async()=>{
  vi.useFakeTimers();
  const fetcher=vi.fn<typeof fetch>((_input,init)=>new Promise((_resolve,reject)=>{
    init?.signal?.addEventListener('abort',()=>reject(new Error('timeout')),{once:true});
  }));
  const result=expect(streamSaudiSpeech(phrase,key,new AbortController().signal,fetcher))
    .rejects.toMatchObject({status:504,code:'speech_first_audio_timeout'});
  await vi.advanceTimersByTimeAsync(3499);
  expect(fetcher.mock.calls[0][1]?.signal?.aborted).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  await result;
});

it('classifies a first-byte timeout even when the upstream sends headers and never produces PCM',async()=>{
  vi.useFakeTimers();
  const cancel=vi.fn();
  const pending=streamSaudiSpeech(phrase,key,new AbortController().signal,async()=>new Response(
    new ReadableStream({cancel}),{headers:{'Content-Type':'text/event-stream'}}));
  const result=expect(pending).rejects.toMatchObject({status:504,code:'speech_first_audio_timeout'});
  await vi.advanceTimersByTimeAsync(3500);
  await result;
  expect(cancel).toHaveBeenCalledOnce();
});

it('preserves an upstream 429 as a distinct HTTP result',async()=>{
  await expect(streamSaudiSpeech(phrase,key,new AbortController().signal,async()=>new Response('fixture private detail',{status:429})))
    .rejects.toMatchObject({status:429,code:'speech_upstream_rate_limited'});
});

it.each([[429,'speech_minute_limit','minute_limit'],[429,'daily_budget_exhausted','daily_limit'],
  [429,'speech_upstream_rate_limited','http_429'],[504,'speech_first_audio_timeout','first_audio_timeout'],
  [502,'provider private detail','error']] as const)('classifies %i %s without keeping request text',async(status,error,reason)=>{
  vi.stubGlobal('fetch',vi.fn(async()=>Response.json({error},{status})));
  await expect(speakSaudiArabic(phrase,new AbortController().signal,vi.fn())).rejects.toMatchObject({reason,message:reason});
});
