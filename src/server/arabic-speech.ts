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
    throw new SessionError('speech_unavailable',502);
  });
  if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) {
    clearTimeout(firstAudio);
    void response.body?.cancel().catch(() => {});
    throw new SessionError('speech_unavailable', 502);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const chunks = audioEvents(reader);
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const item = await chunks.next();
        clearTimeout(firstAudio);
        if (item.done) controller.close();
        else controller.enqueue(item.value);
      } catch {
        clearTimeout(firstAudio);
        abort.abort();
        controller.error(new Error('speech_unavailable'));
      }
    },
    async cancel() {
      clearTimeout(firstAudio);
      abort.abort();
      await reader.cancel().catch(() => {});
      await chunks.return(undefined).catch(() => {});
    },
  });
}
