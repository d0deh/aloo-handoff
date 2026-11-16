import 'server-only';
import { SessionError } from './session';
import { speechFirstAudioMs, speechTextLimit } from '../core/speech-sentences';

export const SAUDI_SPEECH_MODEL = 'gemini-3.1-flash-tts-preview';
export const SAUDI_SPEECH_VOICE = 'Sulafat';
const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const maxAudioBytes = 24000 * 2 * 45;
const maxEventChars = 262144;

export function parseArabicSentence(body: unknown): string {
  if (!body || typeof body !== 'object' || Object.keys(body).length !== 1 || !('text' in body) || typeof body.text !== 'string') {
    throw new SessionError('invalid_request', 400);
  }
  const text = body.text.replace(/[<>]/g, '').trim();
  if (text.length > speechTextLimit || !/\p{Script=Arabic}/u.test(text)) throw new SessionError('invalid_request', 400);
  return text;
}

async function* audioEvents(reader: ReadableStreamDefaultReader<string>) {
  let pending = '';
  let bytes = 0;
  try {
    while (true) {
      const item = await reader.read();
      if (item.done) break;
      pending += item.value;
      let newline = pending.indexOf('\n');
      while (newline !== -1) {
        if (newline > maxEventChars) throw new Error('invalid_speech_stream');
        const line = pending.slice(0, newline);
        pending = pending.slice(newline + 1);
        newline = pending.indexOf('\n');
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        const event = JSON.parse(data);
        if (event.event_type === 'error' || event.event_type === 'interaction.failed' || event.interaction?.status === 'failed') {
          throw new Error('speech_failed');
        }
        if (event.event_type !== 'step.delta' || event.delta?.type !== 'audio') continue;
        const { mime_type: mime, data: encoded } = event.delta;
        if (mime !== 'audio/l16' || typeof encoded !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
          throw new Error('invalid_speech_stream');
        }
        const chunk = Buffer.from(encoded, 'base64');
        bytes += chunk.length;
        if (!chunk.length || chunk.length % 2 || bytes > maxAudioBytes) throw new Error('invalid_speech_stream');
        yield new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength);
      }
      if (pending.length > maxEventChars) throw new Error('invalid_speech_stream');
    }
    if (!bytes || pending.trim()) throw new Error('invalid_speech_stream');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function streamSaudiSpeech(text: string, key: string, requestSignal: AbortSignal, fetcher = fetch) {
  const abort = new AbortController();
  const firstAudio = setTimeout(()=>abort.abort(),speechFirstAudioMs);
  const firstFailure=()=>abort.signal.aborted&&!requestSignal.aborted
    ?new SessionError('speech_first_audio_timeout',504):new SessionError('speech_unavailable',502);
  const response = await fetcher(endpoint, {
    method: 'POST',
    headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: SAUDI_SPEECH_MODEL,
      input: `Synthesize the transcript below exactly as written, in the everyday Saudi Riyadh (Najdi/Gulf) accent. Speak clearly at an ordinary pace.\n\nTranscript:\n${text}`,
      response_format: { type: 'audio' },
      generation_config: { speech_config: [{ voice: SAUDI_SPEECH_VOICE }] },
      stream: true,
      store: false,
    }),
    cache: 'no-store',
    // Workers support manual redirects. The non-2xx check below rejects them
    // without sending the API key to a second origin.
    redirect: 'manual',
    signal: AbortSignal.any([requestSignal, abort.signal, AbortSignal.timeout(18000)]),
  }).catch(()=>{
    clearTimeout(firstAudio);
    throw firstFailure();
  });
  if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) {
    clearTimeout(firstAudio);
    void response.body?.cancel().catch(() => {});
    if(response.status===429)throw new SessionError('speech_upstream_rate_limited',429);
    throw firstFailure();
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const chunks = audioEvents(reader);
  // Keep the first failure classifiable until valid PCM is available. This
  // does not wait for the rest of the response or add to time-to-first-byte.
  const cancelFirst=()=>{void reader.cancel().catch(()=>{});};
  abort.signal.addEventListener('abort',cancelFirst,{once:true});
  let first:Uint8Array;
  try{
    const item=await chunks.next();
    if(item.done||abort.signal.aborted)throw firstFailure();
    first=item.value;
  }catch{
    throw firstFailure();
  }finally{
    clearTimeout(firstAudio);
    abort.signal.removeEventListener('abort',cancelFirst);
  }
  return new ReadableStream<Uint8Array>({
    start(controller){controller.enqueue(first);},
    async pull(controller) {
      try {
        const item = await chunks.next();
        if (item.done) controller.close();
        else controller.enqueue(item.value);
      } catch {
        abort.abort();
        controller.error(new Error('speech_unavailable'));
      }
    },
    async cancel() {
      abort.abort();
      await reader.cancel().catch(() => {});
      await chunks.return(undefined).catch(() => {});
    },
  });
}
