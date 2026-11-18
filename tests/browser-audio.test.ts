import { afterEach, expect, it, vi } from 'vitest';
import { BrowserAudio } from '../src/browser/audio';
import { ConversationController } from '../src/core/conversation';
import type {AudioFrame,Side} from '../src/providers/types';
class Analyser {
  fftSize=2048;
  value=0;
  buffers:Float32Array[]=[];
  connect=vi.fn();
  disconnect=vi.fn();
  getFloatTimeDomainData(buffer:Float32Array){this.buffers.push(buffer);buffer.fill(this.value);}
}
class Context {
  currentTime = 0;
  sampleRate = 24000;
  destination = {};
  state = 'running';
  onstatechange: (()=>void)|null = null;
  audioWorklet = { addModule: async()=>{} };
  starts: number[] = [];
  analysers:Analyser[]=[];
  gain={gain:{value:1},connect:vi.fn(),disconnect:vi.fn()};
  microphone={connect:vi.fn(),disconnect:vi.fn()};
  sources:{buffer:null;connect:ReturnType<typeof vi.fn>;disconnect:ReturnType<typeof vi.fn>;stop:ReturnType<typeof vi.fn>;start:(when:number)=>void;onended:(()=>void)|null}[]=[];
  createGain() { return this.gain; }
  createAnalyser(){const analyser=new Analyser();this.analysers.push(analyser);return analyser;}
  createMediaStreamSource() { return this.microphone; }
  createBuffer(_channels: number, length: number, rate: number) { return { duration: length / rate, getChannelData: () => new Float32Array(length) }; }
  createBufferSource() { const source={buffer:null,connect:vi.fn(),disconnect:vi.fn(),stop:vi.fn(),start:(when:number)=>this.starts.push(when),onended:null as (()=>void)|null};this.sources.push(source);return source; }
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
it.each([.513,.855])('rebuilds a cushion after an audit packet gap of %s seconds', delay=>{
  vi.useFakeTimers();vi.stubGlobal('window',{AudioContext:Context});
  const audio=new BrowserAudio(),context=audio.context as unknown as Context;
  const packet={samples:new Float32Array(2400).fill(.2),sampleRate:24000};
  const arrive=(at:number)=>{vi.advanceTimersByTime(Math.round((at-context.currentTime)*1000));context.currentTime=at;audio.play(packet);};
  arrive(0);context.sources[0].onended?.();
  arrive(delay);
  expect(context.starts).toHaveLength(1);
  for(let i=1;i<5;i++)arrive(delay + i*.125);
  expect(context.starts).toHaveLength(6);
  expect(context.starts[1]).toBeCloseTo(delay+.25+.015,8);
  for(let i=2;i<context.starts.length;i++)expect(context.starts[i]-context.starts[i-1]).toBeCloseTo(.1,8);
  audio.close();
});
it.each([[154,0],[513,548],[855,890]])('plays both audit packets at %d ms spacing with a %d ms gap', (spacing,gap)=>{
  vi.useFakeTimers();vi.stubGlobal('window',{AudioContext:Context});
  const audio=new BrowserAudio(),context=audio.context as unknown as Context;
  const packet={samples:new Float32Array(2400).fill(.2),sampleRate:24000};
  audio.play(packet);
  context.currentTime=spacing/1000;vi.advanceTimersByTime(spacing);audio.play(packet);
  context.currentTime+=.3;vi.advanceTimersByTime(300);
  expect(context.starts).toHaveLength(2);
  expect(Math.round((context.starts[1]-context.starts[0]-.1)*1000)).toBe(gap);
  audio.close();
});
it('keeps last-millisecond arrivals contiguous and plays a short tail at the bounded rebuffer deadline', () => {
  vi.useFakeTimers();vi.stubGlobal('window', { AudioContext: Context });
  const audio = new BrowserAudio();
  const context = audio.context as unknown as Context;
  const frame = { samples: new Float32Array(2400).fill(.25), sampleRate: 24000 };
  audio.play(frame);
  context.currentTime = .277;
  audio.play(frame);
  expect(context.starts[1] - (context.starts[0] + .1)).toBeCloseTo(0, 10);
  context.currentTime = .379;
  audio.play(frame);
  expect(context.starts[2] - (context.starts[1] + .1)).toBeCloseTo(0, 10);
  for (const source of context.sources) source.onended?.();
  context.currentTime = .51;
  audio.play(frame);
  expect(context.starts).toHaveLength(3);
  context.currentTime=.81;vi.advanceTimersByTime(300);
  expect(context.starts[3]).toBeCloseTo(.825, 10);
  expect(context.starts[3]).toBeGreaterThan(context.currentTime);
  audio.stopPlayback();
  audio.play(frame);
  expect(context.starts[4]).toBeCloseTo(1.11, 10);
  audio.close();
});
it('drops delayed frames and their onset callbacks at interruption before the next capture',()=>{
  vi.useFakeTimers();vi.stubGlobal('window',{AudioContext:Context});
  const audio=new BrowserAudio(),context=audio.context as unknown as Context;
  const stale=vi.fn(),next=vi.fn(),packet={samples:new Float32Array(2400).fill(.3),sampleRate:24000};
  audio.play(packet);context.sources[0].onended?.();
  context.currentTime=.31;audio.play(packet,stale);
  audio.stopPlayback();audio.setCapture(true);
  vi.advanceTimersByTime(700);
  expect(context.starts).toHaveLength(1);expect(stale).not.toHaveBeenCalled();
  audio.play(packet,next);vi.advanceTimersByTime(301);
  expect(stale).not.toHaveBeenCalled();expect(next).toHaveBeenCalledOnce();
  audio.close();
});
it('caps successive rebuilds at 600 ms and reduces the lead gradually with clean audio',()=>{
  vi.useFakeTimers();vi.stubGlobal('window',{AudioContext:Context});
  const audio=new BrowserAudio(),context=audio.context as unknown as Context;
  const packet={samples:new Float32Array(2400).fill(.3),sampleRate:24000};
  audio.play(packet);
  for(let i=0;i<6;i++){
    context.sources.at(-1)?.onended?.();
    context.currentTime=context.starts.at(-1)!+.2;audio.play(packet);
    context.currentTime+=.6;vi.advanceTimersByTime(600);
  }
  audio.stopPlayback();audio.play(packet);
  expect(context.starts.at(-1)!-context.currentTime).toBeCloseTo(.6);
  audio.play({samples:new Float32Array(24000*8),sampleRate:24000});
  audio.stopPlayback();audio.play(packet);
  expect(context.starts.at(-1)!-context.currentTime).toBeCloseTo(.57);
  audio.close();
});
it('a new conversation turn drops an old jitter queue and late packets together',async()=>{
  vi.useFakeTimers();vi.stubGlobal('window',{AudioContext:Context});
  const audio=new BrowserAudio(),context=audio.context as unknown as Context;
  vi.spyOn(audio,'initialize').mockResolvedValue();vi.spyOn(audio,'unlock').mockResolvedValue();
  const playback=new Map<Side,(frame:AudioFrame)=>void>();
  let capture:(frame:AudioFrame)=>void=()=>{};
  vi.spyOn(audio,'onFrame').mockImplementation(handler=>{capture=handler;});
  const controller=new ConversationController({
    settings:{a:'ar',b:'en',provider:'gemini',mode:'hold'},audio,
    getCredentials:async()=>({a:{token:'test-a',target:'en',expiresAt:999999},b:{token:'test-b',target:'ar',expiresAt:999999}}),
    createProvider:side=>({start:async()=>{},sendAudio:()=>{},stop:()=>{},endInput:()=>{},
      onSourceText:()=>{},onTranslatedText:()=>{},onError:()=>{},onTurnEnd:()=>{},
      onTranslatedAudio:handler=>{playback.set(side,handler);}}),
  });
  const packet={samples:new Float32Array(2400).fill(.3),sampleRate:24000};
  await controller.start();controller.hold('a');capture(packet);controller.release('a');await vi.advanceTimersByTimeAsync(250);
  const old=playback.get('a')!;old(packet);context.sources[0].onended?.();
  context.currentTime=.525;old(packet);
  controller.hold('b');old(packet);await vi.advanceTimersByTimeAsync(700);
  expect(context.starts).toHaveLength(1);
  expect(controller.getSnapshot()).toMatchObject({activeSide:'b',phase:'listening',micLive:true});
  controller.end();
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

function microphoneFixture(audioSession?: {type:string}) {
  vi.stubGlobal('window',{AudioContext:Context});
  const tracks:ReturnType<typeof track>[]=[];
  function track(){return {enabled:false,onended:null as (()=>void)|null,onmute:null as (()=>void)|null,stop:vi.fn(function(this:{onended:(()=>void)|null}){this.onended?.();})};}
  function stream(){const value=track();tracks.push(value);return {getAudioTracks:()=>[value],getTracks:()=>[value]};}
  const requests=vi.fn(async()=>stream());
  vi.stubGlobal('navigator',{audioSession,mediaDevices:{getUserMedia:requests}});
  const worklets:Worklet[]=[];
  class Worklet {
    onprocessorerror: (()=>void) | null = null;
    port={onmessage:null as ((event:{data:Record<string,unknown>})=>void)|null,postMessage:vi.fn(),close:vi.fn()};
    connect=vi.fn();disconnect=vi.fn();constructor(){worklets.push(this);}
  }
  vi.stubGlobal('AudioWorkletNode',Worklet);
  const audio=new BrowserAudio();const error=vi.fn(),interrupt=vi.fn(),frames=vi.fn();audio.onError(error);audio.onInterruption(interrupt);audio.onFrame(frames);
  return {audio,tracks,requests,stream,worklets,error,interrupt,frames};
}
it('switches playback routing with capture disabled and restores recording in the same next tap', async () => {
  let selected = 'auto';
  const changes: Array<{type:string; micEnabled:boolean}> = [];
  const f = microphoneFixture({
    get type() { return selected; },
    set type(type: string) { changes.push({type, micEnabled: f.tracks.some(track => track.enabled)}); selected = type; },
  });
  await f.audio.initialize();
  f.audio.setCapture(true);
  f.audio.play({ samples: new Float32Array([.25]), sampleRate: 24000 });
  expect(changes.at(-1)).toEqual({type:'playback',micEnabled:false});
  expect(f.tracks[0].enabled).toBe(false);
  f.audio.stopPlayback();
  f.audio.setCapture(true);
  expect(changes.at(-1)).toEqual({type:'play-and-record',micEnabled:false});
  expect(f.tracks[0].enabled).toBe(true);
  expect(f.requests).toHaveBeenCalledOnce();
  f.audio.close();
  expect(selected).toBe('auto');
});
it('continues playback and synchronous capture when assigning an audio session fails', async () => {
  const f = microphoneFixture({ get type() { return 'auto'; }, set type(_) { throw new Error('unsupported'); } });
  await f.audio.initialize();
  f.audio.setCapture(true);
  f.audio.play({ samples: new Float32Array([.25]), sampleRate: 24000 });
  expect(f.tracks[0].enabled).toBe(false);
  f.audio.setCapture(true);
  expect(f.tracks[0].enabled).toBe(true);
  expect(f.requests).toHaveBeenCalledOnce();
  f.audio.close();
});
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

it('can reacquire the microphone after a transient capture module failure', async () => {
  const f = microphoneFixture();
  const load = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  (f.audio.context as unknown as Context).audioWorklet.addModule = load;
  await expect(f.audio.initialize()).rejects.toThrow();
  expect(f.tracks[0].stop).toHaveBeenCalledOnce();
  await f.audio.initialize();
  expect(load).toHaveBeenCalledTimes(2);
  expect(f.audio.microphoneTrack()).toBe(f.tracks[1]);
  f.audio.close();
});

it('reports capture processor failure only for the current microphone', async () => {
  const f = microphoneFixture();
  await f.audio.initialize();
  const staleError = f.worklets[0].onprocessorerror!;
  f.audio.releaseMicrophone();
  await f.audio.initialize();
  staleError();
  expect(f.error).not.toHaveBeenCalled();
  f.worklets[1].onprocessorerror!();
  expect(f.error).toHaveBeenCalledWith('audio_processing_failed');
  f.audio.close();
});

it('meters and gates a direct WebRTC microphone without starting a PCM capture processor', async () => {
  const f = microphoneFixture();
  const context = f.audio.context as unknown as Context;
  const load = vi.spyOn(context.audioWorklet, 'addModule');
  await f.audio.initialize('direct');
  expect(load).not.toHaveBeenCalled();
  expect(f.worklets).toHaveLength(0);
  f.audio.setCapture(true);
  context.analysers[1].value = .25;
  expect(f.audio.readLevels().microphone).toBe(.25);
  expect(f.tracks[0].enabled).toBe(true);
  f.audio.setCapture(false);
  expect(f.tracks[0].enabled).toBe(false);
  f.audio.close();
  expect(f.tracks[0].stop).toHaveBeenCalledOnce();
});

it('reads real microphone RMS only while capture is live, with an inaudible analyser and reused buffers',async()=>{
  vi.useFakeTimers();const f=microphoneFixture();await f.audio.initialize();
  const context=f.audio.context as unknown as Context;
  const mic=context.analysers[1];
  expect(mic.fftSize).toBe(256);expect(context.microphone.connect).toHaveBeenCalledWith(mic);expect(mic.connect).not.toHaveBeenCalled();
  mic.value=.25;expect(f.audio.readLevels()).toEqual({microphone:0,playback:0});
  f.audio.setCapture(true);const levels=f.audio.readLevels();expect(levels).toEqual({microphone:.25,playback:0});
  mic.value=-.5;expect(f.audio.readLevels().microphone).toBe(.5);
  expect(mic.buffers[0]).toHaveLength(256);expect(mic.buffers[1]).toBe(mic.buffers[0]);expect(vi.getTimerCount()).toBe(0);
  f.audio.setCapture(false);expect(f.audio.readLevels()).toBe(levels);expect(levels).toEqual({microphone:0,playback:0});
  f.audio.releaseMicrophone();expect(mic.disconnect).toHaveBeenCalledOnce();expect(f.audio.readLevels()).toEqual({microphone:0,playback:0});
  await f.audio.initialize();f.audio.setCapture(true);
  context.analysers[2].value=.125;expect(f.audio.readLevels().microphone).toBe(.125);expect(mic.buffers).toHaveLength(2);
  f.audio.close();expect(context.analysers[2].disconnect).toHaveBeenCalledOnce();expect(f.audio.readLevels()).toEqual({microphone:0,playback:0});
});

it('meters post-mute playback at its scheduled audio clock rather than provider arrival, including replay',()=>{
  vi.useFakeTimers();vi.stubGlobal('window',{AudioContext:Context});
  const audio=new BrowserAudio(),context=audio.context as unknown as Context,meter=context.analysers[0];
  expect(context.gain.connect).toHaveBeenCalledWith(meter);expect(meter.connect).toHaveBeenCalledWith(context.destination);expect(meter.fftSize).toBe(256);
  meter.value=.375;const frame={samples:new Float32Array(2400).fill(.9),sampleRate:24000};
  audio.play(frame);expect(context.starts).toEqual([.18]);expect(audio.readLevels().playback).toBe(0);
  context.currentTime=.179;expect(audio.readLevels().playback).toBe(0);context.currentTime=.18;
  expect(audio.readLevels().playback).toBe(.375);expect(meter.buffers[0]).toHaveLength(256);
  // The meter already sees gain-adjusted audio; do not multiply that reading again.
  context.gain.gain.value=.5;expect(audio.readLevels().playback).toBe(.375);expect(meter.buffers[1]).toBe(meter.buffers[0]);
  audio.setMuted(true);expect(audio.readLevels().playback).toBe(0);audio.setMuted(false);expect(audio.readLevels().playback).toBe(.375);
  context.currentTime=.28;expect(audio.readLevels().playback).toBe(0); // Drain callbacks may arrive after the buffer ends.
  context.currentTime=.4;audio.play(frame);expect(audio.readLevels().playback).toBe(0);
  context.currentTime=.7;vi.advanceTimersByTime(300);expect(context.starts[1]).toBeCloseTo(.715,8);
  context.currentTime=.72;expect(audio.readLevels().playback).toBe(.375);
  audio.stopPlayback();expect(audio.readLevels().playback).toBe(0);audio.play(frame);
  expect(context.starts[2]).toBeCloseTo(1.02,8);context.currentTime=1.02;expect(audio.readLevels().playback).toBe(.375);
  expect(vi.getTimerCount()).toBe(0);audio.close();expect(meter.disconnect).toHaveBeenCalledOnce();expect(audio.readLevels()).toEqual({microphone:0,playback:0});
});

it('bounds invalid analyser output and resets levels for suspension, drain and close',async()=>{
  const f=microphoneFixture();await f.audio.initialize();const context=f.audio.context as unknown as Context;
  f.audio.setCapture(true);context.analysers[1].value=2;expect(f.audio.readLevels().microphone).toBe(1);
  context.analysers[1].value=Number.NaN;expect(f.audio.readLevels().microphone).toBe(0);
  context.analysers[1].value=.25;expect(f.audio.readLevels().microphone).toBe(.25);
  vi.spyOn(context.analysers[1],'getFloatTimeDomainData').mockImplementationOnce(buffer=>{buffer.fill(0);buffer[0]=1;});
  expect(f.audio.readLevels().microphone).toBe(1/16); // sqrt(1/256), not average amplitude.
  context.state='suspended';expect(f.audio.readLevels()).toEqual({microphone:0,playback:0});context.state='running';
  f.audio.play({samples:new Float32Array(2400),sampleRate:24000});context.currentTime=.2;context.analysers[0].value=.125;
  expect(f.audio.readLevels()).toEqual({microphone:0,playback:.125});context.state='suspended';expect(f.audio.readLevels()).toEqual({microphone:0,playback:0});
  context.state='running';context.sources[0].onended!();expect(f.audio.readLevels()).toEqual({microphone:0,playback:0});
  f.audio.close();expect(f.audio.readLevels()).toEqual({microphone:0,playback:0});
});
it('starts each reply at the minimum lead and treats a long pause as a fresh start', () => {
  vi.useFakeTimers(); vi.stubGlobal('window', { AudioContext: Context });
  const audio = new BrowserAudio(), context = audio.context as unknown as Context;
  const packet = { samples: new Float32Array(2400).fill(.2), sampleRate: 24000 };
  const end = () => { for (const source of [...context.sources]) source.onended?.(); };
  audio.play(packet); end();
  // A short gap is jitter: the cushion grows to 300 ms for this reply.
  context.currentTime = .6; audio.play(packet); vi.advanceTimersByTime(300); end();
  expect(context.starts.at(-1)).toBeCloseTo(.6 + .015, 8);
  // A long pause (the next sentence or a replay) starts fresh at the grown lead, not another rebuffer.
  context.currentTime = 3; const before = context.starts.length; audio.play(packet);
  expect(context.starts).toHaveLength(before + 1); expect(context.starts.at(-1)).toBeCloseTo(3.3, 8); end();
  // The next reply drops back to 180 ms.
  audio.beginReply(); context.currentTime = 6; audio.play(packet);
  expect(context.starts.at(-1)).toBeCloseTo(6.18, 8);
  audio.close();
});

it('plays replies exactly as received when volume levelling is off',()=>{
  vi.useFakeTimers();vi.stubGlobal('window',{AudioContext:Context});
  const channels:Float32Array[]=[];
  class Capturing extends Context{createBuffer(_c:number,length:number,rate:number){const data=new Float32Array(length);channels.push(data);return {duration:length/rate,getChannelData:()=>data};}}
  vi.stubGlobal('window',{AudioContext:Capturing});
  const loud={samples:new Float32Array(2400).fill(.9),sampleRate:24000};
  const plain=new BrowserAudio({level:false});
  expect(plain.preparePlayback(loud)).toBe(loud);
  plain.play(loud);
  expect(Math.max(...channels[0])).toBeCloseTo(.9,3);
  plain.close();channels.length=0;
  const levelled=new BrowserAudio();
  levelled.play(levelled.preparePlayback(loud));
  expect(Math.max(...channels[0])).toBeLessThan(.75);
  levelled.close();
});
