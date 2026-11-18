import type { AudioFrame } from '../providers/types';
import type { ConversationAudio } from '../core/conversation';
import { PcmPlaybackResampler } from '../providers/pcm';
import { ReplyLevel, limitPlayback } from './playback-level';

type AudioSession = { type: string };
type QueuedPlayback = {frame:AudioFrame; onStart?:()=>void};
const minimumLead = .18, maximumLead = .6, rebuildStep = .12, cleanStep = .03;
const cleanWindow = 8, schedulingLead = .015, freshStartGap = 1.5;

/** Browser-only media boundary. Construct and unlock directly in the Start gesture. */
export class BrowserAudio implements ConversationAudio {
  readonly context: AudioContext;
  private stream?: MediaStream;
  private pendingStream?: MediaStream;
  private microphoneEpoch = 0;
  private workletModule?: Promise<void>;
  private source?: MediaStreamAudioSourceNode;
  private captureNode?: AudioWorkletNode;
  private microphoneMeter?: AnalyserNode;
  private readonly output: GainNode;
  private readonly playbackMeter: AnalyserNode;
  private readonly resampler: PcmPlaybackResampler;
  private readonly replyLevel = new ReplyLevel();
  private readonly microphoneSamples = new Float32Array(256);
  private readonly playbackSamples = new Float32Array(256);
  private readonly levels = { microphone: 0, playback: 0 };
  private capture = false;
  private generation = 0;
  private closed = false;
  private nextPlayTime = 0;
  private playbackLead = minimumLead;
  private cleanSeconds = 0;
  private rebuffer?: {packets:QueuedPlayback[];seconds:number;timer:ReturnType<typeof setTimeout>};
  private playbackGeneration = 0;
  private nodes = new Map<AudioBufferSourceNode, { start: number; end: number }>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private frameHandler: (frame: AudioFrame) => void = () => {};
  private drainHandler: () => void = () => {};
  private errorHandler: (code: string) => void = () => {};
  private interruptionHandler: (code: string) => void = () => {};
  private pendingFlush?: { resolve: () => void; reject: () => void; timer: ReturnType<typeof setTimeout> };
  private audioSession?: { session: AudioSession; original: string; selected: string };
  private audioSessionUnavailable = false;

  /** `level: false` plays replies as received: no leveller and no soft clipper. */
  constructor(private readonly options: { level?: boolean } = {}) {
    const Context = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) throw new Error('audio_unsupported');
    this.context = new Context({ latencyHint: 'interactive' });
    this.resampler = new PcmPlaybackResampler(this.context.sampleRate);
    this.output = this.context.createGain();
    this.playbackMeter = this.context.createAnalyser();
    this.playbackMeter.fftSize = 256;
    this.output.connect(this.playbackMeter);
    this.playbackMeter.connect(this.context.destination);
    this.context.onstatechange = () => {
      if (!this.closed && this.stream && this.context.state !== 'running') this.interruptionHandler('audio_interrupted');
    };
  }

  async unlock() {
    if (this.closed) throw new Error('audio_closed');
    // Both resume and the silent source start execute before the first await.
    const resumed = this.context.resume();
    const silent = this.context.createBufferSource();
    silent.buffer = this.context.createBuffer(1, 1, this.context.sampleRate);
    silent.connect(this.output);
    silent.start();
    silent.onended = () => silent.disconnect();
    await resumed;
  }

  async initialize(input: 'pcm' | 'direct' = 'pcm') {
    if (this.closed) throw new Error('audio_closed');
    if (this.stream) return;
    if (!navigator.mediaDevices?.getUserMedia || !this.context.audioWorklet) throw new Error('audio_unsupported');
    this.selectAudioSession('play-and-record');
    const epoch = ++this.microphoneEpoch;
    try {
      // Start permission acquisition before yielding so Resume retains its user
      // gesture. Load the worklet in parallel, once for this AudioContext.
      const permission = navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false })
        .then(stream => {
          if (this.closed || epoch !== this.microphoneEpoch) stream.getTracks().forEach(track => track.stop());
          else {
            this.pendingStream = stream;
            stream.getAudioTracks().forEach(track => { track.enabled = false; });
          }
          return stream;
        }, error => {
          throw new Error(error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError') ? 'mic_denied' : 'mic_unavailable');
        });
      if (input === 'pcm') {
        this.workletModule ??= this.context.audioWorklet.addModule('/capture-worklet.js').catch(error => {
          this.workletModule = undefined;
          throw error;
        });
      }
      const [stream] = await Promise.all([permission, input === 'pcm' ? this.workletModule : undefined]);
      if (this.closed || epoch !== this.microphoneEpoch) return;
      this.stream = stream;
      this.pendingStream = undefined;
      for (const track of stream.getAudioTracks()) {
        track.enabled = false;
        track.onended = () => { if (!this.closed && this.stream === stream && epoch === this.microphoneEpoch) this.errorHandler('mic_unavailable'); };
        track.onmute = () => { if (!this.closed && this.stream === stream && epoch === this.microphoneEpoch) this.interruptionHandler('mic_unavailable'); };
      }
      this.source = this.context.createMediaStreamSource(stream);
      this.microphoneMeter = this.context.createAnalyser();
      this.microphoneMeter.fftSize = 256;
      // AnalyserNode works with an unconnected output: never route the mic to speakers.
      this.source.connect(this.microphoneMeter);
      if (input === 'direct') return; // WebRTC sends the track itself.
      const node = new AudioWorkletNode(this.context, 'alo-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
      this.captureNode = node;
      node.onprocessorerror = () => {
        if (this.captureNode === node) this.errorHandler('audio_processing_failed');
      };
      node.port.onmessage = event => {
        if (this.closed || epoch !== this.microphoneEpoch || this.captureNode !== node) return;
        if (event.data.flushed && event.data.generation === this.generation) {
          if (this.pendingFlush) { clearTimeout(this.pendingFlush.timer); this.pendingFlush.resolve(); this.pendingFlush = undefined; }
          return;
        }
        if (this.capture && event.data.generation === this.generation) this.frameHandler({samples: event.data.samples, sampleRate: event.data.sampleRate});
      };
      this.source.connect(node);
      node.connect(this.context.destination);
    } catch (error) {
      // A worklet failure can precede a permission grant. Invalidate the request
      // so its later stream is stopped rather than keeping the microphone open.
      if (epoch === this.microphoneEpoch) this.releaseMicrophone();
      throw error;
    }
  }

  releaseMicrophone() {
    this.microphoneEpoch++;
    this.setCapture(false);
    if (this.pendingFlush) { clearTimeout(this.pendingFlush.timer); this.pendingFlush.resolve(); this.pendingFlush = undefined; }
    const streams = [this.stream, this.pendingStream];
    this.stream = undefined;
    this.pendingStream = undefined;
    if (this.captureNode) {
      this.captureNode.onprocessorerror = null;
      this.captureNode.port.onmessage = null;
      this.captureNode.port.close();
      this.captureNode.disconnect();
      this.captureNode = undefined;
    }
    this.source?.disconnect();
    this.source = undefined;
    this.microphoneMeter?.disconnect();
    this.microphoneMeter = undefined;
    this.microphoneSamples.fill(0);
    for (const track of streams.flatMap(stream => stream?.getTracks() ?? [])) {
      track.onended = null;
      track.onmute = null;
      track.stop();
    }
    const route = this.audioSession;
    this.audioSession = undefined;
    try {
      if (route && route.session.type === route.selected) route.session.type = route.original;
    } catch { /* The browser owns the default route. */ }
  }

  onFrame(callback: (frame: AudioFrame) => void) { this.frameHandler = callback; }
  onDrain(callback: () => void) { this.drainHandler = callback; }
  onError(callback: (code: string) => void) { this.errorHandler = callback; }
  onInterruption(callback: (code: string) => void) { this.interruptionHandler = callback; }

  setCapture(enabled: boolean) {
    enabled = enabled && !this.closed;
    if (enabled === this.capture) return;
    this.capture = enabled;
    if (enabled) {
      if(!this.nodes.size&&!this.rebuffer)this.nextPlayTime=0;
      this.selectAudioSession('play-and-record');
    }
    if (!this.capture) this.levels.microphone = 0;
    this.generation++;
    for (const track of this.stream?.getAudioTracks() ?? []) track.enabled = this.capture;
    this.captureNode?.port.postMessage({ enabled: this.capture, generation: this.generation });
  }

  private selectAudioSession(type: 'playback' | 'play-and-record') {
    if (this.audioSessionUnavailable || typeof navigator === 'undefined') return;
    try {
      const session = (navigator as Navigator & { audioSession?: AudioSession }).audioSession;
      if (!session || session.type === type) return;
      const original = this.audioSession?.original ?? session.type;
      session.type = type;
      if (session.type === type) this.audioSession = { session, original, selected: type };
      else this.audioSessionUnavailable = true;
    } catch { this.audioSessionUnavailable = true; }
  }

  /** Current raw RMS (0..1). The result and sample buffers are reused; consume immediately. */
  private externalPlayback = false;

  /** The live microphone track, for transports that send it to the provider directly. */
  microphoneTrack(): MediaStreamTrack | undefined { return this.stream?.getAudioTracks()[0]; }

  /** Play a provider's media stream through the shared output, off the main thread. */
  externalOutput(): AudioNode { return this.output; }

  setExternalPlayback(active: boolean) { this.externalPlayback = active && !this.closed; if (!active) this.levels.playback = 0; }

  readLevels(): Readonly<{ microphone: number; playback: number }> {
    this.levels.microphone = 0;
    this.levels.playback = 0;
    if (this.closed || this.context.state !== 'running') return this.levels;
    if (this.capture && this.stream && this.microphoneMeter) {
      this.levels.microphone = this.readRms(this.microphoneMeter, this.microphoneSamples);
    }
    if (this.output.gain.value !== 0 && this.externalPlayback) this.levels.playback = this.readRms(this.playbackMeter, this.playbackSamples);
    else if (this.output.gain.value !== 0) {
      const now = this.context.currentTime;
      for (const timing of this.nodes.values()) {
        // A provider packet may be queued before its scheduled start, or its
        // ended callback may be delayed. Neither is currently audible output.
        if (now >= timing.start && now < timing.end) {
          this.levels.playback = this.readRms(this.playbackMeter, this.playbackSamples);
          break;
        }
      }
    }
    return this.levels;
  }

  private readRms(meter: AnalyserNode, samples: Float32Array<ArrayBuffer>) {
    meter.getFloatTimeDomainData(samples);
    let squares = 0;
    for (let index = 0; index < samples.length; index++) squares += samples[index] * samples[index];
    return Number.isFinite(squares) ? Math.min(1, Math.sqrt(squares / samples.length)) : 0;
  }

  flushCapture(): Promise<void> {
    if (!this.captureNode || !this.capture || this.closed) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.pendingFlush = { resolve, reject: () => reject(new Error('audio_processing_failed')), timer: setTimeout(() => { this.pendingFlush?.reject(); this.pendingFlush = undefined; }, 1000) };
      this.captureNode!.port.postMessage({ flush: true, generation: this.generation });
    });
  }

  /** Each reply starts at the minimum lead; one jittery reply must not delay the rest. */
  beginReply() { this.replyLevel.reset(); this.playbackLead = minimumLead; this.cleanSeconds = 0; }

  preparePlayback(frame:AudioFrame) { return this.options.level === false ? frame : this.replyLevel.prepare(frame); }

  play(frame: AudioFrame, onStart?: () => void) {
    if (this.closed || !frame.samples.length) return;
    // Enforce half duplex even if a caller forgets its own gate.
    this.setCapture(false);
    this.selectAudioSession('playback');
    const now=this.context.currentTime;
    // Audio after a long pause (the next sentence, a replay, a late
    // continuation) is a fresh start, not network jitter. Do not grow the lead.
    if (!this.rebuffer && this.nextPlayTime>0 && now-this.nextPlayTime>freshStartGap && !this.nodes.size) this.nextPlayTime=0;
    if (this.rebuffer || (this.nextPlayTime>0 && now>this.nextPlayTime)) {
      if (!this.rebuffer) {
        this.playbackLead=Math.min(maximumLead,this.playbackLead+rebuildStep);
        this.cleanSeconds=0;
        // A final packet may be shorter than the target. Bound the wait so
        // that the final chunk still plays without a provider completion flag.
        this.rebuffer={packets:[],seconds:0,timer:setTimeout(()=>this.resumePlayback(),this.playbackLead*1000)};
      }
      this.rebuffer.packets.push({frame,onStart});
      this.rebuffer.seconds+=frame.samples.length/frame.sampleRate;
      if(this.rebuffer.seconds+.0001>=this.playbackLead)this.resumePlayback();
      return;
    }
    if (!this.nextPlayTime) this.resampler.reset();
    this.schedulePlayback(frame,onStart,this.nextPlayTime||now+this.playbackLead);
  }

  private resumePlayback() {
    const queued=this.rebuffer;
    if(!queued||this.closed)return;
    clearTimeout(queued.timer);
    this.rebuffer=undefined;
    this.resampler.reset();
    let start=this.context.currentTime+schedulingLead;
    for (const {frame,onStart} of queued.packets) {
      this.schedulePlayback(frame,onStart,start);
      start=this.nextPlayTime;
    }
  }

  private schedulePlayback(frame:AudioFrame,onStart:(()=>void)|undefined,startAt:number) {
    this.scheduleSamples(this.resampler.process(frame),onStart,startAt);
  }

  private scheduleSamples(samples:Float32Array,onStart:(()=>void)|undefined,startAt:number) {
    if (!samples.length) return;
    const rate=this.context.sampleRate;
    startAt = Math.ceil(startAt * rate - 1e-6) / rate;
    const buffer = this.context.createBuffer(1, samples.length, rate);
    if (this.options.level === false) buffer.getChannelData(0).set(samples);
    else limitPlayback(samples,buffer.getChannelData(0));
    const node = this.context.createBufferSource();
    node.buffer = buffer;
    node.connect(this.output);
    const first = this.nodes.size === 0;
    node.start(startAt);
    const duration = samples.length / rate;
    this.nextPlayTime = startAt + duration;
    this.cleanSeconds+=duration;
    if(this.cleanSeconds>=cleanWindow){
      this.playbackLead=Math.max(minimumLead,this.playbackLead-cleanStep);
      this.cleanSeconds=0;
    }
    const generation = this.playbackGeneration;
    this.nodes.set(node, { start: startAt, end: this.nextPlayTime });
    node.onended = () => {
      node.disconnect();
      this.nodes.delete(node);
      if (this.closed || generation !== this.playbackGeneration || this.nodes.size || this.rebuffer) return;
      const tail=this.resampler.finish();
      if(tail?.length)this.scheduleSamples(tail,undefined,Math.max(this.nextPlayTime,this.context.currentTime));
      else this.drainHandler();
    };
    if (onStart && first) {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        if (!this.closed && generation === this.playbackGeneration) onStart();
      }, Math.max(0, (startAt - this.context.currentTime) * 1000));
      this.timers.add(timer);
    }
  }

  stopPlayback() {
    this.playbackGeneration++;
    if(this.rebuffer){clearTimeout(this.rebuffer.timer);this.rebuffer=undefined;}
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    for (const node of this.nodes.keys()) {
      node.onended = null;
      try { node.stop(); } catch { /* Already ended. */ }
      node.disconnect();
    }
    this.nodes.clear();
    this.nextPlayTime = 0;
    this.resampler.reset();
    this.replyLevel.reset();
    this.playbackSamples.fill(0);
    this.levels.playback = 0;
  }

  setMuted(muted: boolean) {
    this.output.gain.value = muted ? 0 : 1;
    if (muted) this.levels.playback = 0;
  }

  close() {
    if (this.closed) return;
    this.releaseMicrophone();
    this.closed = true;
    this.stopPlayback();
    this.frameHandler = () => {};
    this.drainHandler = () => {};
    this.errorHandler = () => {};
    this.interruptionHandler = () => {};
    this.context.onstatechange = null;
    this.output.disconnect();
    this.playbackMeter.disconnect();
    void this.context.close().catch(() => {});
  }
}
