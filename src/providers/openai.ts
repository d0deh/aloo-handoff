import { outputLanguages } from './languages';
import type { AudioFrame, RealtimeTransport, SessionCredential, TextEvent, TranslationProvider } from './types';

/** Protocol only. The host supplies WebRTC and audio through RealtimeTransport. */
export class OpenAIProvider implements TranslationProvider {
  private generation = 0;
  private active = false;
  private sourceText: (event: TextEvent) => void = () => {};
  private translatedText: (event: TextEvent) => void = () => {};
  private translatedAudio: (frame: AudioFrame) => void = () => {};
  private error: (code: string) => void = () => {};

  constructor(private readonly transport: RealtimeTransport) {}

  async start(credential: SessionCredential): Promise<void> {
    this.stop();
    if (!outputLanguages.openai.includes(credential.target)) {
      throw new Error('unsupported_language');
    }
    const generation = this.generation;
    await this.transport.connect(credential.token, {
      message: (data) => {
        if (generation !== this.generation) return;
        let event: unknown = data;
        if (typeof data === 'string') {
          try { event = JSON.parse(data); } catch { return; }
        }
        if (!event || typeof event !== 'object') return;
        const message = event as Record<string, unknown>;
        if (message.type === 'session.input_transcript.delta' && typeof message.delta === 'string') {
          this.sourceText({ text: message.delta });
        } else if (message.type === 'session.output_transcript.delta' && typeof message.delta === 'string') {
          this.translatedText({ text: message.delta, language: credential.target });
        } else if (message.type === 'error') {
          // Provider error messages can contain request content. Expose only a code.
          const details = message.error as { code?: unknown } | undefined;
          this.error(typeof details?.code === 'string' ? details.code : 'provider_error');
        } else if (message.type === 'session.closed') {
          this.active = false;
          this.error('connection_closed');
        }
      },
      audio: (frame) => {
        if (generation === this.generation) this.translatedAudio(frame);
      },
      error: (code) => {
        if (generation === this.generation) {
          this.active = false;
          this.error(code);
        }
      },
    });
    if (generation !== this.generation) throw new Error('session_cancelled');
    this.active = true;
  }

  sendAudio(frame: AudioFrame): void {
    if (this.active && frame.samples.length > 0) this.transport.sendAudio(frame);
  }

  endInput(): void {
    // Translation has no commit/response.create event. The host stops supplying
    // mic frames; the WebRTC transport continues supplying digital silence.
  }

  onSourceText(callback: (event: TextEvent) => void): void { this.sourceText = callback; }
  onTranslatedText(callback: (event: TextEvent) => void): void { this.translatedText = callback; }
  onTranslatedAudio(callback: (frame: AudioFrame) => void): void { this.translatedAudio = callback; }
  onError(callback: (code: string) => void): void { this.error = callback; }
  onTurnEnd(callback: () => void): void {
    // This continuous API has no utterance-complete event. The controller uses
    // output quiet time. Never invent a completion event from a transcript delta.
    void callback;
  }

  stop(): void {
    this.generation += 1;
    this.active = false;
    // End/pause discards pending playback. WebRTC teardown is intentional here;
    // the WebSocket-only graceful-drain workflow is not a per-utterance flush.
    this.transport.close();
  }
}

export function createOpenAIProvider(transport: RealtimeTransport): TranslationProvider {
  return new OpenAIProvider(transport);
}
