import type { ConversationState, Exchange } from '../core/conversation';
import { LiveFragments, LiveGate, type LiveExchange } from '../core/gpt-live';
import type { Settings } from '../core/settings';
import type { AudioFrame, Mode, Side } from '../providers/types';
import { BrowserAudio } from './audio';
import { OpenAIWebRTCTransport } from './openai-transport';

const REPLY_ACTIVE_RMS = .003; // About -50 dBFS: the reply is audible.
const REPLY_END_MS = 300; // Quiet this long ends the reply; LiveGate adds its own tail before reopening the mic.

/** A single continuous session, deliberately separate from the turn controller. */
export class GptLiveController {
  private state: ConversationState;
  private listeners = new Set<(state: ConversationState) => void>();
  private transport?: OpenAIWebRTCTransport;
  private gate?: LiveGate;
  private fragments?: LiveFragments;
  private epoch = 0;
  private playing = false;
  private quietMs = 0;
  private delegationCount = 0;
  constructor(private readonly settings: Settings, private readonly audio: BrowserAudio, initialHistory: Exchange[] = [], private readonly voice: 'gleam' | 'marin' = 'gleam') {
    this.state = { turnId: 1, history: initialHistory, liveHistory: [], phase: 'connecting', mode: 'auto', micLive: false, muted: false, activeSide: null, speakingSide: null, canReplay: false, fallback: null, error: null, captions: { a: {source:'',translation:''}, b: {source:'',translation:''} } };
    audio.onDrain(() => this.gate?.drained());
    audio.onError(code => this.pause(code));
    audio.onInterruption(code => this.pause(code));
  }
  getSnapshot = () => this.state;
  getDelegationCount = () => this.delegationCount;
  subscribe = (callback: (state: ConversationState) => void) => { this.listeners.add(callback); return () => { this.listeners.delete(callback); }; };
  private update(patch: Partial<ConversationState>) { this.state = {...this.state, ...patch}; for (const callback of this.listeners) callback(this.state); }
  private capture(enabled: boolean) {
    this.transport?.setInputMuted(!enabled);
    this.audio.setCapture(enabled);
    if (enabled) { this.playing = false; this.quietMs = 0; }
    this.update({ micLive: enabled, phase: enabled ? 'listening' : this.state.phase });
  }
  private setCurrent(turn: LiveExchange) {
    const captions: ConversationState['captions'] = {a:{source:'',translation:''}, b:{source:'',translation:''}};
    if (turn.side) captions[turn.side] = { source: turn.source, translation: turn.translation, translationLanguage: turn.outputLanguage };
    this.update({ liveCurrent: turn, captions, activeSide: turn.side, speakingSide: turn.side ? turn.side === 'a' ? 'b' : 'a' : null });
  }
  private event(value: unknown) {
    if (!value || typeof value !== 'object') return;
    const event = value as {type?:unknown;delta?:unknown;start_ms?:unknown;end_ms?:unknown;language?:unknown};
    if (event.type === 'session.closed') {
      this.pause('connection_lost');
      return;
    }
    if (event.type === 'session.input_transcript.delta') this.gate?.speech();
    if (event.type === 'session.input_transcript.delta' || event.type === 'session.output_transcript.delta') {
      this.fragments?.append(event);
      if (this.fragments) this.setCurrent(this.fragments.current());
    } else if (event.type === 'session.delegation.created') this.delegationCount++;
  }
  /** The reply plays straight from WebRTC; frames here only time the microphone gate. */
  private output(frame: AudioFrame) {
    if (!this.gate || !frame.samples.length) return;
    let energy = 0;
    for (const value of frame.samples) energy += value * value;
    const active = Math.sqrt(energy / frame.samples.length) > REPLY_ACTIVE_RMS;
    if (active) {
      this.quietMs = 0;
      if (!this.playing) { this.playing = true; this.gate.output(); this.audio.setExternalPlayback(true); this.update({ phase: 'speaking' }); }
    } else if (this.playing) {
      this.quietMs += frame.samples.length / frame.sampleRate * 1000;
      // Once only: LiveGate restarts its tail on every call.
      if (this.quietMs >= REPLY_END_MS) { this.playing = false; this.audio.setExternalPlayback(false); this.gate.drained(); }
    }
  }
  async start() { await this.connect(); }
  private async connect() {
    if (this.state.phase === 'ended') return;
    const epoch = ++this.epoch;
    this.update({ phase: 'connecting', error: null });
    const unlocked = this.audio.unlock();
    const initialized = this.audio.initialize('direct');
    try {
      await Promise.all([unlocked, initialized]);
      if (epoch !== this.epoch) return;
      const microphone = this.audio.microphoneTrack();
      if (!microphone) throw new Error('mic_unavailable');
      const transport = new OpenAIWebRTCTransport(this.audio.context, {a:this.settings.a,b:this.settings.b,voice:this.voice}, {microphone, output:this.audio.externalOutput()});
      this.transport = transport;
      this.fragments = new LiveFragments(this.settings.a, this.settings.b, turn => {
        this.update({ liveHistory: [...(this.state.liveHistory ?? []), turn], turnId: this.state.turnId + 1 });
      });
      await transport.connect('', { message: event => { if (epoch === this.epoch) this.event(event); }, audio: frame => { if (epoch === this.epoch) this.output(frame); }, error: code => { if (epoch === this.epoch) this.pause(code); } });
      if (epoch !== this.epoch) return;
      this.gate = new LiveGate(enabled => this.capture(enabled), reason => this.pause(reason));
      this.gate.start();
    } catch (error) {
      if (epoch === this.epoch) this.pause(error instanceof Error ? error.message : 'connection_failed');
    }
  }
  pause(reason: string | null = null) {
    if (this.state.phase === 'paused' || this.state.phase === 'ended') return;
    this.epoch++;
    this.gate?.close(); this.gate = undefined;
    this.fragments?.finish(); this.fragments?.close(); this.fragments = undefined;
    this.transport?.close(); this.transport = undefined;
    this.audio.setCapture(false); this.audio.stopPlayback(); this.audio.setExternalPlayback(false); this.audio.releaseMicrophone();
    this.playing = false; this.quietMs = 0;
    this.update({ phase:'paused', error:reason==='connection_lost'?'gpt_live_connection_lost':reason, micLive:false, activeSide:null, speakingSide:null, liveCurrent:undefined, captions:{a:{source:'',translation:''},b:{source:'',translation:''}} });
  }
  async resume() { if (this.state.phase === 'paused') await this.connect(); }
  end() { if (this.state.phase === 'ended') return; this.pause(); this.audio.close(); this.update({ phase:'ended', history:[], liveHistory:[] }); }
  setMuted(muted: boolean) { this.audio.setMuted(muted); this.update({ muted }); }
  recordInteraction() { /* Continuous sessions have their own bounded lifetime. */ }
  hold(side: Side) { void side; /* No push-to-talk on GPT-Live. */ }
  release(side: Side, notifyIfSilent = false) { void side; void notifyIfSilent; /* No push-to-talk on GPT-Live. */ }
  tapRelease(side: Side, turnId: number): 'silent' | 'speech' | null { void side; void turnId; return null; }
  replay() { /* Replay is deliberately unavailable on this prototype. */ }
  async setMode(mode: Mode) { void mode; /* This provider always listens hands-free. */ }
}
