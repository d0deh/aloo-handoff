import type { AudioFrame } from '../providers/types';
import type { ConversationAudio } from '../core/conversation';

/** Browser-only media boundary. Construct and unlock directly in the Start gesture. */
export class BrowserAudio implements ConversationAudio {
  readonly context: AudioContext;
  private stream?: MediaStream;
  private source?: MediaStreamAudioSourceNode;
  private captureNode?: AudioWorkletNode;
  private readonly output: GainNode;
  private capture = false;
  private generation = 0;
  private closed = false;
  private nextPlayTime = 0;
  private playbackGeneration = 0;
  private nodes = new Set<AudioBufferSourceNode>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private frameHandler: (frame: AudioFrame) => void = () => {};
  private drainHandler: () => void = () => {};
  private errorHandler: (code: string) => void = () => {};
  private interruptionHandler: (code: string) => void = () => {};
  private pendingFlush?: { resolve: () => void; reject: () => void; timer: ReturnType<typeof setTimeout> };

  constructor() {
    const Context = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) throw new Error('audio_unsupported');
    this.context = new Context({ latencyHint: 'interactive' });
    this.output = this.context.createGain();
    this.output.connect(this.context.destination);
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

  async initialize() {
    if (this.closed) throw new Error('audio_closed');
    if (!navigator.mediaDevices?.getUserMedia || !this.context.audioWorklet) throw new Error('audio_unsupported');
    await this.context.audioWorklet.addModule('/capture-worklet.js');
    if (this.closed) return;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    } catch (error) {
      throw new Error(error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'SecurityError') ? 'mic_denied' : 'mic_unavailable');
    }
    // A permission prompt can resolve after End or a failed connection.
    if (this.closed) { stream.getTracks().forEach(track => track.stop()); return; }
    this.stream = stream;
    for (const track of stream.getAudioTracks()) {
      track.enabled = false;
      track.onended = () => { if (!this.closed) this.errorHandler('mic_unavailable'); };
      track.onmute = () => { if (!this.closed) this.interruptionHandler('mic_unavailable'); };
    }
    this.source = this.context.createMediaStreamSource(stream);
    this.captureNode = new AudioWorkletNode(this.context, 'tarjimak-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });
    this.captureNode.port.onmessage = event => {
      if (event.data.flushed && event.data.generation === this.generation) {
        if (this.pendingFlush) { clearTimeout(this.pendingFlush.timer); this.pendingFlush.resolve(); this.pendingFlush = undefined; }
        return;
      }
      if (!this.closed && this.capture && event.data.generation === this.generation) this.frameHandler({samples: event.data.samples, sampleRate: event.data.sampleRate});
    };
    this.source.connect(this.captureNode);
    this.captureNode.connect(this.context.destination);
  }

  onFrame(callback: (frame: AudioFrame) => void) { this.frameHandler = callback; }
  onDrain(callback: () => void) { this.drainHandler = callback; }
  onError(callback: (code: string) => void) { this.errorHandler = callback; }
  onInterruption(callback: (code: string) => void) { this.interruptionHandler = callback; }

  setCapture(enabled: boolean) {
    this.capture = enabled && !this.closed;
    this.generation++;
    for (const track of this.stream?.getAudioTracks() ?? []) track.enabled = this.capture;
    this.captureNode?.port.postMessage({ enabled: this.capture, generation: this.generation });
  }

  flushCapture(): Promise<void> {
    if (!this.captureNode || !this.capture || this.closed) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.pendingFlush = { resolve, reject: () => reject(new Error('audio_processing_failed')), timer: setTimeout(() => { this.pendingFlush?.reject(); this.pendingFlush = undefined; }, 1000) };
      this.captureNode!.port.postMessage({ flush: true, generation: this.generation });
    });
  }

  play(frame: AudioFrame, onStart?: () => void) {
    if (this.closed || !frame.samples.length) return;
    // Enforce half duplex even if a caller forgets its own gate.
    this.setCapture(false);
    const buffer = this.context.createBuffer(1, frame.samples.length, frame.sampleRate);
    buffer.copyToChannel(new Float32Array(frame.samples), 0);
    const node = this.context.createBufferSource();
    node.buffer = buffer;
    node.connect(this.output);
    // Prime each output stream with 180 ms of scheduling headroom. Incoming
    // 20 ms chunks can arrive late without leaving gaps in the audio clock.
    const first = this.nodes.size === 0;
    const startAt = Math.max(this.context.currentTime + (first ? 0.18 : 0.015), this.nextPlayTime);
    this.nextPlayTime = startAt + buffer.duration;
    const generation = this.playbackGeneration;
    this.nodes.add(node);
    node.onended = () => {
      node.disconnect();
      this.nodes.delete(node);
      if (!this.closed && generation === this.playbackGeneration && !this.nodes.size) this.drainHandler();
    };
    if (onStart && first) {
      const timer = setTimeout(() => {
        this.timers.delete(timer);
        if (!this.closed && generation === this.playbackGeneration) onStart();
      }, Math.max(0, (startAt - this.context.currentTime) * 1000));
      this.timers.add(timer);
    }
    node.start(startAt);
  }

  stopPlayback() {
    this.playbackGeneration++;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    for (const node of this.nodes) {
      node.onended = null;
      try { node.stop(); } catch { /* Already ended. */ }
      node.disconnect();
    }
    this.nodes.clear();
    this.nextPlayTime = this.context.currentTime;
  }

  setMuted(muted: boolean) { this.output.gain.value = muted ? 0 : 1; }

  close() {
    if (this.closed) return;
    if (this.pendingFlush) { clearTimeout(this.pendingFlush.timer); this.pendingFlush.resolve(); this.pendingFlush = undefined; }
    this.setCapture(false);
    this.closed = true;
    this.stopPlayback();
    this.frameHandler = () => {};
    this.drainHandler = () => {};
    this.errorHandler = () => {};
    this.interruptionHandler = () => {};
    this.context.onstatechange = null;
    this.captureNode?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach(track => track.stop());
    this.output.disconnect();
    void this.context.close().catch(() => {});
  }
}
