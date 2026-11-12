import { outputLanguages } from './languages';
import type { AudioFrame, RealtimeTransport, SessionCredential, SocketTransport, TextEvent, TranslationProvider } from './types';
import { decodePcm16, encodePcm16, PcmResampler } from './pcm';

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
          // Most protocol errors are recoverable. Only session.closed or a
          // transport failure establishes closure. Never log upstream content.
          return;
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

/** Portable PCM WebSocket option for hosts with authenticated socket support.
 * Browser sessions continue using WebRTC. Pass only a short-lived credential.
 */
export class OpenAIPcmTransport implements RealtimeTransport {
  private generation = 0;
  private opened = false;
  private closing = false;
  private tick?: ReturnType<typeof setInterval>;
  private closeTimer?: ReturnType<typeof setTimeout>;
  private queue: Float32Array[] = [];
  private offset = 0;
  private queued = 0;
  private readonly resampler = new PcmResampler(24000);
  private error: (code:string)=>void = () => {};
  constructor(private readonly socket: SocketTransport) {}
  async connect(token:string, handlers:Parameters<RealtimeTransport['connect']>[1]) {
    this.finishClose();
    const generation = ++this.generation;
    this.error = handlers.error;
    await this.socket.connect('wss://api.openai.com/v1/realtime/translations?model=gpt-realtime-translate', {
      message: data => {
        if (generation !== this.generation && !(this.closing && generation === this.generation - 1)) return;
        let message: Record<string,unknown>;
        try { message = typeof data === 'string' ? JSON.parse(data) : data as Record<string,unknown>; } catch { return; }
        if (!message || typeof message !== 'object') return;
        if (this.closing) { if (message.type === 'session.closed') this.finishClose(); return; }
        if (generation !== this.generation) return;
        if (message.type === 'session.output_audio.delta' && typeof message.delta === 'string') {
          if ((message.channels ?? 1) !== 1 || (message.format ?? 'pcm16') !== 'pcm16' || (message.sample_rate ?? 24000) !== 24000) { this.fail('invalid_audio'); return; }
          try { handlers.audio(decodePcm16(message.delta, 24000)); } catch { this.fail('invalid_audio'); }
        } else handlers.message(message);
      },
      error: code => { if (this.closing) this.finishClose(); else if (generation === this.generation) this.fail(code); },
    }, { headers: { Authorization: `Bearer ${token}` } });
    if (generation !== this.generation) throw new Error('session_cancelled');
    this.opened = true;
    this.tick = setInterval(() => {
      if (!this.opened || generation !== this.generation) return;
      const samples = new Float32Array(4800);
      let written = 0;
      while (written < samples.length && this.queue.length) {
        const frame = this.queue[0]; const count = Math.min(frame.length-this.offset,samples.length-written);
        samples.set(frame.subarray(this.offset,this.offset+count),written);
        written+=count;this.offset+=count;this.queued-=count;
        if(this.offset===frame.length){this.queue.shift();this.offset=0;}
      }
      try { this.socket.send({ type:'session.input_audio_buffer.append', audio:encodePcm16(samples) }); }
      catch { this.fail('connection_lost'); }
    },200);
  }
  sendAudio(frame:AudioFrame) {
    if (!this.opened || this.closing) return;
    try {
      const samples=this.resampler.process(frame);
      if(this.queued+samples.length>48000){this.fail('audio_queue_overflow');return;}
      if(samples.length){this.queue.push(samples);this.queued+=samples.length;}
    } catch { this.fail('invalid_audio'); }
  }
  sendEvent(event:unknown) { if(this.opened&&!this.closing)this.socket.send(event); }
  close() {
    this.generation++;clearInterval(this.tick);this.tick=undefined;
    this.queue=[];this.offset=0;this.queued=0;this.resampler.reset();
    if(!this.opened){this.finishClose();return;}
    this.opened=false;this.closing=true;
    try { this.socket.send({type:'session.close'}); } catch { this.finishClose();return; }
    this.closeTimer=setTimeout(()=>this.finishClose(),1000);
  }
  private fail(code:string){this.generation++;this.finishClose();this.error(code);}
  private finishClose(){clearInterval(this.tick);clearTimeout(this.closeTimer);this.tick=undefined;this.closeTimer=undefined;this.opened=false;this.closing=false;this.queue=[];this.offset=0;this.queued=0;this.resampler.reset();this.socket.close();}
}
