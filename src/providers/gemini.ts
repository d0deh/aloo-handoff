import { outputLanguages } from './languages';
import { decodePcm16, encodePcm16, PcmResampler } from './pcm';
import type { AudioFrame, SessionCredential, SocketTransport, TextEvent, TranslationProvider } from './types';

const endpoint = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const model = 'models/gemini-3.5-live-translate-preview';

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

function textEvent(value: unknown): TextEvent | undefined {
  const data = object(value);
  if (!data || typeof data.text !== 'string' || !data.text) return undefined;
  return { text: data.text, language: typeof data.languageCode === 'string' ? data.languageCode : undefined };
}

/** Provider protocol only. Inject browser or React Native WebSocket transport. */
export class GeminiProvider implements TranslationProvider {
  private ready = false;
  private generation = 0;
  private sentInput = false;
  private timer?: ReturnType<typeof setTimeout>;
  private pending?: { resolve: () => void; reject: (error: Error) => void };
  private readonly resampler = new PcmResampler(16000);
  private sourceText: (event: TextEvent) => void = () => {};
  private translatedText: (event: TextEvent) => void = () => {};
  private translatedAudio: (frame: AudioFrame) => void = () => {};
  private error: (code: string) => void = () => {};
  private turnEnd: () => void = () => {};

  constructor(private readonly transport: SocketTransport, private readonly timeoutMs = 12000) {}

  start(credential: SessionCredential): Promise<void> {
    this.stop();
    if (!credential.token.startsWith('auth_tokens/')) return Promise.reject(new Error('invalid_credentials'));
    if (!Number.isFinite(credential.expiresAt) || credential.expiresAt <= Date.now()) {
      return Promise.reject(new Error('session_expired'));
    }
    if (!outputLanguages.gemini.includes(credential.target)) return Promise.reject(new Error('unsupported_language'));
    const generation = this.generation;
    const promise = new Promise<void>((resolve, reject) => { this.pending = { resolve, reject }; });
    this.timer = setTimeout(() => this.fail('connection_timeout'), this.timeoutMs);
    const targetLanguageCode = credential.target === 'zh' ? 'zh-Hans' : credential.target;
    void this.transport.connect(`${endpoint}?access_token=${encodeURIComponent(credential.token)}`, {
      message: data => { if (generation === this.generation) this.receive(data); },
      error: code => { if (generation === this.generation) this.fail(code); },
    }).then(() => {
      if (generation !== this.generation || !this.pending) return;
      this.transport.send({
        setup: {
          model,
          generationConfig: {
            responseModalities: ['AUDIO'],
            translationConfig: { targetLanguageCode, echoTargetLanguage: false },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          sessionResumption: {},
        },
      });
    }).catch(() => { if (generation === this.generation) this.fail('connection_lost'); });
    return promise;
  }

  sendAudio(frame: AudioFrame): void {
    if (!this.ready) return;
    let samples: Float32Array;
    try {
      samples = this.resampler.process(frame);
    } catch {
      this.fail('invalid_audio');
      return;
    }
    if (!samples.length) return;
    try {
      this.transport.send({ realtimeInput: { audio: { data: encodePcm16(samples), mimeType: 'audio/pcm;rate=16000' } } });
      this.sentInput = true;
    } catch {
      this.fail('connection_lost');
    }
  }

  endInput(): void {
    if (!this.ready || !this.sentInput) return;
    try {
      this.transport.send({ realtimeInput: { audioStreamEnd: true } });
      this.sentInput = false;
      this.resampler.reset();
    } catch {
      this.fail('connection_lost');
    }
  }

  onSourceText(callback: (event: TextEvent) => void): void { this.sourceText = callback; }
  onTranslatedText(callback: (event: TextEvent) => void): void { this.translatedText = callback; }
  onTranslatedAudio(callback: (frame: AudioFrame) => void): void { this.translatedAudio = callback; }
  onError(callback: (code: string) => void): void { this.error = callback; }
  onTurnEnd(callback: () => void): void { this.turnEnd = callback; }

  stop(): void {
    this.generation++;
    this.ready = false;
    this.sentInput = false;
    this.resampler.reset();
    clearTimeout(this.timer);
    this.timer = undefined;
    const pending = this.pending;
    this.pending = undefined;
    pending?.reject(new Error('session_stopped'));
    this.transport.close();
  }

  private fail(code: string): void {
    if (!this.ready && !this.pending) return;
    const pending = this.pending;
    this.pending = undefined;
    pending?.reject(new Error(code));
    this.stop();
    this.error(code);
  }

  private receive(value: unknown): void {
    const message = object(value);
    if (!message) return;
    if (message.error) { this.fail('provider_error'); return; }
    if ('setupComplete' in message && this.pending) {
      clearTimeout(this.timer);
      this.timer = undefined;
      this.ready = true;
      const pending = this.pending;
      this.pending = undefined;
      pending.resolve();
    }
    if (!this.ready) return;
    if (message.goAway) { this.fail('session_expired'); return; }
    const content = object(message.serverContent);
    if (!content) return;
    if (content.interrupted) {
      this.error('interrupted');
      this.turnEnd();
      return;
    }
    const source = textEvent(content.inputTranscription);
    const translated = textEvent(content.outputTranscription);
    if (source) this.sourceText(source);
    if (translated) this.translatedText(translated);
    const parts = object(content.modelTurn)?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        const audio = object(object(part)?.inlineData);
        if (!audio || typeof audio.data !== 'string') continue;
        const mimeType = typeof audio.mimeType === 'string' ? audio.mimeType : 'audio/pcm;rate=24000';
        if (!mimeType.startsWith('audio/pcm')) continue;
        const sampleRate = Number(/(?:^|;)\s*rate=(\d+)/.exec(mimeType)?.[1] ?? 24000);
        try { this.translatedAudio(decodePcm16(audio.data, sampleRate)); }
        catch { this.fail('invalid_audio'); return; }
      }
    }
    if (content.turnComplete || content.generationComplete) this.turnEnd();
  }
}
