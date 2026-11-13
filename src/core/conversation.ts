import type { AudioFrame, Language, Mode, ProviderId, SessionCredential, Side, TextEvent, TranslationProvider } from '../providers/types';
import { normalizeLanguage, supportsPair } from '../providers/languages';
import type { UtteranceMetric } from './metrics';

export interface ConversationAudio {
  unlock(): Promise<void>;
  initialize(): Promise<void>;
  releaseMicrophone?(): void;
  onFrame(callback: (frame: AudioFrame) => void): void;
  onDrain(callback: () => void): void;
  onError?(callback: (code: string) => void): void;
  onInterruption?(callback: (code: string) => void): void;
  setCapture(enabled: boolean): void;
  flushCapture?(): Promise<void>;
  play(frame: AudioFrame, onStart?: () => void): void;
  stopPlayback(): void;
  setMuted(muted: boolean): void;
  close(): void;
}
export type ConversationSettings = { provider: ProviderId; a: Language; b: Language; mode: Mode };
export type Exchange = {id:number;side:Side;source:string;translation:string};
export type ConversationState = {
  turnId: number;
  history: Exchange[];
  phase: 'connecting' | 'ready' | 'listening' | 'translating' | 'speaking' | 'paused' | 'error' | 'ended';
  mode: Mode;
  micLive: boolean;
  muted: boolean;
  activeSide: Side | null;
  speakingSide: Side | null;
  canReplay: boolean;
  fallback: string | null;
  error: string | null;
  retryAt?: number;
  captions: Record<Side, { source: string; translation: string }>;
};
type Options = {
  settings: ConversationSettings;
  audio: ConversationAudio;
  createProvider: (side: Side) => TranslationProvider;
  getCredentials: () => Promise<Record<Side, SessionCredential>>;
  initialHistory?: Exchange[];
  onMetric?: (metric: UtteranceMetric) => void;
  now?: () => number;
};
type Turn = {
  id: number;
  mode: Mode;
  side: Side | null;
  start: number;
  wallStart: string;
  end: number | null;
  firstSource: Record<Side, number | null>;
  firstTranslation: Record<Side, number | null>;
  firstReceived: Record<Side, number | null>;
  firstAudio: number | null;
  lastEvent: number;
  lastVoice: number;
  hasVoice: boolean;
  seconds: number;
  inputSecondsAtStart: Record<Side, number | null>;
  outputSeconds: number;
  muted: boolean;
  pending: Record<Side, AudioFrame[]>;
  source: Record<Side, string>;
  translated: Record<Side, string>;
  replay: AudioFrame[];
  playing: boolean;
  lastDrainAt: number | null;
  finished: Record<Side, boolean>;
};
const sides: Side[] = ['a', 'b'];
const opposite = (side: Side): Side => side === 'a' ? 'b' : 'a';
const emptyCaptions = () => ({a: {source:'',translation:''}, b:{source:'',translation:''}});
const OPENAI_QUIET_MS = 2500;
// Continuous translation does not always emit completion flags. Keep a bounded
// quiet fallback; any new caption/audio restarts it, including quiet nonzero PCM.
const GEMINI_FALLBACK_MS = 3000;
const LATE_OUTPUT_GUARD_MS = 800;
const NO_OUTPUT_MS = 12000;
const MAX_AUTO_TURN_MS = 20000;
const MAX_HOLD_TURN_MS = 60000;
const NO_INTERACTION_MS = 10 * 60 * 1000;
const IDLE_MS = {hold:10 * 60 * 1000,auto:3 * 60 * 1000};
const MAX_EMPTY_AUTO_TURNS = 5;

/** No network, storage, DOM or React dependency: deterministic turn/audio state machine. */
export class ConversationController {
  private state: ConversationState;
  private listeners = new Set<(state: ConversationState) => void>();
  private providers: Partial<Record<Side, TranslationProvider>> = {};
  private epoch = 0;
  private turnCount = 0;
  private turn: Turn | null = null;
  private frameHistory: AudioFrame[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private safetyTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private interactionTimer: ReturnType<typeof setTimeout> | null = null;
  private emptyAutoTurns = 0;
  private releaseTimer: ReturnType<typeof setTimeout> | null = null;
  private lastReplay: { frames: AudioFrame[]; side: Side } | null = null;
  private replaying = false;
  private readonly now: () => number;

  constructor(private readonly options: Options) {
    this.now = options.now ?? (() => performance.now());
    const history=options.initialHistory?.map(exchange=>({...exchange}))??[];
    this.turnCount=history.reduce((max,exchange)=>Math.max(max,exchange.id),0);
    this.state = { turnId:this.turnCount, history, phase:'connecting', mode:options.settings.mode, micLive:false, muted:false, activeSide:null, speakingSide:null, canReplay:false, fallback:null, error:null, captions:emptyCaptions() };
    options.audio.onFrame(frame => this.receiveFrame(frame));
    options.audio.onDrain(() => this.audioDrained());
    options.audio.onError?.(code => this.fail(code));
    options.audio.onInterruption?.(code => this.pause(code));
  }
  getSnapshot = () => this.state;
  subscribe = (callback: (state: ConversationState) => void) => { this.listeners.add(callback); return () => { this.listeners.delete(callback); }; };
  private update(patch: Partial<ConversationState>) {
    const previous = this.state.phase;
    this.state = {...this.state, ...patch};
    if (patch.phase && (previous !== patch.phase || !this.idleTimer)) {
      if (this.idleTimer) clearTimeout(this.idleTimer);
      this.idleTimer = patch.phase === 'ready' ? setTimeout(() => { if (this.state.phase === 'ready' && !this.turn) this.pause('idle'); }, IDLE_MS[this.state.mode]) : null;
    }
    if (patch.phase === 'paused' || patch.phase === 'ended' || patch.phase === 'error') {
      if (this.interactionTimer) clearTimeout(this.interactionTimer);
      this.interactionTimer = null;
    }
    for (const callback of this.listeners) callback(this.state);
  }
  private capture(enabled: boolean) { this.options.audio.setCapture(enabled); if (this.state.micLive !== enabled) this.update({micLive:enabled}); }
  private clearTimers() { if (this.timer) clearTimeout(this.timer); if (this.safetyTimer) clearTimeout(this.safetyTimer); if (this.releaseTimer) clearTimeout(this.releaseTimer); this.timer = this.safetyTimer = this.releaseTimer = null; }

  /** Called by the host only for screen interaction, never by VAD/provider events. */
  recordInteraction() {
    if (this.state.phase === 'paused' || this.state.phase === 'error' || this.state.phase === 'ended') return;
    if (this.interactionTimer) clearTimeout(this.interactionTimer);
    this.interactionTimer = setTimeout(() => this.pause('idle'), NO_INTERACTION_MS);
  }

  async start() { await this.connect(); }
  private async connect() {
    if (this.state.phase === 'ended') return;
    const {provider,a,b} = this.options.settings;
    if (!supportsPair(provider,a,b)) { this.fail('unsupported_pair'); return; }
    const epoch = ++this.epoch;
    this.update({phase:'connecting',error:null,retryAt:undefined});
    this.emptyAutoTurns = 0;
    this.recordInteraction();
    this.capture(false);
    try {
      // Both platform calls begin synchronously in the Start/Resume gesture.
      // Pause releases capture, so each connection reacquires before minting.
      await Promise.all([this.options.audio.unlock(), this.options.audio.initialize()]);
      if (epoch !== this.epoch) return;
      const credentials = await this.options.getCredentials();
      if (epoch !== this.epoch) return;
      for (const side of sides) {
        const session = this.options.createProvider(side);
        this.providers[side] = session;
        const current = () => epoch === this.epoch && this.state.phase !== 'ended' && this.state.phase !== 'paused';
        session.onSourceText(event => { if (current()) this.sourceText(side,event); });
        session.onTranslatedText(event => { if (current()) this.translatedText(side,event); });
        session.onTranslatedAudio(frame => { if (current()) this.translatedAudio(side,frame); });
        session.onError(code => { if (current()) { if (code === 'interrupted') this.rejectAmbiguous(); else if (code === 'session_expired') this.pause(code); else this.fail(code); } });
        session.onTurnEnd(() => { if (current() && this.turn?.hasVoice) { this.turn.finished[side] = true; this.scheduleFinish(); } });
      }
      await Promise.all(sides.map(side => this.providers[side]!.start(credentials[side])));
      if (epoch !== this.epoch) return;
      this.update({phase:'ready'});
      this.enableIdleCapture();
    } catch (error) {
      if (epoch === this.epoch) {
        const seconds = error && typeof error === 'object' && 'retryAfterSeconds' in error ? error.retryAfterSeconds : undefined;
        const retryAt = typeof seconds === 'number' && Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= 86400 ? Date.now() + seconds * 1000 : undefined;
        this.fail(error instanceof Error ? error.message : 'connection_failed', retryAt);
      }
    }
  }

  private automaticDirectionAvailable() {
    if (this.options.settings.provider === 'gemini') return true;
    const {a,b} = this.options.settings;
    return script(a) !== script(b);
  }
  private enableIdleCapture() {
    if (this.state.mode === 'auto' && !this.automaticDirectionAvailable()) {
      this.update({fallback:'ambiguous_direction'});
      this.capture(false);
    } else this.capture(this.state.mode === 'auto' && !this.state.fallback && this.state.phase === 'ready');
  }
  hold(side: Side) {
    if (this.state.mode !== 'hold' || this.state.phase !== 'ready' || this.turn || this.replaying) return;
    this.beginTurn(side);
    this.capture(true);
  }
  release(side: Side) {
    if (this.state.mode !== 'hold' || this.turn?.side !== side || this.turn.end !== null) return;
    if (!this.turn.hasVoice) {
      this.capture(false);
      this.providers[side]?.endInput();
      this.complete('cancelled');
      return;
    }
    if (this.releaseTimer) return;
    const turn = this.turn;
    this.releaseTimer = setTimeout(async () => {
      try {
        await this.options.audio.flushCapture?.();
        if (this.turn === turn && turn.end === null) this.endInput(turn.lastVoice);
      } catch { if (this.turn === turn) this.fail('audio_processing_failed'); }
      finally { this.releaseTimer = null; }
    }, 250);
  }
  private beginTurn(side: Side | null) {
    const now = this.now();
    // Only the active conversation owns this thread. Metrics never receive text.
    const previousSide=sides.find(value=>this.state.captions[value].source||this.state.captions[value].translation);
    const history=previousSide&&this.state.turnId&&!this.state.history.some(value=>value.id===this.state.turnId)
      ? [...this.state.history,{id:this.state.turnId,side:previousSide,...this.state.captions[previousSide]}]
      : this.state.history;
    this.turn = { id:++this.turnCount, mode:this.state.mode, side, start:now, wallStart:new Date().toISOString(), end:null, firstSource:{a:null,b:null}, firstTranslation:{a:null,b:null}, firstReceived:{a:null,b:null}, firstAudio:null, lastEvent:now, lastVoice:now, hasVoice:false, seconds:0, inputSecondsAtStart:{a:this.providers.a?.getInputSecondsSent?.()??null,b:this.providers.b?.getInputSecondsSent?.()??null}, outputSeconds:0, muted:this.state.muted, pending:{a:[],b:[]}, source:{a:'',b:''}, translated:{a:'',b:''}, replay:[], playing:false, lastDrainAt:null, finished:{a:false,b:false} };
    this.update({turnId:this.turn.id,history,phase:'listening',activeSide:side,speakingSide:null,captions:emptyCaptions(),error:null,
      ...(this.state.fallback==='long_utterance'?{fallback:null}:{})});
    this.safetyTimer = setTimeout(() => {
      if (this.turn?.end === null) {
        this.endInput(this.now());
        this.update({fallback:'long_utterance'});
      }
    }, this.state.mode === 'hold' ? MAX_HOLD_TURN_MS : MAX_AUTO_TURN_MS);
  }
  private receiveFrame(frame: AudioFrame) {
    if (!this.state.micLive || this.state.phase === 'paused' || this.state.phase === 'error' || this.state.phase === 'ended' || this.replaying) return;
    const now = this.now();
    const voiced = rms(frame.samples) >= 0.014;
    if (this.state.mode === 'auto' && !this.turn) {
      this.frameHistory.push(frame);
      if (this.frameHistory.length > 3) this.frameHistory.shift();
      if (!voiced) return;
      this.beginTurn(null);
      this.markVoice(frame,now);
      // Keep onset consonants without sending unrelated idle room audio.
      const history = this.frameHistory;
      this.frameHistory = [];
      for (const item of history) this.sendFrame(item);
      return;
    }
    const turn = this.turn;
    if (!turn || turn.end !== null) return;
    if (voiced) this.markVoice(frame,now);
    this.sendFrame(frame);
    if (this.turn === turn && this.state.mode === 'auto' && now - turn.lastVoice >= 600) this.endInput(turn.lastVoice);
  }
  private markVoice(frame: AudioFrame, now: number) {
    if (!this.turn) return;
    if (!this.turn.hasVoice) {
      const onset = now - frame.samples.length / frame.sampleRate * 1000;
      this.turn.start = this.turn.mode === 'auto' ? onset : Math.max(this.turn.start,onset);
      this.turn.hasVoice = true;
    }
    this.turn.lastVoice = now;
  }
  private sendFrame(frame: AudioFrame) {
    const turn = this.turn;
    if (!turn || turn.end !== null) return;
    const destinations = turn.mode === 'auto' ? sides : [turn.side!];
    for (const side of destinations) {
      // A streaming generation may finish before a held utterance does. New
      // input invalidates that earlier signal; wait for this segment instead.
      turn.finished[side] = false;
      this.providers[side]?.sendAudio(frame);
      if (this.turn !== turn) return; // A synchronous transport error may complete the turn.
      turn.seconds += frame.samples.length / frame.sampleRate;
    }
  }
  private endInput(end: number) {
    const turn = this.turn;
    if (!turn || turn.end !== null) return;
    turn.end = end;
    this.capture(false);
    if (this.safetyTimer) clearTimeout(this.safetyTimer);
    const destinations = turn.mode === 'auto' ? sides : [turn.side!];
    for (const side of destinations) this.providers[side]?.endInput();
    this.update({phase:'translating'});
    this.flushAudio();
    this.scheduleFinish();
  }
  private sourceText(side: Side, event: TextEvent) {
    const turn = this.turn;
    if (!turn?.hasVoice || !event.text) return;
    turn.firstSource[side] ??= this.now();
    turn.source[side] += event.text;
    if (turn.mode === 'auto') {
      const detected = event.language ? normalizeLanguage(event.language) : this.options.settings.provider === 'openai' ? inferDistinctLanguage(turn.source[side], this.options.settings.a, this.options.settings.b) : undefined;
      if (event.language && !detected) { this.rejectAmbiguous(); return; }
      if (detected) {
        const detectedSide = detected === this.options.settings.a ? 'a' : detected === this.options.settings.b ? 'b' : null;
        if (!detectedSide) { this.rejectAmbiguous(); return; }
        if (turn.side && turn.side !== detectedSide) { this.rejectAmbiguous(); return; }
        turn.side = detectedSide;
        this.update({activeSide:detectedSide});
      }
    }
    if (turn.side !== side) return;
    turn.lastEvent = this.now();
    this.showCaptions();
    this.flushAudio();
    this.scheduleFinish();
  }
  private translatedText(side: Side, event: TextEvent) {
    const turn = this.turn;
    if (!turn?.hasVoice || !event.text) return;
    turn.firstTranslation[side] ??= this.now();
    turn.finished[side] = false;
    turn.translated[side] += event.text;
    if (turn.side !== side) return;
    turn.lastEvent = this.now();
    this.showCaptions();
    this.scheduleFinish();
  }
  private showCaptions() {
    const turn = this.turn;
    if (!turn?.side) return;
    const captions = emptyCaptions();
    captions[turn.side] = {source:turn.source[turn.side],translation:turn.translated[turn.side]};
    this.update({captions});
  }
  private translatedAudio(side: Side, frame: AudioFrame) {
    const turn = this.turn;
    if (!turn?.hasVoice || !frame.samples.length || (turn.side && turn.side !== side)) return;
    // Continuous streams can keep emitting after a prior turn. Output before
    // this speaker's first voice, including deferred leading silence, is stale.
    if (turn.firstReceived[side] === null && frame.samples.every(sample => sample === 0)) return;
    turn.finished[side] = false;
    turn.firstReceived[side] ??= this.now();
    // Bound in-memory audio to 90 seconds per utterance; no audio goes to storage.
    turn.outputSeconds += frame.samples.length / frame.sampleRate;
    if (turn.outputSeconds > 90) { this.fail('output_too_long'); return; }
    turn.pending[side].push(frame);
    if (turn.side === side) turn.lastEvent = this.now();
    this.flushAudio();
    this.scheduleFinish();
  }
  private flushAudio() {
    const turn = this.turn;
    if (!turn?.side || turn.end === null) return;
    const pending = turn.pending[turn.side];
    turn.pending[opposite(turn.side)] = [];
    if (!pending.length) return;
    this.capture(false);
    while (pending.length) {
      const frame = pending.shift()!;
      turn.replay.push(frame);
      let playback = frame;
      if (this.options.settings.provider === 'gemini' && !turn.playing && turn.lastDrainAt !== null && frame.samples.every(sample => sample === 0)) {
        // Deferred digital silence may already have elapsed after playback drained.
        // Spend that credit once across the batch; replay keeps the original frame.
        const elapsedSamples = Math.floor(Math.max(0,this.now()-turn.lastDrainAt)*frame.sampleRate/1000);
        const skipped = Math.min(frame.samples.length,elapsedSamples);
        turn.lastDrainAt += skipped/frame.sampleRate*1000;
        if (skipped === frame.samples.length) continue;
        playback = {...frame,samples:frame.samples.subarray(skipped)};
      }
      turn.playing = true;
      turn.lastDrainAt = null;
      this.update({phase:'speaking',speakingSide:opposite(turn.side)});
      this.options.audio.play(playback, () => {
        if (this.turn === turn && turn.firstAudio === null) turn.firstAudio = this.now();
      });
    }
  }
  private audioDrained() {
    if (this.replaying) {
      this.replaying = false;
      this.timer = setTimeout(() => { if (this.state.phase !== 'ended' && this.state.phase !== 'paused' && !this.turn) { this.update({phase:'ready',speakingSide:null}); this.enableIdleCapture(); } }, 350);
      return;
    }
    if (this.turn) {
      if (this.turn.playing) this.turn.lastDrainAt = this.now();
      this.turn.playing = false;
      this.scheduleFinish();
    }
  }
  private scheduleFinish() {
    const turn = this.turn;
    if (!turn || turn.end === null) return;
    if (this.timer) clearTimeout(this.timer);
    const hasOutput = turn.replay.length > 0;
    const completeSignal = this.options.settings.provider === 'gemini' && turn.side && turn.finished[turn.side];
    const quiet = this.options.settings.provider === 'openai' ? OPENAI_QUIET_MS : GEMINI_FALLBACK_MS;
    // Once the provider is done and playback has drained, finishTurn gates late
    // packets immediately. Its 800 ms quarantine also covers the echo tail;
    // a separate 350 ms delay here used to charge that guard twice.
    // Without a signal, early streamed output cannot spend the quiet window
    // before the speaker's final voice and cut off the new input's response.
    const wait = completeSignal ? 0 : hasOutput ? Math.max(0, quiet - (this.now() - Math.max(turn.lastEvent, turn.end))) : Math.max(1, NO_OUTPUT_MS - (this.now() - turn.end));
    this.timer = setTimeout(() => {
      if (this.turn !== turn) return;
      if (turn.playing) return;
      // Noise can produce neither a direction nor a translation. Retry only a
      // bounded number of empty Auto turns; ambiguous output still needs a user.
      if (turn.mode === 'auto' && !hasTranslatedOutput(turn)) {
        this.complete('no_output');
        return;
      }
      if (!turn.side) { this.rejectAmbiguous(); return; }
      if (!turn.replay.length) { if (turn.mode === 'auto') this.update({fallback:'no_translation'}); this.complete('no_output'); this.update({error:'no_translation'}); return; }
      this.complete('completed');
    }, wait);
  }
  private rejectAmbiguous() {
    this.capture(false);
    this.options.audio.stopPlayback();
    this.update({fallback:'ambiguous_direction'});
    this.complete('ambiguous');
    this.capture(false);
  }
  private complete(outcome: UtteranceMetric['outcome'], allowCapture = true) {
    const turn = this.turn;
    this.clearTimers();
    for (const side of sides) this.providers[side]?.finishTurn?.();
    if (turn) {
      if (outcome === 'completed' && turn.side && turn.replay.length) this.lastReplay = {side:turn.side,frames:turn.replay};
      const destinations = turn.mode === 'auto' ? sides : [turn.side!];
      const wireSeconds = destinations.map(side => {
        const start = turn.inputSecondsAtStart[side], end = this.providers[side]?.getInputSecondsSent?.();
        return start !== null && end !== undefined && Number.isFinite(end) ? Math.max(0,end-start) : null;
      });
      const seconds = wireSeconds.every(value => value !== null) ? wireSeconds.reduce((sum,value) => sum+value,0) : turn.seconds;
      const metric: UtteranceMetric = {
        id:`${turn.wallStart}-${turn.id}`, startedAt:turn.wallStart, provider:this.options.settings.provider,
        languageA:this.options.settings.a, languageB:this.options.settings.b,
        sourceLanguage:turn.side ? this.options.settings[turn.side] : null,
        targetLanguage:turn.side ? this.options.settings[opposite(turn.side)] : null,
        mode:turn.mode,
        firstSourceCaptionMs:turn.side && turn.firstSource[turn.side] !== null ? Math.max(0,turn.firstSource[turn.side]!-turn.start) : null,
        firstTranslatedCaptionMs:turn.side && turn.firstTranslation[turn.side] !== null ? Math.max(0,turn.firstTranslation[turn.side]!-turn.start) : null,
        firstAudioReceivedMs:turn.side && turn.firstReceived[turn.side] !== null ? Math.max(0,turn.firstReceived[turn.side]!-turn.start) : null,
        playbackOnsetMs:turn.firstAudio === null ? null : Math.max(0,turn.firstAudio-turn.start),
        endToAudioMs:turn.firstAudio === null || turn.end === null ? null : Math.max(0,turn.firstAudio-turn.end),
        audioSecondsSent:Math.round(seconds*10000)/10000, muted:turn.muted, outcome,
      };
      try { this.options.onMetric?.(metric); } catch { /* Local storage may be full/disabled; audio state must still settle safely. */ }
    }
    this.turn = null;
    this.frameHistory = [];
    if (turn?.mode === 'auto' && allowCapture && outcome !== 'cancelled' && outcome !== 'error') {
      this.emptyAutoTurns = hasTranslatedOutput(turn) ? 0 : this.emptyAutoTurns + 1;
      if (this.emptyAutoTurns >= MAX_EMPTY_AUTO_TURNS) {
        this.pause('idle');
        return;
      }
    }
    const ready = () => { this.update({phase:'ready',activeSide:null,speakingSide:null,canReplay:!!this.lastReplay}); if (allowCapture) this.enableIdleCapture(); };
    if (outcome === 'completed' && allowCapture) {
      // Continuous provider streams do not carry our utterance IDs. Keep both
      // buttons/capture blocked while late output is discarded with no turn.
      this.update({phase:'translating',activeSide:null,speakingSide:null});
      this.timer = setTimeout(ready, LATE_OUTPUT_GUARD_MS);
    } else ready();
  }
  pause(reason: string | null = null) {
    if (this.state.phase === 'ended' || this.state.phase === 'paused') return;
    this.epoch++;
    this.capture(false);
    this.options.audio.stopPlayback();
    this.replaying = false;
    // Detach the turn before complete can re-enable automatic capture.
    this.update({fallback:this.state.fallback ?? 'paused'});
    this.complete('cancelled',false);
    for (const session of Object.values(this.providers)) session.stop();
    this.providers = {};
    this.options.audio.releaseMicrophone?.();
    this.update({phase:'paused',micLive:false,error:reason,fallback:reason === 'idle' || this.state.fallback === 'paused' ? null : this.state.fallback});
  }
  async resume() { if (this.state.phase === 'paused') await this.connect(); }
  replay() {
    if (!this.lastReplay || this.turn || this.state.phase !== 'ready') return;
    this.capture(false);
    this.replaying = true;
    this.update({phase:'speaking',speakingSide:opposite(this.lastReplay.side)});
    for (const frame of this.lastReplay.frames) this.options.audio.play(frame);
  }
  setMuted(muted: boolean) {
    this.options.audio.setMuted(muted);
    if (this.turn && muted) this.turn.muted = true;
    this.update({muted});
  }
  async setMode(mode: Mode) {
    if (this.state.mode === mode && !this.state.fallback) return;
    const phase = this.state.phase;
    if (phase === 'ended' || phase === 'error' || phase === 'paused') {
      this.update({mode,fallback:null});
      return;
    }
    // Old continuous-stream output has no utterance ID. Close it when changing
    // modes so a fallback press cannot reassign its pending audio to a new turn.
    this.pause();
    this.update({mode,fallback:null});
    await this.resume();
  }
  private fail(code: string, retryAt?: number) {
    if (this.state.phase === 'ended') return;
    this.epoch++;
    this.capture(false);
    this.options.audio.stopPlayback();
    this.update({fallback:'connection_error'});
    this.complete('error');
    for (const session of Object.values(this.providers)) session.stop();
    this.providers = {};
    this.options.audio.close();
    this.update({phase:'error',error:code,retryAt, micLive:false});
  }
  end() {
    if (this.state.phase === 'ended') return;
    this.epoch++;
    this.capture(false);
    this.options.audio.stopPlayback();
    this.update({fallback:'ended'});
    this.complete('cancelled');
    for (const session of Object.values(this.providers)) session.stop();
    this.providers = {};
    this.lastReplay = null;
    this.replaying = false;
    this.options.initialHistory = undefined;
    this.options.audio.close();
    this.update({phase:'ended',micLive:false,canReplay:false,turnId:0,history:[],captions:emptyCaptions()});
  }
}

function hasTranslatedOutput(turn: Turn) {
  const hasOutput = (side: Side) => !!turn.translated[side].trim() || turn.firstReceived[side] !== null;
  return turn.side ? hasOutput(turn.side) : sides.some(hasOutput);
}
function rms(samples: Float32Array) { let energy = 0; for (const sample of samples) energy += sample * sample; return Math.sqrt(energy / Math.max(1,samples.length)); }
function script(language: Language) { return language === 'zh' ? 'han' : language === 'hi' ? 'devanagari' : language === 'bn' ? 'bengali' : language === 'ar' || language === 'ur' ? 'arabic' : 'latin'; }
function inferDistinctLanguage(text: string, a: Language, b: Language): Language | undefined {
  if (script(a) === script(b)) return undefined;
  const detected = /[\u3400-\u9fff]/u.test(text) ? 'han' : /[\u0900-\u097f]/u.test(text) ? 'devanagari' : /[\u0980-\u09ff]/u.test(text) ? 'bengali' : /[\u0600-\u06ff]/u.test(text) ? 'arabic' : /[A-Za-z]{3}/u.test(text) ? 'latin' : undefined;
  return detected === script(a) ? a : detected === script(b) ? b : undefined;
}
