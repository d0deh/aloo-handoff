import { afterEach, expect, it, vi } from 'vitest';
import { BrowserAudio } from '../src/browser/audio';
class Context {
  currentTime = 0;
  sampleRate = 24000;
  destination = {};
  state = 'running';
  onstatechange: (()=>void)|null = null;
  audioWorklet = { addModule: async()=>{} };
  starts: number[] = [];
  createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
  createMediaStreamSource() { return { connect(){},disconnect(){} }; }
  createBuffer(_channels: number, length: number, rate: number) { return { duration: length / rate, copyToChannel() {} }; }
  createBufferSource() { return { buffer: null, connect() {}, disconnect() {}, stop() {}, start: (when: number) => this.starts.push(when) }; }
  close() { return Promise.resolve(); }
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
it('buffers playback for 180 ms and schedules jittered packets contiguously with one onset timer', () => {
  vi.useFakeTimers(); vi.stubGlobal('window', { AudioContext: Context });
  const audio = new BrowserAudio(); const context = audio.context as unknown as Context;
  const onStart = vi.fn(); const frame = { samples: new Float32Array(2400), sampleRate: 24000 };
  audio.play(frame, onStart); context.currentTime = 0.14; audio.play(frame, onStart);
  context.currentTime = 0.23; audio.play(frame, onStart);
  expect(context.starts).toEqual([0.18, 0.28, 0.38]);
  vi.advanceTimersByTime(180); expect(onStart).toHaveBeenCalledOnce();audio.close();
});
it('reports microphone mute and suspended audio contexts and detaches interruption handling on close',async()=>{
  vi.stubGlobal('window',{AudioContext:Context});
  const track={enabled:false,onended:null as (()=>void)|null,onmute:null as (()=>void)|null,stop:vi.fn()};
  vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}});
  vi.stubGlobal('AudioWorkletNode',class {port={onmessage:null,postMessage(){}};connect(){}disconnect(){}});
  const audio=new BrowserAudio();const interrupted=vi.fn();audio.onInterruption(interrupted);await audio.initialize();
  track.onmute!();expect(interrupted).toHaveBeenLastCalledWith('mic_unavailable');
  const context=audio.context as unknown as Context;context.state='suspended';context.onstatechange!();expect(interrupted).toHaveBeenLastCalledWith('audio_interrupted');
  audio.close();expect(context.onstatechange).toBeNull();track.onmute!();expect(interrupted).toHaveBeenCalledTimes(2);
});
