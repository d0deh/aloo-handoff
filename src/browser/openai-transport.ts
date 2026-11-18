import type { AudioFrame, Language, RealtimeTransport } from '../providers/types';

const workletLoads = new WeakMap<AudioContext, Promise<void>>();
const CALLS_ENDPOINT = 'https://api.openai.com/v1/realtime/translations/calls';

function loadWorklets(context: AudioContext): Promise<void> {
  let loaded = workletLoads.get(context);
  if (!loaded) {
    loaded = context.audioWorklet.addModule('/openai-audio-worklet.js').catch((error: unknown) => {
      workletLoads.delete(context);
      throw error;
    });
    workletLoads.set(context, loaded);
  }
  return loaded;
}

/** Never connects the microphone or remote translated track to the speakers. */
export class OpenAIWebRTCTransport implements RealtimeTransport {
  private generation = 0;
  private peer?: RTCPeerConnection;
  private channel?: RTCDataChannel;
  private source?: AudioWorkletNode;
  private destination?: MediaStreamAudioDestinationNode;
  private remoteNodes: AudioNode[] = [];
  private remoteStreams: MediaStream[] = [];
  private remotePlayers: HTMLAudioElement[] = [];
  private abort?: AbortController;
  private cancelConnect?: () => void;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private connected = false;

  /**
   * GPT-Live passes the microphone track and an output node so that audio
   * never crosses the main thread: WebRTC sends the track and its own jitter
   * buffer feeds the speakers. Remote frames still reach `handlers.audio`, for
   * level detection only.
   */
  constructor(private readonly context: AudioContext, private readonly livePair?: {a: Language; b: Language; voice?: 'gleam' | 'marin'}, private readonly direct?: {microphone: MediaStreamTrack; output: AudioNode}) {}

  async connect(token: string, handlers: Parameters<RealtimeTransport['connect']>[1]): Promise<void> {
    this.close();
    const generation = this.generation;
    const current = () => generation === this.generation;
    const abort = new AbortController();
    this.abort = abort;
    let resolveReady!: () => void;
    let rejectReady!: (error: Error) => void;
    const ready = new Promise<void>((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
    // Cancellation can occur during addModule or SDP fetch, before we await ready.
    void ready.catch(() => {});
    this.cancelConnect = () => rejectReady(new Error('session_cancelled'));
    const fail = (code: string) => {
      if (!current()) return;
      const wasConnected = this.connected;
      rejectReady(new Error(code));
      this.close();
      if (wasConnected) handlers.error(code);
    };
    const timeout = setTimeout(() => fail('connection_timeout'), 20_000);
    this.timers.add(timeout);
    const assertCurrent = () => {
      if (!current()) throw new Error('session_cancelled');
    };

    try {
      await loadWorklets(this.context);
      assertCurrent();
      const peer = new RTCPeerConnection();
      this.peer = peer;
      if (this.direct) peer.addTrack(this.direct.microphone, new MediaStream([this.direct.microphone]));
      else {
        const source = new AudioWorkletNode(this.context, 'alo-openai-source', {
          numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1],
        });
        this.source = source;
        const destination = this.context.createMediaStreamDestination();
        this.destination = destination;
        source.connect(destination);
        peer.addTrack(destination.stream.getAudioTracks()[0], destination.stream);
        source.port.onmessage = (event: MessageEvent<{ error?: string }>) => {
          if (event.data.error) fail('audio_queue_overflow');
        };
        source.onprocessorerror = () => fail('audio_processing_failed');
      }

      peer.ontrack = ({ track, streams }) => {
        if (!current()) { track.stop(); return; }
        const stream = streams[0] ?? new MediaStream([track]);
        this.remoteStreams.push(stream);
        // Chromium activates remote WebRTC audio for Web Audio only when a
        // media element consumes the stream. Never play this element audibly.
        const player = new Audio();
        player.muted = true;
        player.srcObject = stream;
        this.remotePlayers.push(player);
        void player.play().catch(() => fail('audio_playback_blocked'));
        const remote = this.context.createMediaStreamSource(stream);
        const capture = new AudioWorkletNode(this.context, 'alo-openai-capture', {
          numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1,
        });
        // A silent output connection keeps AudioWorklet processing on Safari.
        // The worklet itself writes zeros and this gain is a second mute layer.
        const silent = this.context.createGain();
        silent.gain.value = 0;
        remote.connect(capture).connect(silent).connect(this.context.destination);
        this.remoteNodes.push(remote, capture, silent);
        if (this.direct) remote.connect(this.direct.output);
        let trailingSilenceMs = Number.POSITIVE_INFINITY;
        let lead: AudioFrame[] = [];
        capture.port.onmessage = (event: MessageEvent<Float32Array>) => {
          if (!current()) return;
          const samples = event.data;
          const frame: AudioFrame = { samples, sampleRate: this.context.sampleRate };
          if (this.direct) { handlers.audio(frame); return; }
          const durationMs = samples.length / frame.sampleRate * 1000;
          const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
          if (rms > 0.0005) {
            for (const prefix of lead) handlers.audio(prefix);
            lead = [];
            trailingSilenceMs = 0;
            handlers.audio(frame);
          } else if (trailingSilenceMs < 240) {
            trailingSilenceMs += durationMs;
            handlers.audio(frame);
          } else {
            // Preserve a short prefix while dropping unbounded idle remote silence.
            lead.push(frame);
            while (lead.length > 2) lead.shift();
          }
        };
        capture.onprocessorerror = () => fail('audio_processing_failed');
      };

      const channel = peer.createDataChannel('oai-events');
      this.channel = channel;
      channel.onopen = () => { if (current() && !this.livePair) resolveReady(); };
      channel.onmessage = ({ data }) => {
        if (!current() || typeof data !== 'string') return;
        try {
          const event: unknown = JSON.parse(data);
          if (this.livePair && event && typeof event === 'object' && 'type' in event) {
            if (event.type === 'session.started') resolveReady();
            // A provider-initiated close is already confirmed. Close the data
            // channel before notifying the controller so cleanup won't send a
            // second close request and wait for another acknowledgement.
            if (event.type === 'session.closed') channel.close();
          }
          handlers.message(event);
        } catch { fail('invalid_provider_event'); }
      };
      channel.onerror = () => fail('connection_lost');
      channel.onclose = () => fail('connection_lost');
      let disconnectTimer: ReturnType<typeof setTimeout> | undefined;
      peer.onconnectionstatechange = () => {
        if (!current()) return;
        if (peer.connectionState === 'failed' || peer.connectionState === 'closed') fail('connection_lost');
        else if (peer.connectionState === 'disconnected' && !disconnectTimer) {
          disconnectTimer = setTimeout(() => {
            if (peer.connectionState === 'disconnected') fail('connection_lost');
          }, 4_000);
          this.timers.add(disconnectTimer);
        } else if (peer.connectionState === 'connected' && disconnectTimer) {
          clearTimeout(disconnectTimer);
          this.timers.delete(disconnectTimer);
          disconnectTimer = undefined;
        }
      };

      const offer = await peer.createOffer();
      assertCurrent();
      await peer.setLocalDescription(offer);
      assertCurrent();
      if (this.livePair && peer.iceGatheringState !== 'complete') await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => { peer.removeEventListener('icegatheringstatechange', changed); reject(new Error('connection_timeout')); }, 8000);
        const changed = () => { if (peer.iceGatheringState === 'complete') { clearTimeout(timeout); peer.removeEventListener('icegatheringstatechange', changed); resolve(); } };
        peer.addEventListener('icegatheringstatechange', changed); changed();
      });
      assertCurrent();
      const response = await fetch(this.livePair ? '/api/gpt-live' : CALLS_ENDPOINT, {
        method: 'POST',
        headers: this.livePair ? { 'Content-Type': 'application/json' } : { Authorization: `Bearer ${token}`, 'Content-Type': 'application/sdp' },
        body: this.livePair ? JSON.stringify({...this.livePair, sdp: peer.localDescription?.sdp}) : offer.sdp,
        signal: abort.signal,
      });
      assertCurrent();
      // Do not put upstream response bodies or credentials into error messages.
      if (!response.ok) {
        if (this.livePair) {
          const body: unknown = await response.json().catch(() => null);
          const code = body && typeof body === 'object' ? (body as {error?: unknown}).error : null;
          if (typeof code === 'string' && ['daily_budget_exhausted','rate_limited','tester_access_required','tester_not_configured','provider_not_configured','provider_access_denied'].includes(code)) throw new Error(code);
        }
        throw new Error(response.status === 401 ? 'session_expired' : 'provider_unavailable');
      }
      const answer = this.livePair ? (await response.json() as {sdp:string}).sdp : await response.text();
      assertCurrent();
      await peer.setRemoteDescription({ type: 'answer', sdp: answer });
      await ready;
      assertCurrent();
      clearTimeout(timeout);
      this.timers.delete(timeout);
      this.cancelConnect = undefined;
      this.connected = true;
    } catch (error) {
      if (current()) this.close();
      throw error;
    }
  }

  sendAudio(frame: AudioFrame): void {
    if (!this.connected || this.direct || !this.source || frame.samples.length === 0) return;
    if (!Number.isFinite(frame.sampleRate) || frame.sampleRate <= 0) return;
    // Copy before transfer: callers can send the same frame to both directions.
    const samples = frame.samples.slice();
    this.source.port.postMessage({ samples, sampleRate: frame.sampleRate }, [samples.buffer]);
  }

  sendEvent(event: unknown): void {
    if (this.channel?.readyState === 'open') this.channel.send(JSON.stringify(event));
  }

  setInputMuted(muted: boolean) {
    if (this.direct) this.direct.microphone.enabled = !muted;
    for (const track of this.destination?.stream.getAudioTracks() ?? []) track.enabled = !muted;
  }

  close(): void {
    this.generation += 1;
    this.connected = false;
    this.cancelConnect?.();
    this.cancelConnect = undefined;
    this.abort?.abort();
    this.abort = undefined;
    for (const timer of this.timers) clearTimeout(timer);
    this.timers.clear();
    const channel = this.channel, peer = this.peer;
    this.channel = undefined; this.peer = undefined;
    if (peer) { peer.ontrack = null; peer.onconnectionstatechange = null; }
    if (channel) {
      channel.onopen = null; channel.onmessage = null; channel.onerror = null; channel.onclose = null;
      if (this.livePair && channel.readyState === 'open' && peer) {
        // Keep the control connection alive briefly so OpenAI can confirm the
        // close; microphone, playback, and the active transport are released below.
        let finished = false;
        const timeout = setTimeout(() => finish(), 15000);
        const finish = () => { if (finished) return; finished = true; clearTimeout(timeout); channel.close(); peer.close(); };
        channel.onmessage = event => { try { if (JSON.parse(String(event.data)).type === 'session.closed') finish(); } catch { /* Ignore unrelated invalid events. */ } };
        channel.onclose = finish; channel.onerror = finish;
        try { channel.send(JSON.stringify({type:'session.close'})); } catch { finish(); }
      } else { channel.close(); peer?.close(); }
    } else peer?.close();
    if (this.source) {
      this.source.port.onmessage = null;
      this.source.port.close();
      this.source.disconnect();
      this.source = undefined;
    }
    for (const node of this.remoteNodes) {
      if (node instanceof AudioWorkletNode) {
        node.port.onmessage = null;
        node.port.close();
      }
      node.disconnect();
    }
    this.remoteNodes = [];
    for (const player of this.remotePlayers) {
      player.pause();
      player.srcObject = null;
    }
    this.remotePlayers = [];
    for (const stream of this.remoteStreams) for (const track of stream.getTracks()) track.stop();
    this.remoteStreams = [];
    if (this.destination) {
      for (const track of this.destination.stream.getTracks()) track.stop();
      this.destination.disconnect();
      this.destination = undefined;
    }
    // The shared AudioContext belongs to the conversation audio engine.
  }
}
