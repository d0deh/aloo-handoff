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
  vi.stubGlobal('AudioWorkletNode',class {port={onmessage:null,postMessage(){},close(){}};connect(){}disconnect(){}});
  const audio=new BrowserAudio();const interrupted=vi.fn();audio.onInterruption(interrupted);await audio.initialize();
  track.onmute!();expect(interrupted).toHaveBeenLastCalledWith('mic_unavailable');
  const context=audio.context as unknown as Context;context.state='suspended';context.onstatechange!();expect(interrupted).toHaveBeenLastCalledWith('audio_interrupted');
  const staleMute=track.onmute!;audio.close();expect(context.onstatechange).toBeNull();staleMute();expect(track.onmute).toBeNull();expect(interrupted).toHaveBeenCalledTimes(2);
});

function microphoneFixture() {
  vi.stubGlobal('window',{AudioContext:Context});
  const tracks:ReturnType<typeof track>[]=[];
  function track(){return {enabled:false,onended:null as (()=>void)|null,onmute:null as (()=>void)|null,stop:vi.fn(function(this:{onended:(()=>void)|null}){this.onended?.();})};}
  function stream(){const value=track();tracks.push(value);return {getAudioTracks:()=>[value],getTracks:()=>[value]};}
  const requests=vi.fn(async()=>stream());
  vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:requests}});
  const worklets:Worklet[]=[];
  class Worklet {port={onmessage:null as ((event:{data:Record<string,unknown>})=>void)|null,postMessage:vi.fn(),close:vi.fn()};connect=vi.fn();disconnect=vi.fn();constructor(){worklets.push(this);}}
  vi.stubGlobal('AudioWorkletNode',Worklet);
  const audio=new BrowserAudio();const error=vi.fn(),interrupt=vi.fn(),frames=vi.fn();audio.onError(error);audio.onInterruption(interrupt);audio.onFrame(frames);
  return {audio,tracks,requests,stream,worklets,error,interrupt,frames};
}
it('stops the microphone on release, ignores stale callbacks, and rebuilds capture only on initialization',async()=>{
  const f=microphoneFixture();await f.audio.initialize();f.audio.setCapture(true);
  const ended=f.tracks[0].onended!;const muted=f.tracks[0].onmute!;const packet=f.worklets[0].port.onmessage!;
  f.audio.releaseMicrophone();expect(f.tracks[0].stop).toHaveBeenCalledOnce();expect(f.worklets[0].disconnect).toHaveBeenCalledOnce();
  expect(f.tracks[0].onended).toBeNull();expect(f.worklets[0].port.onmessage).toBeNull();
  ended();muted();packet({data:{generation:999,samples:new Float32Array(4),sampleRate:24000}});
  expect(f.error).not.toHaveBeenCalled();expect(f.interrupt).not.toHaveBeenCalled();expect(f.frames).not.toHaveBeenCalled();
  expect(f.requests).toHaveBeenCalledTimes(1);await f.audio.initialize();expect(f.requests).toHaveBeenCalledTimes(2);
  expect(f.tracks[1].enabled).toBe(false);f.audio.setCapture(true);expect(f.tracks[1].enabled).toBe(true);f.audio.close();
});
it.each(['release','close'] as const)('stops a microphone permission result arriving after %s without connecting it',async action=>{
  const f=microphoneFixture();let grant!:(value:ReturnType<typeof f.stream>)=>void;
  f.requests.mockImplementationOnce(()=>new Promise(resolve=>{grant=resolve;}));
  const pending=f.audio.initialize();expect(f.requests).toHaveBeenCalledOnce();
  if(action==='release')f.audio.releaseMicrophone();else f.audio.close();
  grant(f.stream());await pending;expect(f.tracks[0].stop).toHaveBeenCalledOnce();expect(f.worklets).toHaveLength(0);
  if(action==='release'){await f.audio.initialize();expect(f.worklets).toHaveLength(1);f.audio.close();}
});
it('allows a fresh request while a previous paused permission prompt is unresolved',async()=>{
  const f=microphoneFixture();let grant!:(value:ReturnType<typeof f.stream>)=>void;
  f.requests.mockImplementationOnce(()=>new Promise(resolve=>{grant=resolve;}));
  const old=f.audio.initialize();f.audio.releaseMicrophone();await f.audio.initialize();
  const fresh=f.tracks[0];grant(f.stream());await old;
  expect(f.tracks[1].stop).toHaveBeenCalledOnce();expect(fresh.stop).not.toHaveBeenCalled();expect(f.worklets).toHaveLength(1);f.audio.close();
});
it('maps a rejected reacquisition to microphone permission failure without leaving capture nodes',async()=>{
  const f=microphoneFixture();await f.audio.initialize();f.audio.releaseMicrophone();
  f.requests.mockRejectedValueOnce(new DOMException('denied','NotAllowedError'));
  await expect(f.audio.initialize()).rejects.toThrow('mic_denied');expect(f.worklets).toHaveLength(1);f.audio.close();
});

it('releases a granted microphone immediately while its worklet is still loading',async()=>{
  const f=microphoneFixture();let loaded!:()=>void;
  (f.audio.context as unknown as Context).audioWorklet.addModule=()=>new Promise(resolve=>{loaded=resolve;});
  const pending=f.audio.initialize();await Promise.resolve();expect(f.tracks[0].enabled).toBe(false);
  f.audio.releaseMicrophone();expect(f.tracks[0].stop).toHaveBeenCalledOnce();loaded();await pending;
  expect(f.worklets).toHaveLength(0);f.audio.close();
});
it('stops a later permission grant after worklet loading fails',async()=>{
  const f=microphoneFixture();let grant!:(value:ReturnType<typeof f.stream>)=>void;
  f.requests.mockImplementationOnce(()=>new Promise(resolve=>{grant=resolve;}));
  (f.audio.context as unknown as Context).audioWorklet.addModule=()=>Promise.reject(new Error('module_failed'));
  await expect(f.audio.initialize()).rejects.toThrow('module_failed');grant(f.stream());await Promise.resolve();
  expect(f.tracks[0].stop).toHaveBeenCalledOnce();expect(f.worklets).toHaveLength(0);f.audio.close();
});
