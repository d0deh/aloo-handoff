import { outputLanguages } from './languages';
import { geminiSetup } from './gemini-instruction';
import { decodePcm16, encodePcm16, PcmResampler } from './pcm';
import type { AudioFrame, SessionCredential, SocketTransport, TextEvent, TranslationProvider } from './types';

const endpoint = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained';
const inputTailFrame = encodePcm16(new Float32Array(1600));
const maximumPendingSilenceSeconds = 6;
// Adaptive tail, in 100 ms frames: at least 1 s, then stop once 1 s passes
// without new source or translated text, and never more than 3 s.
const adaptiveTail = { minimum: 10, quiet: 10, maximum: 30 };
export type GeminiTail = 'fixed' | 'adaptive';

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
  private inputSecondsSent = 0;
  private inputTailRemaining = 0;
  private inputTailTimer?: ReturnType<typeof setTimeout>;
  private inputTailSent = 0;
  private inputTailLastText = 0;
  private outputEnabled = false;
  private outputGeneration = 0;
  private hasOutputAudio = false;
  private pendingSilenceSeconds = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private pending?: { resolve: () => void; reject: (error: Error) => void };
  private readonly resampler = new PcmResampler(16000);
  private sourceText: (event: TextEvent) => void = () => {};
  private translatedText: (event: TextEvent) => void = () => {};
  private translatedAudio: (frame: AudioFrame) => void = () => {};
  private error: (code: string) => void = () => {};
  private turnEnd: () => void = () => {};

  constructor(private readonly transport: SocketTransport, private readonly timeoutMs = 12000, private readonly tail: GeminiTail = 'fixed') {}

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
    void this.transport.connect(`${endpoint}?access_token=${encodeURIComponent(credential.token)}`, {
      message: data => { if (generation === this.generation) this.receive(data); },
      error: code => { if (generation === this.generation) this.fail(code); },
    }).then(() => {
      if (generation !== this.generation || !this.pending) return;
      this.transport.send({ setup: geminiSetup(credential.target) });
    }).catch(() => { if (generation === this.generation) this.fail('connection_lost'); });
    return promise;
  }

  sendAudio(frame: AudioFrame): void {
    if (!this.ready) return;
    if (frame.samples.length && this.inputTailRemaining) {
      this.cancelInputTail();
      this.resampler.reset();
    }
    let samples: Float32Array;
    try {
      samples = this.resampler.process(frame);
    } catch {
      this.fail('invalid_audio');
      return;
    }
    if (!samples.length) return;
    try {
      this.outputEnabled = true;
      this.sentInput = true;
      this.transport.send({ realtimeInput: { audio: { data: encodePcm16(samples), mimeType: 'audio/pcm;rate=16000' } } });
      this.inputSecondsSent += samples.length / 16000;
    } catch {
      this.fail('connection_lost');
    }
  }

  endInput(): void {
    if (!this.ready || !this.sentInput || this.inputTailRemaining) return;
    // The translation stream needs a short, paced silence after brief speech.
    // Sixteen 100 ms frames provide a 1.6-second tail before audioStreamEnd.
    this.inputTailRemaining = this.tail === 'adaptive' ? adaptiveTail.maximum : 16;
    this.inputTailSent = 0;
    this.inputTailLastText = 0;
    this.scheduleInputTail();
  }

  finishTurn(): void {
    this.cancelInputTail();
    this.sentInput = false;
    this.resampler.reset();
    this.outputGeneration++;
    this.outputEnabled = false;
    this.hasOutputAudio = false;
    this.pendingSilenceSeconds = 0;
  }

  getInputSecondsSent(): number { return this.inputSecondsSent; }

  onSourceText(callback: (event: TextEvent) => void): void { this.sourceText = callback; }
  onTranslatedText(callback: (event: TextEvent) => void): void { this.translatedText = callback; }
  onTranslatedAudio(callback: (frame: AudioFrame) => void): void { this.translatedAudio = callback; }
  onError(callback: (code: string) => void): void { this.error = callback; }
  onTurnEnd(callback: () => void): void { this.turnEnd = callback; }

  stop(): void {
    this.generation++;
    this.ready = false;
    this.finishTurn();
    clearTimeout(this.timer);
    this.timer = undefined;
    const pending = this.pending;
    this.pending = undefined;
    pending?.reject(new Error('session_stopped'));
    this.transport.close();
  }

  private cancelInputTail(): void {
    clearTimeout(this.inputTailTimer);
    this.inputTailTimer = undefined;
    this.inputTailRemaining = 0;
  }

  private scheduleInputTail(): void {
    this.inputTailTimer = setTimeout(() => {
      this.inputTailTimer = undefined;
      if (!this.ready || !this.inputTailRemaining) return;
      try {
        this.transport.send({ realtimeInput: { audio: { data: inputTailFrame, mimeType: 'audio/pcm;rate=16000' } } });
        this.inputSecondsSent += 0.1;
        if (!this.ready || !this.inputTailRemaining) return;
        this.inputTailRemaining--;
        this.inputTailSent++;
        if (this.tail === 'adaptive' && this.inputTailSent >= adaptiveTail.minimum &&
          this.inputTailSent - this.inputTailLastText >= adaptiveTail.quiet) this.inputTailRemaining = 0;
        if (this.inputTailRemaining) this.scheduleInputTail();
        else {
          this.sentInput = false;
          this.resampler.reset();
          this.transport.send({ realtimeInput: { audioStreamEnd: true } });
        }
      } catch {
        this.fail('connection_lost');
      }
    }, 100);
  }

  private outputActive(generation: number): boolean {
    return this.ready && this.outputEnabled && generation === this.outputGeneration;
  }

  private deliverAudio(frame: AudioFrame, generation: number): void {
    if (!frame.samples.length || !this.outputActive(generation)) return;
    const firstNonzero = frame.samples.findIndex(sample => sample !== 0);
    if (firstNonzero === -1) {
      // Continuous translation can emit exact-zero PCM indefinitely. Retain only
      // a bounded interior pause; leading and terminal silence need no playback.
      if (this.hasOutputAudio) this.pendingSilenceSeconds = Math.min(maximumPendingSilenceSeconds,
        this.pendingSilenceSeconds + frame.samples.length / frame.sampleRate);
      return;
    }
    // Remove digital silence at the start of the first voiced packet too.
    // Preserve quiet nonzero onset and every interior sample for replay.
    if (!this.hasOutputAudio && firstNonzero) frame = { ...frame, samples: frame.samples.subarray(firstNonzero) };
    const silenceSeconds = this.pendingSilenceSeconds;
    this.pendingSilenceSeconds = 0;
    this.hasOutputAudio = true;
    if (silenceSeconds) this.translatedAudio({
      samples: new Float32Array(Math.round(silenceSeconds * frame.sampleRate)), sampleRate: frame.sampleRate,
    });
    if (this.outputActive(generation)) this.translatedAudio(frame);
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
      this.finishTurn();
      this.error('interrupted');
      this.turnEnd();
      return;
    }
    if (!this.outputEnabled) return;
    const generation = this.outputGeneration;
    const source = textEvent(content.inputTranscription);
    const translated = textEvent(content.outputTranscription);
    if ((source || translated) && this.inputTailRemaining) this.inputTailLastText = this.inputTailSent;
    if (source) this.sourceText(source);
    if (!this.outputActive(generation)) return;
    if (translated) this.translatedText(translated);
    if (!this.outputActive(generation)) return;
    const parts = object(content.modelTurn)?.parts;
    if (Array.isArray(parts)) {
      for (const part of parts) {
        if (!this.outputActive(generation)) return;
        const audio = object(object(part)?.inlineData);
        if (!audio || typeof audio.data !== 'string') continue;
        const mimeType = typeof audio.mimeType === 'string' ? audio.mimeType : 'audio/pcm;rate=24000';
        if (!mimeType.startsWith('audio/pcm')) continue;
        const sampleRate = Number(/(?:^|;)\s*rate=(\d+)/.exec(mimeType)?.[1] ?? 24000);
        try {
          if (!Number.isFinite(sampleRate) || sampleRate <= 0 || sampleRate > 96000) throw new Error('invalid_audio');
          this.deliverAudio(decodePcm16(audio.data, sampleRate), generation);
        }
        catch { this.fail('invalid_audio'); return; }
      }
    }
    if (this.outputActive(generation) && (content.turnComplete || content.generationComplete)) this.turnEnd();
  }
}
