import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiProvider } from '../src/providers/gemini';
import { decodeBase64, decodePcm16, encodeBase64, encodePcm16, PcmResampler } from '../src/providers/pcm';
import type { SessionCredential, SocketTransport } from '../src/providers/types';

class TestSocket implements SocketTransport {
  url = '';
  sent: unknown[] = [];
  closeCount = 0;
  handlers?: Parameters<SocketTransport['connect']>[1];
  async connect(url: string, handlers: Parameters<SocketTransport['connect']>[1]) { this.url = url; this.handlers = handlers; }
  send(data: unknown) { this.sent.push(data); }
  close() { this.closeCount++; }
  receive(data: unknown) { this.handlers?.message(data); }
}

const credential = (target: SessionCredential['target'] = 'en'): SessionCredential => ({
  token: 'auth_tokens/test-token', expiresAt: Date.now() + 60000, target,
});

async function connect() {
  const socket = new TestSocket();
  const provider = new GeminiProvider(socket);
  const pending = provider.start(credential());
  await Promise.resolve();
  socket.receive({ setupComplete: {} });
  await pending;
  return { socket, provider };
}

afterEach(() => vi.useRealTimers());

describe('Gemini protocol', () => {
  it('recognizes generation completion and impending expiry without exposing provider content', async () => {
    const { socket, provider } = await connect(); const done = vi.fn(); const error = vi.fn();
    provider.onTurnEnd(done); provider.onError(error);
    socket.receive({ serverContent: { generationComplete: true } }); expect(done).toHaveBeenCalledOnce();
    socket.receive({ goAway: { timeLeft: '30s' } }); expect(error).toHaveBeenCalledWith('session_expired');provider.stop();
  });
  it('waits for setup acknowledgment and uses constrained ephemeral transport', async () => {
    const socket = new TestSocket();
    const provider = new GeminiProvider(socket);
    let started = false;
    const pending = provider.start(credential('zh')).then(() => { started = true; });
    await Promise.resolve();
    expect(started).toBe(false);
    const url = new URL(socket.url);
    expect(url.pathname).toContain('v1beta.GenerativeService.BidiGenerateContentConstrained');
    expect(url.searchParams.get('access_token')).toBe('auth_tokens/test-token');
    expect(url.searchParams.has('key')).toBe(false);
    expect(socket.sent[0]).toEqual({ setup: {
      model: 'models/gemini-3.5-live-translate-preview',
      generationConfig: { responseModalities: ['AUDIO'], translationConfig: { targetLanguageCode: 'zh-Hans', echoTargetLanguage: false } },
      inputAudioTranscription: {}, outputAudioTranscription: {}, sessionResumption: {},
    } });
    provider.sendAudio({ samples: new Float32Array([1]), sampleRate: 16000 });
    expect(socket.sent).toHaveLength(1);
    socket.receive({ setupComplete: {} });
    await pending;
    expect(started).toBe(true);
    provider.stop();
  });

  it('rejects long-lived credentials before making a connection', async () => {
    const socket = new TestSocket();
    const provider = new GeminiProvider(socket);
    await expect(provider.start({ ...credential(), token: 'long-lived-api-key' })).rejects.toThrow('invalid_credentials');
    expect(socket.url).toBe('');
  });

  it('delivers co-occurring captions, language codes and every audio part', async () => {
    const { socket, provider } = await connect();
    const source = vi.fn(); const translated = vi.fn(); const audio = vi.fn(); const end = vi.fn();
    provider.onSourceText(source); provider.onTranslatedText(translated); provider.onTranslatedAudio(audio); provider.onTurnEnd(end);
    socket.receive({ serverContent: {
      inputTranscription: { text: 'السلام عليكم', languageCode: 'ar-SA' },
      outputTranscription: { text: 'Hello', languageCode: 'en' },
      modelTurn: { parts: [
        { inlineData: { mimeType: 'audio/pcm;rate=24000', data: encodePcm16(new Float32Array([0.5, -0.5])) } },
        { inlineData: { mimeType: 'audio/pcm;rate=24000', data: encodePcm16(new Float32Array([0.25])) } },
      ] }, turnComplete: true,
    } });
    expect(source).toHaveBeenCalledWith({ text: 'السلام عليكم', language: 'ar-SA' });
    expect(translated).toHaveBeenCalledWith({ text: 'Hello', language: 'en' });
    expect(audio).toHaveBeenCalledTimes(2);
    expect(audio.mock.calls[0][0].sampleRate).toBe(24000);
    expect(audio.mock.calls[0][0].samples[1]).toBeCloseTo(-0.5);
    expect(end).toHaveBeenCalledOnce();
    provider.stop();
  });

  it('resamples input and flushes a hold only once, then allows another hold', async () => {
    const { socket, provider } = await connect();
    provider.sendAudio({ samples: new Float32Array(4800).fill(0.5), sampleRate: 48000 });
    const packet = socket.sent[1] as { realtimeInput: { audio: { data: string; mimeType: string } } };
    expect(packet.realtimeInput.audio.mimeType).toBe('audio/pcm;rate=16000');
    expect(decodeBase64(packet.realtimeInput.audio.data)).toHaveLength(3200);
    provider.endInput(); provider.endInput();
    expect(socket.sent).toHaveLength(3);
    expect(socket.sent[2]).toEqual({ realtimeInput: { audioStreamEnd: true } });
    provider.sendAudio({ samples: new Float32Array(1600), sampleRate: 16000 });
    provider.endInput();
    expect(socket.sent).toHaveLength(5);
    provider.stop();
  });

  it('reports interruptions without delivering interrupted audio', async () => {
    const { socket, provider } = await connect();
    const audio = vi.fn(); const error = vi.fn(); const end = vi.fn();
    provider.onTranslatedAudio(audio); provider.onError(error); provider.onTurnEnd(end);
    socket.receive({ serverContent: { interrupted: true, modelTurn: { parts: [{ inlineData: { data: 'AAA=' } }] } } });
    expect(error).toHaveBeenCalledWith('interrupted');
    expect(audio).not.toHaveBeenCalled(); expect(end).toHaveBeenCalledOnce();
    provider.stop();
  });

  it('times out a missing setup acknowledgment and closes transport', async () => {
    vi.useFakeTimers();
    const socket = new TestSocket();
    const provider = new GeminiProvider(socket, 50);
    const error = vi.fn(); provider.onError(error);
    const pending = expect(provider.start(credential())).rejects.toThrow('connection_timeout');
    await vi.advanceTimersByTimeAsync(51);
    await pending;
    expect(error).toHaveBeenCalledWith('connection_timeout');
    expect(socket.closeCount).toBeGreaterThan(1);
  });

  it('fails disconnected starts and ignores events after stop', async () => {
    const socket = new TestSocket(); const provider = new GeminiProvider(socket);
    const pending = expect(provider.start(credential())).rejects.toThrow('connection_lost');
    socket.handlers?.error('connection_lost');
    await pending;
    const source = vi.fn(); provider.onSourceText(source);
    socket.receive({ setupComplete: {}, serverContent: { inputTranscription: { text: 'late' } } });
    expect(source).not.toHaveBeenCalled();
  });

  it('clears a ready session on connection loss without leaking server error text', async () => {
    const { socket, provider } = await connect();
    const error = vi.fn(); provider.onError(error);
    socket.receive({ error: { message: 'private upstream text' } });
    expect(error).toHaveBeenCalledWith('provider_error');
    const count = socket.sent.length;
    provider.sendAudio({ samples: new Float32Array(1600), sampleRate: 16000 });
    expect(socket.sent).toHaveLength(count);
  });

  it('closes an established connection and suppresses stale audio after disconnect', async () => {
    const { socket, provider } = await connect();
    const error = vi.fn(); const audio = vi.fn();
    provider.onError(error); provider.onTranslatedAudio(audio);
    socket.handlers?.error('connection_lost');
    socket.receive({ serverContent: { modelTurn: { parts: [{ inlineData: { data: 'AAA=' } }] } } });
    expect(error).toHaveBeenCalledExactlyOnceWith('connection_lost');
    expect(audio).not.toHaveBeenCalled();
    expect(socket.closeCount).toBeGreaterThan(1);
  });
});

describe('portable PCM helpers', () => {
  it('encodes base64 without browser or Node helpers', () => {
    for (const values of [[], [1], [1, 2], [1, 2, 3], [0, 255, 128, 42]]) {
      expect([...decodeBase64(encodeBase64(Uint8Array.from(values)))]).toEqual(values);
    }
    expect(encodeBase64(Uint8Array.from([77, 97, 110]))).toBe('TWFu');
  });

  it('uses signed little-endian PCM and rejects incomplete samples', () => {
    const bytes = decodeBase64(encodePcm16(Float32Array.from([-1, 0, 1])));
    expect([...bytes]).toEqual([0, 128, 0, 0, 255, 127]);
    expect(() => decodePcm16('AA==')).toThrow('invalid_audio');
    expect(() => decodeBase64('bad$')).toThrow('invalid_audio');
  });

  it('preserves sample count and signal across fractional chunk boundaries', () => {
    const converter = new PcmResampler(16000);
    const output: number[] = [];
    for (let i = 0; i < 100; i++) output.push(...converter.process({ samples: new Float32Array(441).fill(0.25), sampleRate: 44100 }));
    expect(output).toHaveLength(16000);
    expect(output.every(sample => Math.abs(sample - 0.25) < 1e-6)).toBe(true);
  });
});
