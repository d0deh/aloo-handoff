import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeminiProvider } from '../src/providers/gemini';
import { GEMINI_ARABIC_GULF_INSTRUCTION, GEMINI_MEANING_INSTRUCTION, geminiInstruction } from '../src/providers/gemini-instruction';
import { decodeBase64, decodePcm16, encodeBase64, encodePcm16, PcmResampler } from '../src/providers/pcm';
import type { SessionCredential, SocketTransport } from '../src/providers/types';
import liveTail from './fixtures/gemini-live-tail.json';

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

async function connect(target?: SessionCredential['target']) {
  const socket = new TestSocket();
  const provider = new GeminiProvider(socket);
  const pending = provider.start(credential(target));
  await Promise.resolve();
  socket.receive({ setupComplete: {} });
  await pending;
  return { socket, provider };
}

function sendInput(provider: GeminiProvider) {
  provider.sendAudio({ samples: new Float32Array(1600).fill(0.25), sampleRate: 16000 });
}

function audioContent(samples: Float32Array) {
  return { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: encodePcm16(samples) } }] } };
}

afterEach(() => vi.useRealTimers());

describe('Gemini protocol', () => {
  it('recognizes generation completion and impending expiry without exposing provider content', async () => {
    const { socket, provider } = await connect(); const done = vi.fn(); const error = vi.fn();
    provider.onTurnEnd(done); provider.onError(error);
    sendInput(provider);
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
      systemInstruction: { parts: [{ text: geminiInstruction('zh') }] },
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

  it('asks every direction for meaning and only Arabic for the Saudi register', async () => {
    const {socket,provider} = await connect('ar');
    expect(socket.sent[0]).toMatchObject({setup:{
      systemInstruction:{parts:[{text:geminiInstruction('ar')}]},
      generationConfig:{translationConfig:{targetLanguageCode:'ar',echoTargetLanguage:false}},
    }});
    expect(geminiInstruction('ar')).toContain(GEMINI_MEANING_INSTRUCTION);expect(geminiInstruction('ar')).toContain(GEMINI_ARABIC_GULF_INSTRUCTION);
    expect(geminiInstruction('en')).toContain(GEMINI_MEANING_INSTRUCTION);expect(geminiInstruction('en')).not.toContain(GEMINI_ARABIC_GULF_INSTRUCTION);
    provider.stop();
  });

  it('delivers co-occurring captions, language codes and every audio part', async () => {
    const { socket, provider } = await connect();
    const source = vi.fn(); const translated = vi.fn(); const audio = vi.fn(); const end = vi.fn();
    provider.onSourceText(source); provider.onTranslatedText(translated); provider.onTranslatedAudio(audio); provider.onTurnEnd(end);
    sendInput(provider);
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

  it('resamples input and paces one 1.6-second tail before ending each hold', async () => {
    vi.useFakeTimers();
    const { socket, provider } = await connect();
    provider.sendAudio({ samples: new Float32Array(4800).fill(0.5), sampleRate: 48000 });
    const packet = socket.sent[1] as { realtimeInput: { audio: { data: string; mimeType: string } } };
    expect(packet.realtimeInput.audio.mimeType).toBe('audio/pcm;rate=16000');
    expect(decodeBase64(packet.realtimeInput.audio.data)).toHaveLength(3200);
    provider.endInput(); provider.endInput();
    expect(socket.sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(99);
    expect(socket.sent).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    const firstTail = socket.sent[2] as typeof packet;
    expect(decodePcm16(firstTail.realtimeInput.audio.data).samples).toEqual(new Float32Array(1600));
    await vi.advanceTimersByTimeAsync(1499);
    expect(socket.sent).toHaveLength(17);
    expect(socket.sent).not.toContainEqual({ realtimeInput: { audioStreamEnd: true } });
    await vi.advanceTimersByTimeAsync(1);
    expect(socket.sent).toHaveLength(19);
    expect(socket.sent[18]).toEqual({ realtimeInput: { audioStreamEnd: true } });
    expect(provider.getInputSecondsSent()).toBeCloseTo(1.7);
    provider.endInput();
    await vi.advanceTimersByTimeAsync(500);
    expect(socket.sent).toHaveLength(19);
    provider.sendAudio({ samples: new Float32Array(1600), sampleRate: 16000 });
    provider.endInput();
    await vi.advanceTimersByTimeAsync(1600);
    expect(socket.sent).toHaveLength(37);
    expect(provider.getInputSecondsSent()).toBeCloseTo(3.4);
    provider.stop();
  });

  it.each([
    ['no text after release ends after 1 s', [] as number[], 1000],
    ['text at 0.55 s waits 1 s past it', [550], 1500],
    ['text at 0.95 s waits 1 s past it', [550, 950], 1900],
    ['text that keeps arriving is capped at 3 s', [550, 1050, 1550, 2050, 2550, 2950], 3000],
  ])('adaptive tail: %s', async (_name, textAt, endAt) => {
    vi.useFakeTimers();
    const socket = new TestSocket();
    const provider = new GeminiProvider(socket, 12000, 'adaptive');
    const pending = provider.start(credential()); await Promise.resolve(); socket.receive({ setupComplete: {} }); await pending;
    provider.sendAudio({ samples: new Float32Array(1600).fill(.2), sampleRate: 16000 });
    provider.endInput();
    const ended = () => socket.sent.some(packet => JSON.stringify(packet).includes('audioStreamEnd'));
    let elapsed = 0;
    for (const at of textAt) {
      await vi.advanceTimersByTimeAsync(at - elapsed); elapsed = at;
      socket.receive({ serverContent: { outputTranscription: { text: 'كلمة ' } } });
    }
    await vi.advanceTimersByTimeAsync(endAt - 1 - elapsed);
    expect(ended()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(ended()).toBe(true);
    expect(provider.getInputSecondsSent()).toBeCloseTo(.1 + endAt / 1000);
    provider.stop();
  });

  it('cancels an old input tail when real input resumes and counts only sent PCM', async () => {
    vi.useFakeTimers();
    const { socket, provider } = await connect();
    sendInput(provider); provider.endInput();
    await vi.advanceTimersByTimeAsync(350);
    expect(provider.getInputSecondsSent()).toBeCloseTo(0.4);
    sendInput(provider);
    const count = socket.sent.length;
    await vi.advanceTimersByTimeAsync(3000);
    expect(socket.sent).toHaveLength(count);
    expect(provider.getInputSecondsSent()).toBeCloseTo(0.5);
    expect(socket.sent).not.toContainEqual({ realtimeInput: { audioStreamEnd: true } });
    provider.endInput();
    await vi.advanceTimersByTimeAsync(1600);
    expect(provider.getInputSecondsSent()).toBeCloseTo(2.1);
    expect(socket.sent.filter(packet => JSON.stringify(packet).includes('audioStreamEnd'))).toHaveLength(1);
    provider.stop();
  });

  it.each(['finish', 'stop', 'failure', 'interruption'] as const)('cancels a pending input tail on %s without resetting its sent counter', async action => {
    vi.useFakeTimers();
    const { socket, provider } = await connect();
    sendInput(provider); provider.endInput();
    await vi.advanceTimersByTimeAsync(250);
    if (action === 'finish') provider.finishTurn();
    if (action === 'stop') provider.stop();
    if (action === 'failure') socket.handlers?.error('connection_lost');
    if (action === 'interruption') socket.receive({ serverContent: { interrupted: true } });
    const count = socket.sent.length;
    await vi.advanceTimersByTimeAsync(3000);
    expect(socket.sent).toHaveLength(count);
    expect(provider.getInputSecondsSent()).toBeCloseTo(0.3);
    provider.stop();
    expect(provider.getInputSecondsSent()).toBeCloseTo(0.3);
  });

  it('replays the sanitized 250 ms live sequence without treating terminal zeros as audio', async () => {
    vi.useFakeTimers();
    const { socket, provider } = await connect();
    const audio = vi.fn(); const source = vi.fn(); const translated = vi.fn(); const end = vi.fn();
    provider.onTranslatedAudio(audio); provider.onSourceText(source); provider.onTranslatedText(translated); provider.onTurnEnd(end);
    sendInput(provider);
    let elapsed = 0;
    for (const event of liveTail.events) {
      for (let repeat = 0; repeat < (event.repeat ?? 1); repeat++) {
        const at = event.atMs + repeat * (event.everyMs ?? 0);
        await vi.advanceTimersByTimeAsync(at - elapsed); elapsed = at;
        const content = { ...event.serverContent, modelTurn: { parts: event.serverContent.modelTurn.parts.map(part => {
          const samples = new Float32Array(liveTail.samplesPerPacket);
          if (part.inlineData.data === '$speech') samples[0] = 0.5;
          if (part.inlineData.data === '$quiet') { samples[0] = 1 / 32768; samples[1] = -1 / 32768; }
          return { inlineData: { mimeType: `audio/pcm;rate=${liveTail.sampleRate}`, data: encodePcm16(samples) } };
        }) } };
        socket.receive({ serverContent: content });
      }
    }
    expect(source).toHaveBeenCalledExactlyOnceWith({ text: 'fixture source', language: 'en' });
    expect(translated).toHaveBeenCalledExactlyOnceWith({ text: 'fixture translation', language: 'ar' });
    expect(audio).toHaveBeenCalledTimes(3);
    expect(audio.mock.calls[1][0].samples).toEqual(new Float32Array(12000));
    expect([...audio.mock.calls[2][0].samples.slice(0, 2)]).toEqual([1 / 32768, -1 / 32768]);
    expect(end).not.toHaveBeenCalled();
    // Even an eight-second zero stream retains at most six seconds if speech resumes.
    socket.receive({ serverContent: audioContent(new Float32Array([0.25])) });
    expect(audio).toHaveBeenCalledTimes(5);
    expect(audio.mock.calls[3][0].samples).toHaveLength(6 * 24000);
    provider.finishTurn();
    socket.receive({ serverContent: audioContent(new Float32Array([0.25])) });
    expect(audio).toHaveBeenCalledTimes(5);
    provider.stop();
  });

  it('trims the first packet’s exact silence and preserves its quiet onset and later pauses', async () => {
    const { socket, provider } = await connect();
    const audio = vi.fn();
    provider.onTranslatedAudio(audio);
    sendInput(provider);
    socket.receive({ serverContent: audioContent(new Float32Array([0, 0, 1 / 32768, .25])) });
    socket.receive({ serverContent: audioContent(new Float32Array([0, -.25, 0])) });
    expect(Array.from(audio.mock.calls[0][0].samples)).toEqual([1 / 32768, 8192 / 32768]);
    expect(Array.from(audio.mock.calls[1][0].samples)).toEqual([0, -.25, 0]);
    provider.stop();
  });

  it('keeps captions and completion on a zero-only packet, and gates finished turns until input', async () => {
    const { socket, provider } = await connect();
    const audio = vi.fn(); const source = vi.fn(); const translated = vi.fn(); const end = vi.fn();
    provider.onTranslatedAudio(audio); provider.onSourceText(source); provider.onTranslatedText(translated); provider.onTurnEnd(end);
    sendInput(provider);
    const content = { ...audioContent(new Float32Array(6000)), inputTranscription: { text: 'fixture source' },
      outputTranscription: { text: 'fixture translation' }, generationComplete: true };
    socket.receive({ serverContent: content });
    expect(audio).not.toHaveBeenCalled();
    expect(source).toHaveBeenCalledOnce(); expect(translated).toHaveBeenCalledOnce(); expect(end).toHaveBeenCalledOnce();
    socket.receive({ serverContent: audioContent(new Float32Array([0.25])) });
    socket.receive({ serverContent: audioContent(new Float32Array(6000)) });
    provider.finishTurn();
    socket.receive({ serverContent: content });
    socket.receive({ serverContent: audioContent(new Float32Array([0.25])) });
    expect(audio).toHaveBeenCalledOnce(); expect(source).toHaveBeenCalledOnce(); expect(translated).toHaveBeenCalledOnce(); expect(end).toHaveBeenCalledOnce();
    sendInput(provider);
    socket.receive({ serverContent: audioContent(new Float32Array([0.25])) });
    expect(audio).toHaveBeenCalledTimes(2);
    expect(audio.mock.calls[1][0].samples).toHaveLength(1);
    provider.stop();
  });

  it('stops the remainder of a packet if finishing during a deferred silence callback', async () => {
    const { socket, provider } = await connect(); const audio = vi.fn();
    provider.onTranslatedAudio(frame => { audio(frame); if (frame.samples.every(sample => sample === 0)) provider.finishTurn(); });
    sendInput(provider);
    socket.receive({ serverContent: audioContent(new Float32Array([0.25])) });
    socket.receive({ serverContent: audioContent(new Float32Array(6000)) });
    socket.receive({ serverContent: audioContent(new Float32Array([0.5])) });
    expect(audio).toHaveBeenCalledTimes(2);
    provider.stop();
  });

  it.each(['stop', 'failure', 'interruption'] as const)('discards deferred output silence on %s before a new turn', async action => {
    const { socket, provider } = await connect(); const audio = vi.fn();
    provider.onTranslatedAudio(audio); sendInput(provider);
    socket.receive({ serverContent: audioContent(new Float32Array([0.25])) });
    socket.receive({ serverContent: audioContent(new Float32Array(6000)) });
    if (action === 'stop') provider.stop();
    if (action === 'failure') socket.handlers?.error('connection_lost');
    if (action === 'interruption') socket.receive({ serverContent: { interrupted: true } });
    socket.receive({ serverContent: audioContent(new Float32Array([0.5])) });
    expect(audio).toHaveBeenCalledOnce();
    if (action !== 'interruption') {
      const started = provider.start(credential());
      await Promise.resolve(); socket.receive({ setupComplete: {} }); await started;
    }
    sendInput(provider);
    socket.receive({ serverContent: audioContent(new Float32Array([0.5])) });
    expect(audio).toHaveBeenCalledTimes(2);
    expect(audio.mock.calls[1][0].samples).toHaveLength(1);
    provider.stop();
  });

  it('reports interruptions without delivering interrupted audio', async () => {
    const { socket, provider } = await connect();
    const audio = vi.fn(); const error = vi.fn(); const end = vi.fn();
    provider.onTranslatedAudio(audio); provider.onError(error); provider.onTurnEnd(end);
    sendInput(provider);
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
