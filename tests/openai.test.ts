import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { OpenAIProvider } from '../src/providers/openai';
import type { RealtimeTransport, SessionCredential } from '../src/providers/types';

const credential: SessionCredential = { token: 'ephemeral-test-value', expiresAt: 1_000, target: 'en' };
function fixture() {
  let handlers!: Parameters<RealtimeTransport['connect']>[1];
  const transport: RealtimeTransport = {
    connect: vi.fn(async (_token, value) => { handlers = value; }),
    sendAudio: vi.fn(), sendEvent: vi.fn(), close: vi.fn(),
  };
  const provider = new OpenAIProvider(transport);
  return { provider, transport, get handlers() { return handlers; } };
}

describe('OpenAI continuous translation adapter', () => {
  it('preserves exact source and translated deltas and associates the configured target', async () => {
    const f = fixture();
    const source = vi.fn();
    const translated = vi.fn();
    f.provider.onSourceText(source);
    f.provider.onTranslatedText(translated);
    await f.provider.start(credential);
    f.handlers.message({ type: 'session.input_transcript.delta', delta: ' السلام' });
    f.handlers.message({ type: 'session.output_transcript.delta', delta: 'Hello' });
    f.handlers.message(JSON.stringify({ type: 'session.output_transcript.delta', delta: ',' }));
    expect(source).toHaveBeenCalledWith({ text: ' السلام' });
    expect(translated.mock.calls).toEqual([[{ text: 'Hello', language: 'en' }], [{ text: ',', language: 'en' }]]);
  });

  it('uses the transport audio and never sends generic Realtime turn events', async () => {
    const f = fixture();
    const audio = vi.fn();
    const end = vi.fn();
    f.provider.onTranslatedAudio(audio);
    f.provider.onTurnEnd(end);
    await f.provider.start(credential);
    const frame = { samples: new Float32Array([0.1, -0.2]), sampleRate: 24_000 };
    f.provider.sendAudio(frame);
    f.handlers.audio(frame);
    f.provider.endInput();
    f.handlers.message({ type: 'response.done' });
    expect(f.transport.sendAudio).toHaveBeenCalledWith(frame);
    expect(audio).toHaveBeenCalledWith(frame);
    expect(f.transport.sendEvent).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  });

  it('rejects Arabic output before connecting', async () => {
    const f = fixture();
    await expect(f.provider.start({ ...credential, target: 'ar' })).rejects.toThrow('unsupported_language');
    expect(f.transport.connect).not.toHaveBeenCalled();
  });

  it('closes and discards late callbacks after stopping or replacing a session', async () => {
    const f = fixture();
    const translated = vi.fn();
    const error = vi.fn();
    const audio = vi.fn();
    f.provider.onTranslatedText(translated);
    f.provider.onTranslatedAudio(audio);
    f.provider.onError(error);
    await f.provider.start(credential);
    const previous = f.handlers;
    f.provider.stop();
    const frame = { samples: new Float32Array([0.1]), sampleRate: 24_000 };
    previous.message({ type: 'session.output_transcript.delta', delta: 'late' });
    previous.audio(frame);
    previous.error('connection_lost');
    f.provider.sendAudio(frame);
    expect(translated).not.toHaveBeenCalled();
    expect(audio).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(f.transport.sendAudio).not.toHaveBeenCalled();
    expect(f.transport.close).toHaveBeenCalledTimes(2);
    await f.provider.start({ ...credential, target: 'fr' });
    previous.message({ type: 'session.output_transcript.delta', delta: 'stale' });
    f.handlers.message({ type: 'session.output_transcript.delta', delta: 'Bonjour' });
    expect(translated).toHaveBeenCalledExactlyOnceWith({ text: 'Bonjour', language: 'fr' });
  });

  it('keeps recoverable errors alive and only fails on actual session closure', async () => {
    const f = fixture();
    const error = vi.fn();
    f.provider.onError(error);
    await f.provider.start(credential);
    f.handlers.message({ type: 'error', error: { code: 'invalid_language', message: 'sensitive content' } });
    f.handlers.message({ type: 'error', error: { message: 'sensitive content' } });
    expect(error).not.toHaveBeenCalled();
    f.provider.sendAudio({ samples: new Float32Array([0.1]), sampleRate:24000 });expect(f.transport.sendAudio).toHaveBeenCalledOnce();
    f.handlers.message({ type:'session.closed' });expect(error).toHaveBeenCalledExactlyOnceWith('connection_closed');
  });

  it('cannot become active after stop while connect is pending', async () => {
    const f = fixture();
    let resolve!: () => void;
    vi.mocked(f.transport.connect).mockImplementationOnce(() => new Promise<void>((done) => { resolve = done; }));
    const start = f.provider.start(credential);
    f.provider.stop();
    resolve();
    await expect(start).rejects.toThrow('session_cancelled');
    f.provider.sendAudio({ samples: new Float32Array([0.1]), sampleRate: 24_000 });
    expect(f.transport.sendAudio).not.toHaveBeenCalled();
  });
});

describe('OpenAI media isolation worklets', () => {
  function processors() {
    class Processor {
      port = { onmessage: undefined as ((event: { data: unknown }) => void) | undefined, postMessage: vi.fn() };
    }
    type Worklet = Processor & { process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean };
    const registry = new Map<string, new () => Worklet>();
    runInNewContext(readFileSync(new URL('../public/openai-audio-worklet.js', import.meta.url), 'utf8'), {
      AudioWorkletProcessor: Processor,
      sampleRate: 24_000,
      Float32Array,
      registerProcessor: (name: string, constructor: new () => Worklet) => registry.set(name, constructor),
    });
    return registry;
  }

  it('emits silence before and after supplied mic frames', () => {
    const Source = processors().get('tarjimak-openai-source')!;
    const source = new Source();
    const output = new Float32Array(4).fill(1);
    source.process([], [[output]]);
    expect([...output]).toEqual([0, 0, 0, 0]);
    source.port.onmessage?.({ data: { samples: new Float32Array([0.25, -0.5]), sampleRate: 24_000 } });
    source.process([], [[new Float32Array(1440)]]);
    source.process([], [[output]]);
    expect([...output]).toEqual([0.25, -0.5, 0, 0]);
    source.process([], [[output]]);
    expect([...output]).toEqual([0, 0, 0, 0]);
  });

  it('forwards received translation frames without audible pass-through', () => {
    const Capture = processors().get('tarjimak-openai-capture')!;
    const capture = new Capture();
    const input = new Float32Array(480).fill(0.25);
    const output = new Float32Array(480).fill(1);
    capture.process([[input]], [[output]]);
    expect(output.every((sample) => sample === 0)).toBe(true);
    expect(capture.port.postMessage).toHaveBeenCalledOnce();
    expect([...capture.port.postMessage.mock.calls[0][0]]).toEqual([...input]);
  });
});
