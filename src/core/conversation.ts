import type { AudioFrame, Language, Mode, ProviderId, SessionCredential, Side, TextEvent, TranslationProvider } from '../providers/types';
import { normalizeLanguage, supportsPair } from '../providers/languages';
import type { UtteranceMetric } from './metrics';
import { TapSpeech, tapTiming } from './tap';
import { DEFAULT_TUNING, type Tuning } from './tuning';
import { shortSpeechTurnLimit, speechSentenceLength, speechTextLimit, updateSpeechText } from './speech-sentences';
import { SpeechPlaybackError, type SpeechFailureReason } from './speech-failure';
import type { LiveExchange } from './gpt-live';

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
  beginReply?(): void;
  preparePlayback?(frame: AudioFrame): AudioFrame;
  play(frame: AudioFrame, onStart?: () => void): void;
  stopPlayback(): void;
  setMuted(muted: boolean): void;
  close(): void;
}
export type ConversationSettings = { provider: ProviderId; a: Language; b: Language; mode: Mode };
export type SpeakArabic = (sentence: string, signal: AbortSignal, onFrame: (frame: AudioFrame) => void) => Promise<void>;
type SaudiTurn = {
  abort: AbortController;
  cursor: number;
  prefix: string;
  submitted: number;
  running: boolean;
  generated: boolean;
  finalized: boolean;
  mode: 'saudi' | 'live' | 'partial';
  liveFrames: AudioFrame[];
  liveSeconds: number;
  failure?: SpeechFailureReason;
};
type Captions = {source:string;translation:string;sourceLanguage?:Language;translationLanguage?:Language};
export type Exchange = Captions & {id:number;side:Side};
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
  captions: Record<Side, Captions>;
  liveHistory?: LiveExchange[];
  liveCurrent?: LiveExchange;
};
type Options = {
  settings: ConversationSettings;
  audio: ConversationAudio;
  createProvider: (side: Side) => TranslationProvider;
  getCredentials: (side?: Side) => Promise<Partial<Record<Side, SessionCredential>>>;
  speakArabic?: SpeakArabic;
  initialHistory?: Exchange[];
  onMetric?: (metric: UtteranceMetric) => void;
  now?: () => number;
  /** Read once when the conversation starts; a turn never mixes two values. */
  tuning?: Pick<Tuning, 'tapQuietMs' | 'tapUnfinishedMs' | 'autoQuietMs'>;
};
type Turn = {
  id: number;
  mode: Mode;
  side: Side | null;
  start: number;
  wallStart: string;
  end: number | null;
  responseStart: number | null;
  firstSource: Record<Side, number | null>;
  firstTranslation: Record<Side, number | null>;
  firstReceived: Record<Side, number | null>;
  firstAudio: number | null;
  lastEvent: number;
  lastVoice: number;
  hasVoice: boolean;
  tap?: TapSpeech;
  probing?: boolean;
  releaseRequested: boolean;
  seconds: number;
  inputSecondsAtStart: Record<Side, number | null>;
  outputSeconds: number;
  muted: boolean;
  pending: Record<Side, AudioFrame[]>;
  source: Record<Side, string>;
  translated: Record<Side, string>;
  sourceLanguage: Partial<Record<Side, Language>>;
  translationLanguage: Partial<Record<Side, Language>>;
  replay: AudioFrame[];
  playing: boolean;
  lastDrainAt: number | null;
  finished: Record<Side, boolean>;
  input: AudioFrame[];
  bufferedSeconds: number;
  connecting: boolean;
  saudi?: SaudiTurn;
};
const sides: Side[] = ['a', 'b'];
const opposite = (side: Side): Side => side === 'a' ? 'b' : 'a';
const emptyCaptions = (): Record<Side, Captions> => ({a: {source:'',translation:''}, b:{source:'',translation:''}});
function languageMismatch(code: string|undefined, allowed: readonly Language[]) {
  const base=code?.toLowerCase().split('-')[0];
  return !!base&&/^[a-z]{2,3}$/.test(base)&&!['und','mul','zxx'].includes(base)&&!allowed.some(language=>language===normalizeLanguage(base));
}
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
const HOLD_ECHO_MS = 350;
const HOLD_SETUP_MS = 10000;
const HOLD_BUFFER_SECONDS = 10.5;
const HOLD_PREROLL_SECONDS = .3;
const MAX_OUTPUT_SECONDS = 90;

/** No network, storage, DOM or React dependency: deterministic turn/audio state machine. */
export class ConversationController {
  private state: ConversationState;
  private listeners = new Set<(state: ConversationState) => void>();
  private providers: Partial<Record<Side, TranslationProvider>> = {};
  private used: Record<Side, boolean> = {a:false,b:false};
  private warming: Partial<Record<Side, Promise<boolean>>> = {};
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
  private readyTimer: ReturnType<typeof setTimeout> | null = null;
  private setupTimer: ReturnType<typeof setTimeout> | null = null;
  private lastReplay: { frames: AudioFrame[]; side: Side } | null = null;
  private replaying = false;
  private saudiFailures = 0;
  private readonly now: () => number;

  private readonly tuning: NonNullable<Options['tuning']>;
  constructor(private readonly options: Options) {
    this.tuning = {...DEFAULT_TUNING, ...options.tuning};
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
  private clearTimers() {
    for (const timer of [this.timer,this.safetyTimer,this.releaseTimer,this.readyTimer,this.setupTimer]) if (timer) clearTimeout(timer);
    this.timer = this.safetyTimer = this.releaseTimer = this.readyTimer = this.setupTimer = null;
  }
  private createSession(side: Side, epoch: number) {
    const session = this.options.createProvider(side);
    this.providers[side] = session;
    this.used[side] = false;
    // Translation packets have no reliable utterance ID. Replaced connections,
    // including callbacks already queued before close, must lose ownership.
    const current = () => epoch === this.epoch && this.providers[side] === session;
    const output = () => current() && !!this.turn && (this.turn.mode === 'auto' || this.turn.side === side);
    session.onSourceText(event => { if (output()) this.sourceText(side,event); });
    session.onTranslatedText(event => { if (output()) this.translatedText(side,event); });
    session.onTranslatedAudio(frame => { if (output()) this.translatedAudio(side,frame); });
    session.onError(code => { if (current()) { if (code === 'interrupted') this.rejectAmbiguous(); else if (code === 'session_expired') this.pause(code); else this.fail(code); } });
    session.onTurnEnd(() => {
      if (!output() || !this.turn?.hasVoice) return;
      this.turn.finished[side] = true;
      if (this.turn.side === side) this.queueSaudiSpeech(this.turn);
      this.scheduleFinish();
    });
    return session;
  }
  private closeSession(side: Side) {
    const session = this.providers[side];
    delete this.providers[side];
    delete this.warming[side];
    session?.stop();
  }
  /** Retire each used Hold connection as its turn completes and open its
   * replacement now, so the next press does not wait for a mint and setup. */
  private renewUsedSessions() {
    for (const side of sides) {
      if (!this.used[side]) continue;
      this.closeSession(side);
      const owner = {} as {warming?: Promise<boolean>};
      owner.warming = this.warmSession(side, this.epoch, owner);
      this.warming[side] = owner.warming;
    }
  }
  private async warmSession(side: Side, epoch: number, owner: {warming?: Promise<boolean>}) {
    try {
      const credential = (await this.options.getCredentials(side))[side];
      if (!credential || epoch !== this.epoch || this.warming[side] !== owner.warming || this.providers[side]) return false;
      const session = this.createSession(side, epoch);
      await session.start(credential);
      return epoch === this.epoch && this.providers[side] === session;
    } catch { return false; }
    finally { if (this.warming[side] === owner.warming) delete this.warming[side]; }
  }
  private connectionFailed(error: unknown) {
    const seconds = error && typeof error === 'object' && 'retryAfterSeconds' in error ? error.retryAfterSeconds : undefined;
    const retryAt = typeof seconds === 'number' && Number.isSafeInteger(seconds) && seconds >= 0 && seconds <= 86400 ? Date.now() + seconds * 1000 : undefined;
    this.fail(error instanceof Error ? error.message : 'connection_failed', retryAt);
  }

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
      if (!credentials.a || !credentials.b) throw new Error('connection_failed');
      const aSession = this.createSession('a',epoch), bSession = this.createSession('b',epoch);
      await Promise.all([aSession.start(credentials.a),bSession.start(credentials.b)]);
      if (epoch !== this.epoch) return;
      this.update({phase:'ready'});
      this.enableIdleCapture();
    } catch (error) {
      if (epoch === this.epoch) this.connectionFailed(error);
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
    if (this.state.mode !== 'hold' || !['ready','translating','speaking'].includes(this.state.phase)) return;
    this.capture(false);
    this.options.audio.stopPlayback();
    this.replaying = false;
    const previousSide = this.turn?.side;
    const previousConnecting = this.turn?.connecting;
    if (this.turn) this.complete(this.turn.replay.length && !this.turn.playing ? 'completed' : 'cancelled',false);
    else this.clearTimers();
    if (previousSide && previousConnecting) this.closeSession(previousSide);
    // A quiet/completed turn may already be detached. Retire every used Hold
    // stream, so its delayed errors cannot cancel an untouched opposite turn.
    for (const usedSide of sides) if (this.used[usedSide]) this.closeSession(usedSide);
    this.beginTurn(side);
    this.capture(true);
  }
  tapRelease(side: Side, turnId: number) {
    const turn = this.turn;
    if (!turn || turn.id !== turnId || turn.side !== side || turn.end !== null || turn.releaseRequested) return null;
    return turn.tap?.releaseAt(this.now()) ?? null;
  }
  release(side: Side, notifyIfSilent = false) {
    if (this.state.mode !== 'hold' || this.turn?.side !== side || this.turn.end !== null || this.turn.releaseRequested) return;
    const turn = this.turn, releasedAt = this.now();
    turn.releaseRequested = true;
    const prepareRelease = async () => {
      try {
        // A short press can end before the worklet's first 100ms packet. Flush
        // that input before deciding silence; keep its capture generation alive.
        if (!turn.hasVoice && this.options.audio.flushCapture) await this.options.audio.flushCapture();
        if (this.turn !== turn || turn.end !== null) return;
        if (!turn.hasVoice && (!turn.probing || notifyIfSilent)) {
          this.capture(false); this.complete('cancelled');
          if (notifyIfSilent) this.update({error:'no_translation'});
          return;
        }
        this.releaseTimer = setTimeout(async () => {
          try {
            await this.options.audio.flushCapture?.();
            if (this.turn === turn && turn.end === null) this.endInput(turn.lastVoice);
          } catch { if (this.turn === turn) this.fail('audio_processing_failed'); }
          finally { if (this.turn === turn) this.releaseTimer = null; }
        }, Math.max(0,250-(this.now()-releasedAt)));
      } catch { if (this.turn === turn) this.fail('audio_processing_failed'); }
    };
    void prepareRelease();
  }
  private beginTurn(side: Side | null) {
    const now = this.now();
    // Only the active conversation owns this thread. Metrics never receive text.
    const previousSide=sides.find(value=>this.state.captions[value].source||this.state.captions[value].translation);
    const history=previousSide&&this.state.turnId&&!this.state.history.some(value=>value.id===this.state.turnId)
      ? [...this.state.history,{id:this.state.turnId,side:previousSide,...this.state.captions[previousSide]}]
      : this.state.history;
    this.turn = { id:++this.turnCount, mode:this.state.mode, side, start:now, wallStart:new Date().toISOString(), end:null, responseStart:null, firstSource:{a:null,b:null}, firstTranslation:{a:null,b:null}, firstReceived:{a:null,b:null}, firstAudio:null, lastEvent:now, lastVoice:now, hasVoice:false, releaseRequested:false, seconds:0, inputSecondsAtStart:{a:this.providers.a?.getInputSecondsSent?.()??null,b:this.providers.b?.getInputSecondsSent?.()??null}, outputSeconds:0, muted:this.state.muted, pending:{a:[],b:[]}, source:{a:'',b:''}, translated:{a:'',b:''}, sourceLanguage:{}, translationLanguage:{}, replay:[], playing:false, lastDrainAt:null, finished:{a:false,b:false}, input:[],bufferedSeconds:0,connecting:false };
    if (this.turn.mode === 'hold') this.turn.tap = new TapSpeech(now,{quietMs:this.tuning.tapQuietMs,unfinishedQuietMs:this.tuning.tapUnfinishedMs});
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
    const level = rms(frame.samples);
    const voiced = this.turn?.tap ? this.turn.tap.energy(level,now) : level >= 0.014;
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
    if (turn.mode === 'hold') {
      turn.input.push(frame);
      turn.bufferedSeconds += frame.samples.length / frame.sampleRate;
      // Feed perceptible input from the explicit gesture even when it matches
      // the room floor, so the provider can recognize quiet words.
      if (!turn.probing && level >= tapTiming.silentRms) {
        while (turn.input.length > 2 && turn.input[0].samples.every(sample=>sample === 0) &&
          turn.input[1].samples.every(sample=>sample === 0)) {
          const removed = turn.input.shift()!;
          turn.bufferedSeconds -= removed.samples.length / removed.sampleRate;
        }
      }
      turn.probing ||= level >= tapTiming.silentRms;
      if (!turn.hasVoice && !turn.probing) {
        while (turn.input.length > 1 && turn.bufferedSeconds - turn.input[0].samples.length / turn.input[0].sampleRate >= HOLD_PREROLL_SECONDS) {
          const removed = turn.input.shift()!;
          turn.bufferedSeconds -= removed.samples.length / removed.sampleRate;
        }
        return;
      }
      if (turn.bufferedSeconds > HOLD_BUFFER_SECONDS) { this.fail('connection_timeout'); return; }
      if ((!this.providers[turn.side!] || this.warming[turn.side!]) && !turn.connecting) void this.prepareHold(turn);
      if (!turn.connecting) this.flushInput(turn);
    } else this.sendFrame(frame);
    if (this.turn === turn && this.state.mode === 'auto' && now - turn.lastVoice >= this.tuning.autoQuietMs) this.endInput(turn.lastVoice);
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
    if (!turn) return;
    const destinations = turn.mode === 'auto' ? sides : [turn.side!];
    for (const side of destinations) {
      // A streaming generation may finish before a held utterance does. New
      // input invalidates that earlier signal; wait for this segment instead.
      turn.finished[side] = false;
      this.used[side] = true;
      this.providers[side]?.sendAudio(frame);
      if (this.turn !== turn) return; // A synchronous transport error may complete the turn.
      turn.seconds += frame.samples.length / frame.sampleRate;
    }
  }
  private flushInput(turn: Turn) {
    const input = turn.input;
    turn.input = [];
    turn.bufferedSeconds = 0;
    for (const frame of input) {
      if (this.turn !== turn) return;
      this.sendFrame(frame);
    }
  }
  private async prepareHold(turn: Turn) {
    const side = turn.side!, epoch = this.epoch;
    turn.connecting = true;
    this.setupTimer = setTimeout(() => {
      if (this.turn === turn && epoch === this.epoch) this.fail('connection_timeout');
    }, HOLD_SETUP_MS);
    try {
      // A replacement opened when the last turn completed is reused once ready.
      const warmed = this.warming[side] ? await this.warming[side] : false;
      if (this.turn !== turn || epoch !== this.epoch) return;
      let session = warmed ? this.providers[side] : undefined;
      if (!session) {
        const credentials = await this.options.getCredentials(side);
        if (this.turn !== turn || epoch !== this.epoch) return;
        const credential = credentials[side];
        if (!credential) throw new Error('connection_failed');
        session = this.createSession(side,epoch);
        await session.start(credential);
      }
      if (this.turn !== turn || epoch !== this.epoch || this.providers[side] !== session) return;
      if (this.setupTimer) clearTimeout(this.setupTimer);
      this.setupTimer = null;
      turn.connecting = false;
      turn.inputSecondsAtStart[side] = session.getInputSecondsSent?.() ?? null;
      this.flushInput(turn);
      if (this.turn === turn && turn.end !== null) {
        // Network setup time must not spend the response/quiet deadline before
        // the buffered utterance and its provider tail have reached the wire.
        turn.responseStart = this.now();
        session.endInput();
        this.scheduleFinish();
      }
    } catch (error) {
      if (this.turn === turn && epoch === this.epoch) this.connectionFailed(error);
    }
  }
  private endInput(end: number) {
    const turn = this.turn;
    if (!turn || turn.end !== null) return;
    turn.end = end;
    turn.responseStart = end;
    this.capture(false);
    if (this.safetyTimer) clearTimeout(this.safetyTimer);
    const destinations = turn.mode === 'auto' ? sides : [turn.side!];
    if (!turn.connecting) for (const side of destinations) this.providers[side]?.endInput();
    this.update({phase:'translating'});
    this.queueSaudiSpeech(turn);
    this.flushAudio();
    this.scheduleFinish();
  }
  private sourceText(side: Side, event: TextEvent) {
    const turn = this.turn;
    if (!turn || !(turn.hasVoice || turn.probing) || !event.text) return;
    if (turn.mode==='hold'&&languageMismatch(event.language,[this.options.settings.a,this.options.settings.b])) {
      this.rejectHoldLanguage();return;
    }
    if (turn.tap && /[\p{L}\p{N}]/u.test(event.text)) {
      const now = this.now();
      turn.tap.words(now, turn.source[side] + event.text);
      turn.hasVoice = true;
    }
    turn.firstSource[side] ??= this.now();
    turn.source[side] += event.text;
    turn.sourceLanguage[side] ??= normalizeLanguage(event.language);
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
    if (!turn.saudi) this.queueSaudiSpeech(turn);
    this.flushAudio();
    this.scheduleFinish();
  }
  private translatedText(side: Side, event: TextEvent) {
    const turn = this.turn;
    if (!turn?.hasVoice || !event.text) return;
    if (turn.mode==='hold'&&languageMismatch(event.language,[this.options.settings[opposite(side)]])) {
      this.rejectHoldLanguage();return;
    }
    turn.firstTranslation[side] ??= this.now();
    turn.finished[side] = false;
    turn.translated[side] = this.speechState(turn,side)
      ? updateSpeechText(turn.translated[side],event.text) : turn.translated[side]+event.text;
    turn.translationLanguage[side] ??= normalizeLanguage(event.language);
    if (turn.side !== side) return;
    turn.lastEvent = this.now();
    this.showCaptions();
    this.queueSaudiSpeech(turn);
    this.scheduleFinish();
  }

  private speechState(turn: Turn, side: Side) {
    if (turn.saudi&&turn.side===side) return turn.saudi;
    if (turn.side!==side || !this.options.speakArabic || this.saudiFailures>=2 ||
      this.options.settings.provider!=='gemini' || this.options.settings[opposite(side)]!=='ar') return;
    return turn.saudi={abort:new AbortController(),cursor:0,prefix:'',submitted:0,running:false,generated:false,
      finalized:false,mode:'saudi',liveFrames:[],liveSeconds:0};
  }

  private queueSaudiSpeech(turn: Turn, finalize = false) {
    const side = turn.side;
    if (!side || !turn.translated[side]) return;
    const speech=this.speechState(turn,side);
    if (!speech || speech.mode!=='saudi') return;
    speech.finalized ||= finalize;
    if (!speech.running) {
      const sentence=this.nextSaudiSentence(turn,side,speech);
      if (sentence) void this.playSaudiSentences(turn,side,speech,sentence);
    }
  }

  private nextSaudiSentence(turn: Turn, side: Side, speech: SaudiTurn) {
    const text=turn.translated[side];
    const complete=turn.end!==null&&(speech.finalized||turn.finished[side]);
    if(!speech.submitted&&text.length<=shortSpeechTurnLimit){
      // Short replies already complete at release use one request. Keep the
      // existing dispatch after release if completion is unknown.
      if(turn.end===null)return;
      if(complete){
        speech.cursor=text.length;
        speech.prefix=text;
        for(let cursor=0;text.slice(cursor).trim();){
          cursor+=speechSentenceLength(text.slice(cursor),true);
          speech.submitted++;
        }
        return text.trim()||undefined;
      }
    }
    if (!text.startsWith(speech.prefix)) {
      // A correction to an already requested sentence stays in the caption.
      // Skip the revised equivalents before considering a new sentence.
      let cursor=0;
      for (let index=0;index<speech.submitted;index++) {
        const length=speechSentenceLength(text.slice(cursor),complete);
        if (!length) return;
        cursor+=length;
      }
      speech.cursor=cursor;
    }
    const length=speechSentenceLength(text.slice(speech.cursor),complete);
    if (!length) return;
    const sentence=text.slice(speech.cursor,speech.cursor+length).trim();
    speech.cursor+=length;
    speech.prefix=text.slice(0,speech.cursor);
    if (sentence) speech.submitted++;
    return sentence||undefined;
  }

  private async playSaudiSentences(turn: Turn, side: Side, speech: SaudiTurn, first: string) {
    speech.running = true;
    const { signal } = speech.abort;
    try {
      let sentence:string|undefined=first;
      while (sentence && this.turn===turn && !signal.aborted) {
        if (sentence.length>speechTextLimit || !/\p{Script=Arabic}/u.test(sentence)) throw new Error('speech_unavailable');
        const retry=speech.generated;
        let started=false;
        const speak=async(text:string)=>{
          await this.options.speakArabic!(text,signal,frame=>{
            if(this.turn!==turn||signal.aborted)return;
            if(!started&&!frame.samples.some(sample=>sample!==0))return;
            if(!started){
              started=true;
              speech.generated=true;
              speech.liveFrames=[];
            }
            this.translatedAudio(side,frame,true);
          });
          if(!started)throw new Error('speech_unavailable');
        };
        try{await speak(sentence);}catch(error){
          if(!retry||started||signal.aborted||this.turn!==turn)throw error;
          await speak(sentence);
        }
        sentence=this.nextSaudiSentence(turn,side,speech);
      }
    } catch(error) {
      if (!signal.aborted && this.turn===turn) {
        this.fallbackSaudi(side,speech,error instanceof SpeechPlaybackError?error.reason:'error');
      }
    } finally {
      speech.running = false;
      if (this.turn === turn && !signal.aborted) {
        this.scheduleHoldReady(turn);
        this.scheduleFinish();
      }
    }
  }
  private fallbackSaudi(side: Side, speech: SaudiTurn, reason:SpeechFailureReason='error') {
    // The daily quota will not return in this conversation; stop trying now.
    this.saudiFailures=reason==='daily_limit'?Math.max(2,this.saudiFailures+1):this.saudiFailures+1;
    speech.failure=reason;
    // Live PCM has no sentence-to-sample map. Once Saudi has produced
    // part of a reply, playing the whole Live buffer would repeat it.
    speech.mode=speech.generated?'partial':'live';
    for(const frame of speech.liveFrames)this.translatedAudio(side,frame);
    speech.liveFrames=[];
  }
  private showCaptions() {
    const turn = this.turn;
    if (!turn?.side) return;
    const captions = emptyCaptions();
    const {side}=turn,{a,b}=this.options.settings;
    const source=turn.source[side],translation=turn.translated[side];
    const sourceLanguage=turn.sourceLanguage[side]??inferDistinctLanguage(source,a,b);
    const translationLanguage=turn.translationLanguage[side]??inferDistinctLanguage(translation,a,b);
    captions[side] = {source,translation,...(sourceLanguage?{sourceLanguage}:{}),...(translationLanguage?{translationLanguage}:{})};
    this.update({captions});
  }
  private translatedAudio(side: Side, frame: AudioFrame, synthetic = false) {
    const turn = this.turn;
    if (!turn?.hasVoice || !frame.samples.length || (turn.side && turn.side !== side)) return;
    const speech=synthetic?undefined:this.speechState(turn,side);
    if(speech&&speech.mode!=='live'){
      const nonzero=frame.samples.some(sample=>sample!==0);
      if(!speech.generated&&(nonzero||speech.liveFrames.length)){
        speech.liveSeconds+=frame.samples.length/frame.sampleRate;
        if(speech.liveSeconds>MAX_OUTPUT_SECONDS){this.fail('output_too_long');return;}
        speech.liveFrames.push(frame);
      }
      if(nonzero){turn.lastEvent=this.now();this.scheduleFinish();}
      return;
    }
    // Continuous streams can keep emitting after a prior turn. Output before
    // this speaker's first voice, including deferred leading silence, is stale.
    if (turn.firstReceived[side] === null) {
      const first = frame.samples.findIndex(sample => sample !== 0);
      if (first < 0) return;
      if (synthetic && first) frame = { ...frame, samples: frame.samples.subarray(first) };
    }
    if (!synthetic) turn.finished[side] = false;
    turn.firstReceived[side] ??= this.now();
    // Bound in-memory audio to 90 seconds per utterance; no audio goes to storage.
    turn.outputSeconds += frame.samples.length / frame.sampleRate;
    if (turn.outputSeconds > MAX_OUTPUT_SECONDS) { this.fail('output_too_long'); return; }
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
      if(!turn.replay.length)this.options.audio.beginReply?.();
      const raw = pending.shift()!;
      const frame = this.options.audio.preparePlayback?.(raw) ?? raw;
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
      if (this.readyTimer) clearTimeout(this.readyTimer);
      this.readyTimer = null;
      if (this.state.phase !== 'speaking') this.update({phase:'speaking',speakingSide:opposite(turn.side)});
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
      this.scheduleHoldReady(this.turn);
      this.scheduleFinish();
    }
  }
  private scheduleHoldReady(turn: Turn) {
    if (turn.mode !== 'hold' || !turn.replay.length || turn.playing || turn.saudi?.running ||
      (turn.saudi?.mode==='saudi'&&turn.saudi.cursor<turn.translated[turn.side!].length)) return;
    if (this.readyTimer) clearTimeout(this.readyTimer);
    this.readyTimer = setTimeout(() => {
      this.readyTimer = null;
      if (this.turn !== turn || turn.playing) return;
      this.lastReplay = {side:turn.side!,frames:turn.replay};
      // Readiness is permission to take over, not a claim that the continuous
      // provider stream has completed. Late continuation still owns this turn.
      this.update({phase:'ready',activeSide:null,speakingSide:null,canReplay:true});
    }, Math.max(0,HOLD_ECHO_MS - (this.now() - (turn.lastDrainAt ?? this.now()))));
  }
  private scheduleFinish() {
    const turn = this.turn;
    if (!turn || turn.end === null || turn.connecting) return;
    if (this.timer) clearTimeout(this.timer);
    if (turn.saudi?.running) return;
    const hasOutput = turn.replay.length > 0;
    const speechPending=turn.saudi?.mode==='saudi'&&!turn.saudi.finalized&&
      !!turn.side&&!!turn.translated[turn.side].slice(turn.saudi.cursor).trim();
    const liveOnly=turn.saudi?.mode==='saudi'&&!turn.saudi.generated&&!!turn.saudi.liveFrames.length&&!speechPending;
    const completeSignal = this.options.settings.provider === 'gemini' && turn.side && turn.finished[turn.side];
    const quiet = this.options.settings.provider === 'openai' ? OPENAI_QUIET_MS : GEMINI_FALLBACK_MS;
    // Once the provider is done and playback has drained, finishTurn gates late
    // packets immediately. Its 800 ms quarantine also covers the echo tail;
    // a separate 350 ms delay here used to charge that guard twice.
    // Without a signal, early streamed output cannot spend the quiet window
    // before the speaker's final voice and cut off the new input's response.
    const responseStart = turn.responseStart ?? turn.end;
    const wait = turn.saudi?.mode==='partial' ? 0 : completeSignal ? (turn.mode === 'hold' ? Math.max(0,HOLD_ECHO_MS - (this.now() - (turn.lastDrainAt ?? this.now()))) : 0) : hasOutput||speechPending||liveOnly ? Math.max(0, quiet - (this.now() - Math.max(turn.lastEvent, responseStart))) : Math.max(1, NO_OUTPUT_MS - (this.now() - responseStart));
    this.timer = setTimeout(() => {
      if (this.turn !== turn) return;
      if (turn.playing) return;
      if (speechPending && turn.saudi?.mode==='saudi') {
        this.queueSaudiSpeech(turn,true);
        this.scheduleFinish();
        return;
      }
      if (liveOnly && turn.side && turn.saudi) {
        this.fallbackSaudi(turn.side,turn.saudi);
        return;
      }
      if (turn.saudi?.mode==='partial') {
        this.complete(turn.replay.length?'completed':'no_output');
        this.update({error:'speech_partial'});
        return;
      }
      // Noise can produce neither a direction nor a translation. Retry only a
      // bounded number of empty Auto turns; ambiguous output still needs a user.
      if (turn.mode === 'auto' && !hasTranslatedOutput(turn)) {
        this.complete('no_output');
        return;
      }
      if (!turn.side) { this.rejectAmbiguous(); return; }
      if (!turn.replay.length) { if (turn.mode === 'auto') this.update({fallback:'no_translation'}); this.complete('no_output'); this.update({error:turn.saudi?.mode==='live'&&turn.translated[turn.side]?'speech_partial':'no_translation'}); return; }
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
  private rejectHoldLanguage() {
    this.capture(false);
    this.options.audio.stopPlayback();
    this.complete('ambiguous');
    this.update({captions:emptyCaptions(),error:'language_mismatch'});
  }
  private complete(outcome: UtteranceMetric['outcome'], allowCapture = true) {
    const turn = this.turn;
    this.clearTimers();
    if (turn?.saudi) {
      turn.saudi.abort.abort();
      if (outcome==='completed'&&turn.saudi.generated&&turn.saudi.mode==='saudi') this.saudiFailures=0;
    }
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
        playbackVoice:turn.firstAudio!==null?(turn.saudi?.generated?'saudi':'live'):undefined,
        speechFailure:turn.side&&this.options.settings[opposite(turn.side)]==='ar'
          ?turn.saudi?.failure??(this.options.speakArabic&&!turn.saudi&&this.saudiFailures>=2?'conversation_live':undefined)
          :undefined,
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
    if (turn?.mode === 'hold' && allowCapture && outcome !== 'cancelled' && outcome !== 'error') this.renewUsedSessions();
    if (turn?.mode === 'auto' && allowCapture && outcome !== 'cancelled' && outcome !== 'error') {
      this.emptyAutoTurns = hasTranslatedOutput(turn) ? 0 : this.emptyAutoTurns + 1;
      if (this.emptyAutoTurns >= MAX_EMPTY_AUTO_TURNS) {
        this.pause('idle');
        return;
      }
    }
    const ready = () => { this.update({phase:'ready',activeSide:null,speakingSide:null,canReplay:!!this.lastReplay}); if (allowCapture) this.enableIdleCapture(); };
    if (outcome === 'completed' && allowCapture && turn?.mode === 'auto') {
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
    this.providers = {}; this.warming = {};
    this.options.audio.releaseMicrophone?.();
    this.update({phase:'paused',micLive:false,error:reason,fallback:reason === 'idle' || this.state.fallback === 'paused' ? null : this.state.fallback});
  }
  async resume() { if (this.state.phase === 'paused') await this.connect(); }
  replay() {
    if (!this.lastReplay || this.state.phase !== 'ready') return;
    if (this.turn) {
      if (this.turn.mode !== 'hold' || this.turn.playing) return;
      const side = this.turn.side!;
      this.complete('completed',false);
      this.closeSession(side);
    }
    if (this.state.mode === 'hold') for (const side of sides) if (this.used[side]) this.closeSession(side);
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
    this.providers = {}; this.warming = {};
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
    this.providers = {}; this.warming = {};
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
