import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import { ConversationController, type ConversationAudio, type ConversationSettings, type SpeakArabic } from '../src/core/conversation';
import type { AudioFrame, SessionCredential, Side, SocketTransport, TextEvent, TranslationProvider } from '../src/providers/types';
import { GeminiProvider } from '../src/providers/gemini';
import { decodePcm16, encodePcm16 } from '../src/providers/pcm';
import type { UtteranceMetric } from '../src/core/metrics';
import { SpeechPlaybackError } from '../src/core/speech-failure';

const frame = (amplitude = .1): AudioFrame => ({samples:new Float32Array(1600).fill(amplitude),sampleRate:16000});

// Uses the production worklet: its first sub-100ms packet exists only locally
// until flush, exactly as with BrowserAudio's port and capture-generation gate.
function pendingWorklet(audio:FakeAudio){
  type Processor={port:{onmessage:(event:{data:Record<string,unknown>})=>void};process:(inputs:Float32Array[][],outputs:Float32Array[][])=>void};
  let Capture!:new()=>Processor,generation=0;
  class Base{port={postMessage:(data:{samples?:Float32Array;sampleRate:number;generation:number})=>{if(data.samples&&audio.capture&&data.generation===generation)audio.frameHandler({samples:data.samples,sampleRate:data.sampleRate});}};}
  runInNewContext(readFileSync('public/capture-worklet.js','utf8'),{AudioWorkletProcessor:Base,sampleRate:16000,Float32Array,registerProcessor:(_name:string,processor:new()=>Processor)=>{Capture=processor;}});
  const processor=new Capture();
  audio.setCapture=enabled=>{audio.capture=enabled;processor.port.onmessage({data:{enabled,generation:++generation}});};
  const flush=vi.fn(async()=>{processor.port.onmessage({data:{flush:true,generation}});});
  (audio as ConversationAudio).flushCapture=flush;
  return{flush,feed:(samples:Float32Array)=>{processor.process([[samples]],[[new Float32Array(samples.length)]]);}};
}

class FakeAudio implements ConversationAudio {
  capture = false;
  muted = false;
  closed = false;
  playCalls: {frame:AudioFrame; captureAtPlay:boolean}[] = [];
  frameHandler: (frame:AudioFrame)=>void = () => {};
  drainHandler: ()=>void = () => {};
  interruptionHandler: (code:string)=>void = () => {};
  releaseMicrophone = vi.fn(() => {this.capture=false;});
  initialize = vi.fn(async () => {});
  unlock = vi.fn(async () => {});
  onFrame(callback:(frame:AudioFrame)=>void) {this.frameHandler=callback;}
  onDrain(callback:()=>void) {this.drainHandler=callback;}
  onInterruption(callback:(code:string)=>void) {this.interruptionHandler=callback;}
  setCapture(value:boolean) {this.capture=value;}
  play(value:AudioFrame, onStart?:()=>void) {this.playCalls.push({frame:value,captureAtPlay:this.capture});onStart?.();}
  stopPlayback = vi.fn();
  setMuted(value:boolean) {this.muted=value;}
  close() {this.closed=true;this.capture=false;}
}
class FakeProvider implements TranslationProvider {
  source: (event:TextEvent)=>void = () => {};
  text: (event:TextEvent)=>void = () => {};
  audio: (frame:AudioFrame)=>void = () => {};
  error: (code:string)=>void = () => {};
  done: ()=>void = () => {};
  start = vi.fn(async () => {});
  sendAudio = vi.fn();
  endInput = vi.fn();
  finishTurn = vi.fn();
  stop = vi.fn();
  onSourceText(callback:(event:TextEvent)=>void) {this.source=callback;}
  onTranslatedText(callback:(event:TextEvent)=>void) {this.text=callback;}
  onTranslatedAudio(callback:(frame:AudioFrame)=>void) {this.audio=callback;}
  onError(callback:(code:string)=>void) {this.error=callback;}
  onTurnEnd(callback:()=>void) {this.done=callback;}
}
function make(settings: Partial<ConversationSettings> = {}, speakArabic?: SpeakArabic, tuning?: ConstructorParameters<typeof ConversationController>[0]['tuning']) {
  const audio = new FakeAudio();
  const sessions: Record<Side, FakeProvider[]> = {a:[],b:[]};
  const metrics: UtteranceMetric[] = [];
  const getCredentials = vi.fn(async () => ({a:{token:'ephemeral-a',expiresAt:999999,target:'en'},b:{token:'ephemeral-b',expiresAt:999999,target:'ar'}} as Record<Side,SessionCredential>));
  const controller = new ConversationController({settings:{provider:'gemini',a:'ar',b:'en',mode:'hold',...settings},audio,getCredentials,speakArabic,
    createProvider:side => {const provider=new FakeProvider();sessions[side].push(provider);return provider;},onMetric:metric=>metrics.push(metric),now:()=>Date.now(),tuning});
  return {controller,audio,sessions,metrics,getCredentials};
}
async function settle(audio:FakeAudio) {await vi.advanceTimersByTimeAsync(250);audio.drainHandler();await vi.advanceTimersByTimeAsync(7000);}

beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(0);});
afterEach(()=>{vi.useRealTimers();});

it('levels a reply only once and replays the identical prepared frames', async()=>{
  const f=make();
  const prepare=vi.fn((source:AudioFrame)=>({...source,samples:source.samples.map(value=>value*.5)}));
  const begin=vi.fn();
  Object.assign(f.audio,{preparePlayback:prepare,beginReply:begin});
  await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());
  f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
  f.sessions.a[0].audio(frame(.8));
  f.sessions.a[0].audio(frame(.4));
  await settle(f.audio);
  f.controller.replay();
  expect(begin).toHaveBeenCalledOnce();
  expect(prepare).toHaveBeenCalledTimes(2);
  expect(f.audio.playCalls.map(call=>call.frame)).toEqual([prepare.mock.results[0].value,prepare.mock.results[1].value,prepare.mock.results[0].value,prepare.mock.results[1].value]);
  expect(f.audio.playCalls.every(call=>!call.captureAtPlay)).toBe(true);
  f.controller.end();
});

it('sends quiet held speech so the provider can detect source words', async () => {
  const f=make();await f.controller.start();f.controller.hold('b');
  f.audio.frameHandler(frame(.004));
  expect(f.sessions.b[0].sendAudio).toHaveBeenCalled();
  f.sessions.b[0].source({text:'Excuse me',language:'en'});
  expect(f.controller.getSnapshot().captions.b.source).toBe('Excuse me');
  f.controller.end();
});

describe('Saudi voice', () => {
  it.each([1,2,3])('batches %i short sentences when complete at release',async(count)=>{
    const speak=vi.fn<SpeakArabic>(async (_text,_signal,emit)=>emit(frame(.4)));
    const f=make({},speak);await f.controller.start();f.controller.hold('b');f.audio.frameHandler(frame());
    const provider=f.sessions.b[0];
    const reply=['وين مدخل هذا المكان؟','الباب الرئيسي على اليمين.','خذ معك بطاقة الدخول.'].slice(0,count).join(' ');
    provider.text({text:reply+' '});provider.done();await vi.advanceTimersByTimeAsync(0);
    f.controller.release('b');await vi.advanceTimersByTimeAsync(250);
    expect(speak.mock.calls.map(call=>call[0])).toEqual([reply]);
    f.controller.end();
  });

  it('skips every already spoken sentence when a batch is corrected',async()=>{
    const speak=vi.fn<SpeakArabic>(async (_text,_signal,emit)=>emit(frame(.4)));
    const f=make({},speak);await f.controller.start();f.controller.hold('b');f.audio.frameHandler(frame());
    const provider=f.sessions.b[0],original='تقدر تسأل سارة عند البوابة؟ الباب مفتوح من الساعة 12:30 صباحًا.';
    provider.text({text:original});provider.done();
    f.controller.release('b');await vi.advanceTimersByTimeAsync(250);
    provider.text({text:'تقدر تسأل سارة عند المدخل؟ الباب مفتوح من الساعة 12:30 صباحًا. خذ معك بطاقة الدخول.'});
    provider.done();await vi.advanceTimersByTimeAsync(0);
    expect(speak.mock.calls.map(call=>call[0])).toEqual([original,'خذ معك بطاقة الدخول.']);
    f.controller.end();
  });

  it('sends an unpunctuated price once after translation completes', async () => {
    const synthesize=vi.fn<SpeakArabic>(async (_text,_signal,emit)=>emit(frame(.3)));
    const f=make({},synthesize);await f.controller.start();f.controller.hold('b');f.audio.frameHandler(frame());
    f.controller.release('b');await vi.advanceTimersByTimeAsync(250);
    const provider=f.sessions.b[0];
    provider.text({text:'السعر اثنا عشر'});await vi.advanceTimersByTimeAsync(800);
    expect(synthesize).not.toHaveBeenCalled();
    provider.text({text:' ونصف ريال'});provider.done();await vi.advanceTimersByTimeAsync(0);
    expect(synthesize.mock.calls.map(call=>call[0])).toEqual(['السعر اثنا عشر ونصف ريال']);
    f.controller.end();
  });

  it('retries a failed later sentence and preserves the first sentence for replay', async () => {
    const synthesize=vi.fn<SpeakArabic>(async (_text,_signal,emit)=>emit(frame(.3)));
    synthesize.mockImplementationOnce(async (_text,_signal,emit)=>emit(frame(.4)));
    synthesize.mockRejectedValueOnce(new Error('speech_unavailable')).mockRejectedValueOnce(new Error('speech_unavailable'));
    const f=make({},synthesize);await f.controller.start();f.controller.hold('b');f.audio.frameHandler(frame());
    f.controller.release('b');await vi.advanceTimersByTimeAsync(250);
    const provider=f.sessions.b[0];
    provider.audio(frame(.7));provider.text({text:'وين موقف الباص؟ أبغى زجاجة موية.'});provider.done();
    await vi.advanceTimersByTimeAsync(0);f.audio.drainHandler();await vi.advanceTimersByTimeAsync(450);
    expect(synthesize.mock.calls.map(call=>call[0])).toEqual(['وين موقف الباص؟','أبغى زجاجة موية.','أبغى زجاجة موية.']);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',canReplay:true,error:'speech_partial'});
    f.controller.replay();expect(f.audio.playCalls.map(call=>Math.round(call.frame.samples[0]*10))).toEqual([4,4]);
    f.controller.end();
  });

  it('plays the retained Live reply once when the first Saudi request is refused', async () => {
    const synthesize=vi.fn<SpeakArabic>().mockRejectedValue(new SpeechPlaybackError('first_audio_timeout'));
    const f=make({},synthesize);await f.controller.start();f.controller.hold('b');f.audio.frameHandler(frame());
    const provider=f.sessions.b[0];
    provider.text({text:'وين موقف الباص؟'});provider.audio(frame(.7));
    f.controller.release('b');await vi.advanceTimersByTimeAsync(250);provider.done();await vi.advanceTimersByTimeAsync(0);
    expect(f.audio.playCalls.map(call=>Math.round(call.frame.samples[0]*10))).toEqual([7]);
    expect(f.audio.playCalls.every(call=>!call.captureAtPlay)).toBe(true);
    expect(synthesize).toHaveBeenCalledTimes(1);
    await settle(f.audio);
    expect(f.metrics.at(-1)).toMatchObject({playbackVoice:'live',speechFailure:'first_audio_timeout'});
    f.controller.end();
  });

  it('lets a tap finish an unpunctuated translation and ignores corrections to already spoken sentences',async()=>{
    const speak=vi.fn<SpeakArabic>(async (_text,_signal,emit)=>emit(frame(.4)));
    const f=make({},speak);await f.controller.start();f.controller.hold('b');
    f.audio.frameHandler(frame(.004));
    const provider=f.sessions.b[0],id=f.controller.getSnapshot().turnId;
    provider.source({text:'Please ask Sara'});
    const detail=' عن طريقة الوصول إلى المدخل الرئيسي للمحطة ومكان موقف الحافلات وأقرب نقطة مساعدة للمسافرين وأين تنتظر المجموعة بعد انتهاء الرحلة وقبل موعد العودة إلى الفندق';
    const question='تقدر تسأل سارة عند البوابة'+detail+'؟';
    provider.text({text:question+' ثم'});
    await vi.advanceTimersByTimeAsync(1500);
    expect(f.controller.tapRelease('b',id)).toBeNull();
    expect(speak.mock.calls.map(call=>call[0])).toEqual([question]);
    provider.source({text:' and come back'});f.audio.frameHandler(frame(.004));
    provider.text({text:'تقدر تسأل سارة عند المدخل'+detail+'؟ ثم ترجع للمكان'});
    await vi.advanceTimersByTimeAsync(2500);
    expect(f.controller.tapRelease('b',id)).toBe('speech');
    expect(speak).toHaveBeenCalledTimes(1);
    f.controller.release('b');await vi.advanceTimersByTimeAsync(250);provider.done();await vi.advanceTimersByTimeAsync(0);
    expect(speak.mock.calls.map(call=>call[0])).toEqual([question,'ثم ترجع للمكان']);
    expect(f.audio.playCalls.every(call=>!call.captureAtPlay)).toBe(true);
    f.controller.end();
  });

  it('stays on Live after two failures, retaining mute and one replay without synth retries',async()=>{
    const speak=vi.fn<SpeakArabic>().mockRejectedValue(new Error('speech_unavailable'));
    const f=make({},speak);await f.controller.start();f.controller.setMuted(true);
    for(let count=0;count<3;count++){
      f.controller.hold('b');f.audio.frameHandler(frame());
      await vi.advanceTimersByTimeAsync(0);
      f.controller.release('b');await vi.advanceTimersByTimeAsync(250);
      const provider=f.sessions.b.at(-1)!;
      provider.text({text:'كيف أروح إلى المسجد؟'});provider.audio(frame(.7));provider.done();
      await vi.advanceTimersByTimeAsync(0);f.audio.drainHandler();await vi.advanceTimersByTimeAsync(350);
      expect(f.audio.muted).toBe(true);
      expect(f.controller.getSnapshot().canReplay).toBe(true);
    }
    expect(speak).toHaveBeenCalledTimes(2);
    f.controller.replay();expect(f.audio.playCalls.map(call=>Math.round(call.frame.samples[0]*10))).toEqual([7,7,7,7]);
    expect(f.audio.playCalls.every(call=>!call.captureAtPlay)).toBe(true);
    f.controller.end();
  });

  it('streams finished sentences in order, gates capture, and replays only synthesized Arabic', async () => {
    const synthesize = vi.fn<SpeakArabic>(async (_text, _signal, emit) => emit(frame(.3)));
    const {controller,audio,sessions} = make({}, synthesize);
    await controller.start();
    controller.hold('b');
    audio.frameHandler(frame());
    const provider = sessions.b[0];
    const first='وين مدخل هذا المكان اللي فيه مكتب الاستقبال للمسافرين ومكان الانتظار عند البوابة الرئيسية ومكتب المساعدة وقاعة الوصول وطريق الحافلات وقسم تذاكر العودة وموقف سيارات الأجرة؟';
    provider.text({text:first+' الثاني'});
    provider.audio(frame(.7));
    await vi.advanceTimersByTimeAsync(0);
    expect(synthesize.mock.calls.map(call=>call[0])).toEqual([first]);
    expect(audio.playCalls).toHaveLength(0);
    controller.release('b');
    await vi.advanceTimersByTimeAsync(250);
    expect(audio.playCalls).toHaveLength(1);
    provider.text({text:' على اليمين'});
    provider.done();
    await vi.advanceTimersByTimeAsync(0);
    expect(synthesize.mock.calls.map(call=>call[0])).toEqual([first,'الثاني على اليمين']);
    expect(audio.playCalls.map(call=>Math.round(call.frame.samples[0]*10))).toEqual([3,3]);
    expect(audio.playCalls.every(call=>!call.captureAtPlay)).toBe(true);
    audio.drainHandler();await vi.advanceTimersByTimeAsync(350);
    controller.replay();
    expect(audio.playCalls.map(call=>Math.round(call.frame.samples[0]*10))).toEqual([3,3,3,3]);
    expect(synthesize).toHaveBeenCalledTimes(2);
    controller.end();
  });

  it('flushes a punctuation-free tail, interrupts its stream, and keeps English on Live', async () => {
    let lateFrame!: Parameters<SpeakArabic>[2];
    let finish!: () => void;
    const synthesize = vi.fn<SpeakArabic>((_text, _signal, emit) => new Promise(resolve => {
      lateFrame = emit; finish = resolve; emit(frame(.3));
    }));
    const {controller,audio,sessions} = make({}, synthesize);
    await controller.start();
    controller.hold('b');audio.frameHandler(frame());controller.release('b');
    await vi.advanceTimersByTimeAsync(250);
    sessions.b[0].text({text:'المدخل على اليمين'});
    await vi.advanceTimersByTimeAsync(800);expect(synthesize).not.toHaveBeenCalled();
    sessions.b[0].done();await vi.advanceTimersByTimeAsync(0);expect(synthesize).toHaveBeenCalledOnce();
    expect(controller.getSnapshot().phase).toBe('speaking');
    controller.hold('a');
    expect(synthesize.mock.calls[0][1].aborted).toBe(true);
    expect(audio.capture).toBe(true);
    lateFrame(frame(.9));finish();
    audio.frameHandler(frame());controller.release('a');await vi.advanceTimersByTimeAsync(250);
    sessions.a[0].text({text:'On the right.'});sessions.a[0].audio(frame(.55));
    expect(audio.playCalls.map(call=>Math.round(call.frame.samples[0]*100))).toEqual([30,55]);
    expect(synthesize).toHaveBeenCalledOnce();controller.end();
  });

  it('keeps the text and gives the existing no-audio notice when synthesis fails', async () => {
    const synthesize = vi.fn<SpeakArabic>(async () => { throw new Error('speech_unavailable'); });
    const {controller,audio,sessions} = make({}, synthesize);
    await controller.start();controller.hold('b');audio.frameHandler(frame());controller.release('b');
    await vi.advanceTimersByTimeAsync(250);
    sessions.b[0].text({text:'المدخل هناك.'});sessions.b[0].done();
    await vi.advanceTimersByTimeAsync(350);
    expect(controller.getSnapshot()).toMatchObject({phase:'ready',error:'speech_partial',micLive:false,captions:{b:{translation:'المدخل هناك.'}}});
    expect(synthesize).toHaveBeenCalledOnce();expect(audio.playCalls).toHaveLength(0);
    controller.end();
  });
});

describe('Hold takeover and connection ownership',()=>{
  it.each(['source','target'] as const)('drops audio when the provider reports an out-of-pair %s language',async kind=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());
    const provider=f.sessions.a[0];
    f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    if(kind==='source')provider.source({text:'ありがとうございます',language:'ja'});
    else provider.text({text:'Guten Tag.',language:'de'});
    provider.audio(frame());
    expect(f.audio.playCalls).toHaveLength(0);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',error:'language_mismatch',micLive:false});
    f.controller.end();
  });
  it('retains the continuous Auto connections when replay drains and listening resumes',async()=>{
    const f=make({mode:'auto'});await f.controller.start();f.audio.frameHandler(frame());f.sessions.a[0].source({text:'fixture source',language:'ar'});
    await vi.advanceTimersByTimeAsync(600);f.audio.frameHandler(frame(0));f.sessions.a[0].audio(frame());f.sessions.a[0].done();f.audio.drainHandler();await vi.advanceTimersByTimeAsync(800);
    f.controller.replay();expect(f.controller.getSnapshot().phase).toBe('speaking');f.audio.drainHandler();await vi.advanceTimersByTimeAsync(350);
    const sent=f.sessions.a[0].sendAudio.mock.calls.length;f.audio.frameHandler(frame());
    expect(f.sessions.a[0].sendAudio.mock.calls.length).toBeGreaterThan(sent);expect(f.sessions.a[0].stop).not.toHaveBeenCalled();expect(f.sessions.b[0].stop).not.toHaveBeenCalled();expect(f.getCredentials).toHaveBeenCalledTimes(1);f.controller.end();
  });
  it.each(['hold','replay'] as const)('retires a fully completed stream before %s so its late error cannot cancel the new activity',async action=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    const old=f.sessions.a[0];old.text({text:'first'});old.audio(frame());f.audio.drainHandler();old.done();await vi.advanceTimersByTimeAsync(400);
    expect(f.controller.getSnapshot().phase).toBe('ready');expect(f.metrics).toHaveLength(1);
    if(action==='hold'){f.controller.hold('b');f.audio.frameHandler(frame());}else f.controller.replay();
    expect(old.stop).toHaveBeenCalledOnce();expect(f.sessions.b[0].stop).not.toHaveBeenCalled();
    old.error('connection_lost');old.text({text:'stale'});old.audio(frame());
    expect(f.controller.getSnapshot()).toMatchObject({phase:action==='hold'?'listening':'speaking',error:null});
    if(action==='hold')expect(f.controller.getSnapshot().activeSide).toBe('b');// The completed direction was replaced in the background.
    expect(f.getCredentials).toHaveBeenCalledTimes(2);f.controller.end();
  });
  it('opens the replacement Hold connection when a turn completes, so the next press sends at once',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    const old=f.sessions.a[0];old.text({text:'first'});old.audio(frame());f.audio.drainHandler();old.done();await vi.advanceTimersByTimeAsync(400);
    expect(f.metrics).toHaveLength(1);expect(old.stop).toHaveBeenCalledOnce();expect(f.getCredentials).toHaveBeenCalledTimes(2);expect(f.getCredentials).toHaveBeenLastCalledWith('a');
    expect(f.sessions.a).toHaveLength(2);expect(f.sessions.b).toHaveLength(1);
    f.controller.hold('a');f.audio.frameHandler(frame());await vi.advanceTimersByTimeAsync(0);
    expect(f.sessions.a[1].sendAudio).toHaveBeenCalled();expect(f.getCredentials).toHaveBeenCalledTimes(2);expect(f.sessions.a).toHaveLength(2);
    f.controller.end();
  });
  it('stops playback before immediate capture, reuses untouched opposite direction, and ignores closed callbacks',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    f.sessions.a[0].text({text:'first'});f.sessions.a[0].audio(frame());
    const order:string[]=[];f.audio.stopPlayback.mockImplementation(()=>{order.push('stop');});
    const capture=vi.spyOn(f.audio,'setCapture').mockImplementation(value=>{f.audio.capture=value;if(value)order.push('capture');});
    f.controller.hold('b');expect(order).toEqual(['stop','capture']);expect(f.controller.getSnapshot()).toMatchObject({phase:'listening',activeSide:'b',micLive:true});
    expect(f.sessions.a[0].stop).toHaveBeenCalledOnce();f.audio.frameHandler(frame());
    expect(f.sessions.b[0].sendAudio).toHaveBeenCalledOnce();expect(f.getCredentials).toHaveBeenCalledTimes(1);
    f.sessions.a[0].text({text:'stale'});f.sessions.a[0].source({text:'stale'});f.sessions.a[0].audio(frame());f.sessions.a[0].done();f.sessions.a[0].error('connection_lost');
    expect(f.controller.getSnapshot()).toMatchObject({phase:'listening',error:null});expect(f.controller.getSnapshot().captions.b).toEqual({source:'',translation:''});
    capture.mockRestore();f.controller.end();
  });
  it('buffers onset and release in order while a single replacement credential connects',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    let resolve!:(value:Record<Side,SessionCredential>)=>void;
    f.getCredentials.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
    f.controller.hold('a');expect(f.audio.capture).toBe(true);expect(f.getCredentials).toHaveBeenCalledTimes(1);
    const quiet=frame(.005),onset=frame(.2),tail=frame(.03);f.audio.frameHandler(quiet);f.audio.frameHandler(onset);f.audio.frameHandler(tail);
    expect(f.getCredentials).toHaveBeenLastCalledWith('a');expect(f.sessions.a).toHaveLength(1);
    f.controller.release('a');await vi.advanceTimersByTimeAsync(250);expect(f.audio.capture).toBe(false);
    resolve({a:{token:'new',target:'en',expiresAt:999999},b:{token:'unused',target:'ar',expiresAt:999999}});await vi.advanceTimersByTimeAsync(0);
    expect(f.sessions.a).toHaveLength(2);expect(f.sessions.a[1].sendAudio.mock.calls.map(call=>call[0])).toEqual([quiet,onset,tail]);
    expect(f.sessions.a[1].sendAudio.mock.calls[0][0].samples).toBe(quiet.samples);expect(f.sessions.a[1].endInput).toHaveBeenCalledOnce();f.controller.end();
  });
  it('never spends replacement credentials on repeated silent taps',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    for(let index=0;index<10;index++){f.controller.hold('a');f.audio.frameHandler(frame(0));f.controller.release('a');}
    expect(f.getCredentials).toHaveBeenCalledTimes(1);expect(f.controller.getSnapshot().phase).toBe('ready');f.controller.end();
  });
  it('does not spend the provider response deadline while credentials are still connecting',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    let resolve!:(value:Record<Side,SessionCredential>)=>void;
    f.getCredentials.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');
    await vi.advanceTimersByTimeAsync(9000);resolve({a:{token:'new',target:'en',expiresAt:999999},b:{token:'unused',target:'ar',expiresAt:999999}});await vi.advanceTimersByTimeAsync(0);
    f.sessions.a[1].audio(frame());f.audio.drainHandler();await vi.advanceTimersByTimeAsync(2999);
    expect(f.sessions.a[1].finishTurn).not.toHaveBeenCalled();expect(f.controller.getSnapshot().error).toBeNull();
    f.sessions.a[1].text({text:'late network response'});f.sessions.a[1].audio(frame());f.audio.drainHandler();
    await vi.advanceTimersByTimeAsync(2999);expect(f.sessions.a[1].finishTurn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);expect(f.sessions.a[1].finishTurn).toHaveBeenCalledOnce();f.controller.end();
  });
  it('bounds quiet pre-roll while retaining the complete three-frame speech onset',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');
    for(let index=0;index<200;index++)f.audio.frameHandler(frame(0));
    const onset=[frame(.002),frame(.004),frame(.008)],voiced=frame(.2);
    for(const value of onset)f.audio.frameHandler(value);f.audio.frameHandler(voiced);
    const sent=f.sessions.a[0].sendAudio.mock.calls.map(call=>call[0]);
    expect(sent.slice(-4)).toEqual([...onset,voiced]);expect(sent.length).toBeLessThanOrEqual(5);
    expect(f.getCredentials).toHaveBeenCalledTimes(1);f.controller.end();
  });
  it('fails closed before buffering more than the setup audio limit',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    f.getCredentials.mockImplementationOnce(()=>new Promise(()=>{}));f.controller.hold('a');
    for(let index=0;index<106;index++)f.audio.frameHandler(frame());
    expect(f.controller.getSnapshot()).toMatchObject({phase:'error',error:'connection_timeout',micLive:false});
    expect(f.sessions.a).toHaveLength(1);expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
  it('retains the retry deadline when a replacement credential is rate limited',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    f.getCredentials.mockRejectedValueOnce(Object.assign(new Error('rate_limited'),{retryAfterSeconds:137}));f.controller.hold('a');f.audio.frameHandler(frame());await vi.advanceTimersByTimeAsync(0);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'error',error:'rate_limited',retryAt:137250,micLive:false});expect(f.audio.closed).toBe(true);expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
  it.each(['end','pause','timeout'] as const)('discards a pending credential after %s without starting another socket',async action=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    let resolve!:(value:Record<Side,SessionCredential>)=>void;
    f.getCredentials.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));f.controller.hold('a');f.audio.frameHandler(frame());
    if(action==='timeout')await vi.advanceTimersByTimeAsync(10000);else f.controller[action]();
    resolve({a:{token:'new',target:'en',expiresAt:999999},b:{token:'unused',target:'ar',expiresAt:999999}});await vi.advanceTimersByTimeAsync(0);
    expect(f.sessions.a).toHaveLength(1);expect(f.audio.capture).toBe(false);expect(f.controller.getSnapshot().phase).toBe(action==='timeout'?'error':action==='pause'?'paused':'ended');
    expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
  it('closes a replacement that is still setting up when another deliberate turn takes over',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    let finish!:()=>void;const original=FakeProvider.prototype.onSourceText;
    const hook=vi.spyOn(FakeProvider.prototype,'onSourceText').mockImplementation(function(this:FakeProvider,callback){original.call(this,callback);this.start.mockImplementation(()=>new Promise<void>(done=>{finish=done;}));});
    f.controller.hold('a');f.audio.frameHandler(frame());await vi.advanceTimersByTimeAsync(0);f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    f.controller.hold('b');expect(f.sessions.a[1].stop).toHaveBeenCalledOnce();finish();await vi.advanceTimersByTimeAsync(0);
    expect(f.sessions.a[1].sendAudio).not.toHaveBeenCalled();expect(f.controller.getSnapshot()).toMatchObject({phase:'listening',activeSide:'b'});hook.mockRestore();f.controller.end();
  });
  it('can interrupt replay and keeps old-turn callbacks out of the new turn',async()=>{
    const f=make();await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.sessions.a[0].audio(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);f.audio.drainHandler();await vi.advanceTimersByTimeAsync(350);
    f.controller.replay();expect(f.controller.getSnapshot().phase).toBe('speaking');f.controller.hold('b');f.audio.frameHandler(frame());
    expect(f.controller.getSnapshot()).toMatchObject({phase:'listening',activeSide:'b',micLive:true});f.sessions.a[0].audio(frame());expect(f.audio.playCalls).toHaveLength(2);f.controller.end();
  });
});

describe('half-duplex hold conversation',()=>{
  it('copies retained exchanges and continues their IDs after a controller reconnect',async()=>{
    const initialHistory=[{id:7,side:'a' as const,source:'retained source',translation:'retained translation'}];
    const audio=new FakeAudio();
    const controller=new ConversationController({settings:{provider:'gemini',a:'ar',b:'en',mode:'hold'},audio,initialHistory,
      getCredentials:async()=>({a:{token:'a',target:'en',expiresAt:999999},b:{token:'b',target:'ar',expiresAt:999999}}),createProvider:()=>new FakeProvider(),now:()=>Date.now()});
    initialHistory[0].source='external mutation';await controller.start();controller.hold('a');
    expect(controller.getSnapshot()).toMatchObject({turnId:8,history:[{id:7,source:'retained source',translation:'retained translation'}]});
    controller.end();expect(controller.getSnapshot()).toMatchObject({turnId:0,history:[]});
    expect(JSON.stringify(controller)).not.toContain('retained source');expect(JSON.stringify(controller)).not.toContain('retained translation');expect(JSON.stringify(controller)).not.toContain('external mutation');
  });
  it('keeps one in-memory exchange per turn through pause, and clears all text on End',async()=>{
    const {controller,audio,sessions,metrics}=make();await controller.start();
    controller.hold('a');audio.frameHandler(frame());sessions.a[0].source({text:'first source'});sessions.a[0].text({text:'first translation'});sessions.a[0].audio(frame());controller.release('a');await settle(audio);
    const first=controller.getSnapshot().turnId;expect(first).toBe(1);expect(controller.getSnapshot().history).toEqual([]);
    controller.hold('b');audio.frameHandler(frame());
    expect(controller.getSnapshot().history).toEqual([{id:first,side:'a',source:'first source',translation:'first translation',sourceLanguage:'en',translationLanguage:'en'}]);
    sessions.b[0].source({text:'second source'});sessions.b[0].text({text:'second translation'});controller.pause();await controller.resume();
    expect(controller.getSnapshot().history).toHaveLength(1);
    controller.hold('a');audio.frameHandler(frame());expect(controller.getSnapshot().history.map(value=>value.id)).toEqual([1,2]);
    expect(JSON.stringify(metrics)).not.toContain('first source');expect(JSON.stringify(metrics)).not.toContain('second translation');
    controller.end();expect(controller.getSnapshot()).toMatchObject({turnId:0,history:[],captions:{a:{source:'',translation:''},b:{source:'',translation:''}}});
  });
  it('retains the server retry deadline and clears it on a fresh connection',async()=>{
    const {controller,audio,getCredentials}=make();
    getCredentials.mockRejectedValueOnce(Object.assign(new Error('rate_limited'),{retryAfterSeconds:137}));
    await controller.start();
    expect(controller.getSnapshot()).toMatchObject({phase:'error',error:'rate_limited',retryAt:137000,micLive:false});
    expect(audio.closed).toBe(true);
    await controller.start();expect(controller.getSnapshot()).toMatchObject({phase:'ready',retryAt:undefined});controller.end();
  });
  it('sends the first held speech frame intact immediately after the press',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');
    const onset={samples:Float32Array.from({length:1600},(_,index)=>index<128?.009:.2),sampleRate:16000};
    audio.frameHandler(onset);
    expect(sessions.a[0].sendAudio).toHaveBeenCalledExactlyOnceWith(onset);
    expect(sessions.a[0].sendAudio.mock.calls[0][0].samples).toBe(onset.samples);
    expect(sessions.b[0].sendAudio).not.toHaveBeenCalled();controller.end();
  });
  it('measures provider arrivals separately from held playback and from source captions',async()=>{
    const {controller,audio,sessions,metrics}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    await vi.advanceTimersByTimeAsync(100);sessions.a[0].source({text:'source'});
    await vi.advanceTimersByTimeAsync(100);sessions.a[0].audio(frame());
    await vi.advanceTimersByTimeAsync(100);sessions.a[0].text({text:'translation'});
    await vi.advanceTimersByTimeAsync(700);controller.release('a');await settle(audio);
    expect(metrics[0]).toMatchObject({firstSourceCaptionMs:100,firstTranslatedCaptionMs:300,firstAudioReceivedMs:200,playbackOnsetMs:1250});controller.end();
  });
  it('pauses on Gemini expiry and audio interruptions, with fresh sessions only after Resume',async()=>{
    const {controller,audio,sessions,getCredentials}=make();await controller.start();sessions.a[0].error('session_expired');
    expect(controller.getSnapshot()).toMatchObject({phase:'paused',error:'session_expired',micLive:false});
    await vi.advanceTimersByTimeAsync(600000);expect(getCredentials).toHaveBeenCalledTimes(1);
    await controller.resume();controller.hold('a');audio.frameHandler(frame());audio.interruptionHandler('audio_interrupted');
    expect(controller.getSnapshot()).toMatchObject({phase:'paused',error:'audio_interrupted',micLive:false});
    expect(sessions.a[1].stop).toHaveBeenCalledOnce();controller.end();
  });
  it('continues a held utterance beyond twenty seconds and announces the sixty-second limit',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    await vi.advanceTimersByTimeAsync(20001);expect(controller.getSnapshot().phase).toBe('listening');
    await vi.advanceTimersByTimeAsync(39999);expect(controller.getSnapshot()).toMatchObject({phase:'translating',fallback:'long_utterance',micLive:false});
    expect(sessions.a[0].endInput).toHaveBeenCalledOnce();controller.end();
  });
  it('keeps the release tail and waits for its partial-buffer flush before playback',async()=>{
    const {controller,audio,sessions}=make();let flushed!:()=>void;
    (audio as ConversationAudio).flushCapture=()=>new Promise<void>(resolve=>{flushed=resolve;});
    await controller.start();controller.hold('a');audio.frameHandler(frame());controller.release('a');
    await vi.advanceTimersByTimeAsync(200);audio.frameHandler(frame());sessions.a[0].audio(frame());
    expect(audio.capture).toBe(true);expect(sessions.a[0].sendAudio).toHaveBeenCalledTimes(2);expect(audio.playCalls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(50);expect(audio.capture).toBe(true);flushed();await Promise.resolve();
    expect(audio.capture).toBe(false);expect(audio.playCalls[0].captureAtPlay).toBe(false);controller.end();
  });
  it('returns to ready immediately after a silent accidental tap',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame(0));controller.release('a');
    expect(controller.getSnapshot()).toMatchObject({phase:'ready',error:null,micLive:false});
    sessions.a[0].audio(frame());await vi.advanceTimersByTimeAsync(12000);
    expect(controller.getSnapshot().error).toBeNull();expect(audio.playCalls).toHaveLength(0);controller.end();
  });
  it('keeps late continuation on the same ready turn until the next deliberate press',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());controller.release('a');
    await vi.advanceTimersByTimeAsync(250);sessions.a[0].audio(frame());audio.drainHandler();
    await vi.advanceTimersByTimeAsync(350);expect(controller.getSnapshot().phase).toBe('ready');
    const id=controller.getSnapshot().turnId;
    sessions.a[0].text({text:'continued'});sessions.a[0].audio(frame());
    expect(controller.getSnapshot()).toMatchObject({phase:'speaking',turnId:id});
    controller.hold('a');sessions.a[0].text({text:'late'});sessions.a[0].audio(frame());
    expect(controller.getSnapshot()).toMatchObject({phase:'listening',turnId:id+1,micLive:true});
    expect(controller.getSnapshot().captions.a.translation).toBe('');expect(audio.playCalls).toHaveLength(2);controller.end();
  });
  it('uses the longer OpenAI quiet window before closing a turn',async()=>{
    const {controller,audio,sessions}=make({provider:'openai',a:'en',b:'zh'});await controller.start();controller.hold('a');audio.frameHandler(frame());controller.release('a');
    sessions.a[0].audio(frame());audio.drainHandler();await vi.advanceTimersByTimeAsync(1500);expect(controller.getSnapshot().phase).not.toBe('ready');
    sessions.a[0].text({text:'later'});sessions.a[0].audio(frame());audio.drainHandler();await vi.advanceTimersByTimeAsync(3300);
    expect(controller.getSnapshot().phase).toBe('ready');expect(audio.playCalls).toHaveLength(2);controller.end();
  });
  it('waits only the Hold echo tail after confirmed completion and playback drain',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame());controller.release('a');await vi.advanceTimersByTimeAsync(250);
    sessions.a[0].done();await vi.advanceTimersByTimeAsync(1000);
    expect(controller.getSnapshot().phase).toBe('speaking');expect(sessions.a[0].finishTurn).not.toHaveBeenCalled();
    audio.drainHandler();await vi.advanceTimersByTimeAsync(349);
    expect(sessions.a[0].finishTurn).not.toHaveBeenCalled();expect(audio.capture).toBe(false);
    await vi.advanceTimersByTimeAsync(1);expect(controller.getSnapshot().phase).toBe('ready');
    expect(sessions.a[0].finishTurn).toHaveBeenCalledOnce();controller.end();
  });
  it.each(['input','text','audio'] as const)('invalidates an earlier completion when more %s arrives',async following=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame());sessions.a[0].done();
    if(following==='input')audio.frameHandler(frame());
    else if(following==='text')sessions.a[0].text({text:'continued'});
    else sessions.a[0].audio(frame());
    controller.release('a');await vi.advanceTimersByTimeAsync(250);audio.drainHandler();
    await vi.advanceTimersByTimeAsync(1600);expect(controller.getSnapshot().phase).toBe('ready');
    expect(sessions.a[0].finishTurn).not.toHaveBeenCalled();
    sessions.a[0].done();await vi.advanceTimersByTimeAsync(800);expect(controller.getSnapshot().phase).toBe('ready');controller.end();
  });
  it('keeps the quiet fallback but does not add a second echo wait after a long playback',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame());controller.release('a');await vi.advanceTimersByTimeAsync(6000);
    expect(controller.getSnapshot().phase).toBe('speaking');audio.drainHandler();
    await vi.advanceTimersByTimeAsync(350);expect(controller.getSnapshot().phase).toBe('ready');controller.end();
  });
  it('waits for fresh speech after early streamed output instead of completing at release',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame());await vi.advanceTimersByTimeAsync(10000);audio.frameHandler(frame());
    controller.release('a');await vi.advanceTimersByTimeAsync(250);audio.drainHandler();
    await vi.advanceTimersByTimeAsync(2749);expect(sessions.a[0].finishTurn).not.toHaveBeenCalled();
    sessions.a[0].text({text:'fresh final words'});sessions.a[0].audio(frame(1/32768));audio.drainHandler();
    await vi.advanceTimersByTimeAsync(2999);expect(sessions.a[0].finishTurn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(801);expect(controller.getSnapshot().phase).toBe('ready');expect(audio.playCalls).toHaveLength(2);controller.end();
  });
  it.each(['text','audio'] as const)('preserves a continuation after a 2.9-second gap and restarts quiet on %s',async following=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame());controller.release('a');await vi.advanceTimersByTimeAsync(250);audio.drainHandler();
    await vi.advanceTimersByTimeAsync(2650);expect(controller.getSnapshot().phase).toBe('ready');
    if(following==='text')sessions.a[0].text({text:'final words'});
    else {sessions.a[0].audio(frame(1/32768));audio.drainHandler();expect(audio.playCalls).toHaveLength(2);}
    await vi.advanceTimersByTimeAsync(2999);expect(sessions.a[0].finishTurn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);expect(sessions.a[0].finishTurn).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(350);expect(controller.getSnapshot().phase).toBe('ready');controller.end();
  });
  it.each([{mode:'hold',idle:600000},{mode:'auto',idle:180000}] as const)('closes idle $mode sessions after $idle ms and resumes only on user action',async({mode,idle})=>{
    const {controller,sessions,getCredentials,audio}=make({mode});await controller.start();
    await vi.advanceTimersByTimeAsync(idle-1);expect(controller.getSnapshot().phase).toBe('ready');
    expect(sessions.a[0].sendAudio).not.toHaveBeenCalled();expect(sessions.b[0].sendAudio).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);expect(controller.getSnapshot().phase).toBe('paused');
    expect(sessions.a[0].stop).toHaveBeenCalledOnce();expect(sessions.b[0].stop).toHaveBeenCalledOnce();expect(audio.capture).toBe(false);
    await vi.advanceTimersByTimeAsync(180000);expect(getCredentials).toHaveBeenCalledTimes(1);
    await controller.resume();expect(getCredentials).toHaveBeenCalledTimes(2);controller.end();
  });
  it('cancels the idle countdown when a turn begins and clears it on End',async()=>{
    const {controller}=make();await controller.start();await vi.advanceTimersByTimeAsync(599000);
    controller.recordInteraction();controller.hold('a');await vi.advanceTimersByTimeAsync(1001);expect(controller.getSnapshot().phase).toBe('listening');
    controller.end();await vi.advanceTimersByTimeAsync(180000);expect(controller.getSnapshot().phase).toBe('ended');
  });
  it('creates exactly two directions, keeps idle mic off, and routes only the held side',async()=>{
    const {controller,audio,sessions}=make();await controller.start();
    expect(sessions.a).toHaveLength(1);expect(sessions.b).toHaveLength(1);expect(audio.capture).toBe(false);
    controller.hold('a');controller.hold('b');audio.frameHandler(frame());controller.release('b');
    expect(sessions.a[0].sendAudio).toHaveBeenCalledTimes(1);expect(sessions.b[0].sendAudio).not.toHaveBeenCalled();
    expect(controller.getSnapshot().activeSide).toBe('a');expect(audio.capture).toBe(true);
    controller.release('a');await vi.advanceTimersByTimeAsync(250);expect(audio.capture).toBe(false);expect(sessions.a[0].endInput).toHaveBeenCalledOnce();controller.end();
  });
  it('buffers early output, disables capture before playback, and rejects playback leaking into sendAudio',async()=>{
    const {controller,audio,sessions,metrics}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    await vi.advanceTimersByTimeAsync(120);sessions.a[0].source({text:'السلام عليكم',language:'ar'});
    sessions.a[0].text({text:'Peace be upon you',language:'en'});sessions.a[0].audio(frame(.25));
    expect(audio.playCalls).toHaveLength(0);await vi.advanceTimersByTimeAsync(180);controller.release('a');
    await vi.advanceTimersByTimeAsync(250);
    expect(audio.playCalls).toHaveLength(1);expect(audio.playCalls[0].captureAtPlay).toBe(false);
    expect(controller.getSnapshot().speakingSide).toBe('b');audio.frameHandler(frame(.3));
    expect(sessions.a[0].sendAudio).toHaveBeenCalledTimes(1);
    expect(controller.getSnapshot().captions.a).toEqual({source:'السلام عليكم',translation:'Peace be upon you',sourceLanguage:'ar',translationLanguage:'en'});
    expect(controller.getSnapshot().captions.b).toEqual({source:'',translation:''});await settle(audio);
    expect(metrics[0]).toMatchObject({firstTranslatedCaptionMs:120,endToAudioMs:550,audioSecondsSent:.1,sourceLanguage:'ar',targetLanguage:'en',outcome:'completed'});controller.end();
  });
  it('supports mute, replay with the same gate, and caption clearing for the next speaker',async()=>{
    const {controller,audio,sessions,getCredentials}=make();await controller.start();controller.hold('a');
    audio.frameHandler(frame());sessions.a[0].source({text:'أهلا'});sessions.a[0].audio(frame());controller.release('a');await vi.advanceTimersByTimeAsync(250);await settle(audio);
    controller.setMuted(true);expect(audio.muted).toBe(true);controller.replay();
    expect(audio.capture).toBe(false);expect(audio.playCalls).toHaveLength(2);expect(getCredentials).toHaveBeenCalledTimes(2);
    await settle(audio);controller.setMuted(false);controller.hold('b');
    expect(controller.getSnapshot().captions).toEqual({a:{source:'',translation:''},b:{source:'',translation:''}});
    audio.frameHandler(frame());sessions.b[0].source({text:'Hello'});sessions.b[0].text({text:'مرحبا'});
    expect(controller.getSnapshot().captions.b).toEqual({source:'Hello',translation:'مرحبا',sourceLanguage:'en',translationLanguage:'ar'});controller.end();
  });
  it('pause discards queued output and resume gets fresh sessions, ignoring old callbacks',async()=>{
    const {controller,audio,sessions,getCredentials,metrics}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());sessions.a[0].audio(frame());
    controller.pause();expect(audio.capture).toBe(false);expect(controller.getSnapshot().phase).toBe('paused');
    expect(sessions.a[0].stop).toHaveBeenCalledOnce();expect(sessions.b[0].stop).toHaveBeenCalledOnce();expect(metrics[0].outcome).toBe('cancelled');
    sessions.a[0].source({text:'late'});sessions.a[0].audio(frame());expect(audio.playCalls).toHaveLength(0);
    await controller.resume();expect(getCredentials).toHaveBeenCalledTimes(2);expect(audio.initialize).toHaveBeenCalledTimes(2);
    controller.hold('b');sessions.a[0].source({text:'stale'});expect(controller.getSnapshot().captions.a.source).toBe('');controller.end();
    expect(audio.closed).toBe(true);expect(sessions.b[1].stop).toHaveBeenCalledOnce();
  });
  it('End during pending permission/initialization never starts provider sessions',async()=>{
    const {controller,audio,sessions,getCredentials}=make();let resolve!:()=>void;
    audio.initialize.mockImplementation(()=>new Promise<void>(done=>{resolve=done;}));
    const starting=controller.start();await Promise.resolve();controller.end();resolve();await starting;
    expect(audio.closed).toBe(true);expect(getCredentials).not.toHaveBeenCalled();expect(sessions.a).toHaveLength(0);expect(controller.getSnapshot().phase).toBe('ended');
  });
  it('records unavailable latency as null and releases pending state after no output',async()=>{
    const {controller,audio,metrics}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());controller.release('a');
    await vi.advanceTimersByTimeAsync(12001);expect(metrics[0]).toMatchObject({outcome:'no_output',firstTranslatedCaptionMs:null,endToAudioMs:null});
    expect(controller.getSnapshot()).toMatchObject({phase:'ready',error:'no_translation',micLive:false});controller.end();
  });
  it('measures voice latency from detected speech end, including a delayed button release',async()=>{
    const {controller,audio,sessions,metrics}=make();await controller.start();controller.hold('a');
    await vi.advanceTimersByTimeAsync(1000);audio.frameHandler(frame());
    await vi.advanceTimersByTimeAsync(200);sessions.a[0].source({text:'أهلا'});sessions.a[0].audio(frame());
    await vi.advanceTimersByTimeAsync(1800);controller.release('a');await settle(audio);
    expect(metrics[0]).toMatchObject({firstSourceCaptionMs:300,firstTranslatedCaptionMs:null,firstAudioReceivedMs:300,playbackOnsetMs:2350,endToAudioMs:2250});controller.end();
  });
  it('ignores provider events after the completed quiet boundary while no new turn exists',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].source({text:'أهلا'});sessions.a[0].audio(frame());controller.release('a');await settle(audio);
    sessions.a[0].source({text:'late text'});sessions.a[0].audio(frame());
    expect(audio.playCalls).toHaveLength(1);expect(controller.getSnapshot().captions.a.source).toBe('أهلا');controller.end();
  });
});

describe('deferred Gemini silence and turn cleanup',()=>{
  it.each([1,10])('credits only elapsed idle time across %s deferred zero frames and retains full replay',async parts=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame(.25));controller.release('a');await vi.advanceTimersByTimeAsync(250);audio.drainHandler();
    await vi.advanceTimersByTimeAsync(100);
    for(let index=0;index<parts;index++)sessions.a[0].audio({samples:new Float32Array(16000/parts),sampleRate:16000});
    const queuedSilence=audio.playCalls.slice(1).reduce((seconds,call)=>seconds+call.frame.samples.length/call.frame.sampleRate,0);
    expect(queuedSilence).toBeCloseTo(.9,8);
    // A single-LSB quiet tail is real output and must never receive silence credit.
    sessions.a[0].audio(frame(1/32768));expect(audio.playCalls.at(-1)!.frame.samples).toHaveLength(1600);
    expect(audio.playCalls.every(call=>!call.captureAtPlay)).toBe(true);
    sessions.a[0].done();audio.drainHandler();await vi.advanceTimersByTimeAsync(1150);
    const count=audio.playCalls.length;controller.replay();
    const replay=audio.playCalls.slice(count);
    expect(replay.slice(1,-1).reduce((seconds,call)=>seconds+call.frame.samples.length/call.frame.sampleRate,0)).toBeCloseTo(1,8);
    expect(replay.at(-1)!.frame.samples[0]).toBe(1/32768);controller.end();
  });
  it('does not queue a deferred zero run already covered by the drained playback gap',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame(.25));controller.release('a');await vi.advanceTimersByTimeAsync(250);audio.drainHandler();
    await vi.advanceTimersByTimeAsync(1500);
    for(let index=0;index<10;index++)sessions.a[0].audio(frame(0));
    expect(audio.playCalls).toHaveLength(1);
    sessions.a[0].audio(frame(-1/32768));expect(audio.playCalls).toHaveLength(2);
    expect(audio.playCalls[1].frame.samples[0]).toBe(-1/32768);
    sessions.a[0].done();audio.drainHandler();await vi.advanceTimersByTimeAsync(1150);
    const count=audio.playCalls.length;controller.replay();
    expect(audio.playCalls.slice(count+1,-1).reduce((samples,call)=>samples+call.frame.samples.length,0)).toBe(16000);controller.end();
  });
  it('retains full silence before release and while playback remains queued',async()=>{
    const {controller,audio,sessions}=make();await controller.start();controller.hold('a');audio.frameHandler(frame());
    sessions.a[0].audio(frame());await vi.advanceTimersByTimeAsync(1000);sessions.a[0].audio({samples:new Float32Array(16000),sampleRate:16000});
    expect(audio.playCalls).toHaveLength(0);controller.release('a');await vi.advanceTimersByTimeAsync(250);
    expect(audio.playCalls[1].frame.samples).toHaveLength(16000);
    await vi.advanceTimersByTimeAsync(1000);sessions.a[0].audio({samples:new Float32Array(16000),sampleRate:16000});
    expect(audio.playCalls[2].frame.samples).toHaveLength(16000);controller.end();
  });
  it.each(['completed','no_output','cancelled','paused','error','ambiguous'] as const)('finishes both provider turns before the %s completion leaves its state',async outcome=>{
    const {controller,audio,sessions}=make({mode:outcome==='ambiguous'?'auto':'hold'});await controller.start();
    if(outcome!=='ambiguous')controller.hold('a');
    if(outcome!=='cancelled')audio.frameHandler(frame());
    if(outcome==='completed'){
      sessions.a[0].audio(frame());controller.release('a');await vi.advanceTimersByTimeAsync(250);sessions.a[0].done();audio.drainHandler();await vi.advanceTimersByTimeAsync(350);
      expect(controller.getSnapshot().phase).toBe('ready'); // Hold needs only the echo tail.
    }else if(outcome==='no_output'){controller.release('a');await vi.advanceTimersByTimeAsync(12001);}
    else if(outcome==='cancelled')controller.release('a');
    else if(outcome==='paused')controller.pause();
    else if(outcome==='error')sessions.a[0].error('connection_lost');
    else {sessions.a[0].source({text:'مرحبا',language:'ar'});sessions.b[0].source({text:'hello',language:'en'});}
    expect(sessions.a[0].finishTurn).toHaveBeenCalledOnce();expect(sessions.b[0].finishTurn).toHaveBeenCalledOnce();controller.end();
  });
});

describe('observed Gemini stream integration',()=>{
  type Packet={setup?:unknown;realtimeInput?:{audio?:{data:string};audioStreamEnd?:boolean}};
  function setup(mode:ConversationSettings['mode'],failAudioSend?:number){
    const audio=new FakeAudio();
    const metrics:UtteranceMetric[]=[];
    const sockets={} as Record<Side,{receive:(value:unknown)=>void;sent:{packet:Packet;at:number;capture:boolean}[]}>;
    const controller=new ConversationController({settings:{provider:'gemini',a:'ar',b:'en',mode},audio,now:()=>Date.now(),onMetric:metric=>metrics.push(metric),
      getCredentials:async()=>({a:{token:'auth_tokens/a',target:'en',expiresAt:Date.now()+60000},b:{token:'auth_tokens/b',target:'ar',expiresAt:Date.now()+60000}}),
      createProvider:side=>{
        let handlers:Parameters<SocketTransport['connect']>[1]|undefined;
        const sent:{packet:Packet;at:number;capture:boolean}[]=[];
        let audioSends=0;
        const socket:SocketTransport={connect:async(_url,value)=>{handlers=value;},send:value=>{
          const packet=value as Packet;
          if(side==='a'&&packet.realtimeInput?.audio&&++audioSends===failAudioSend)throw new Error('fixture_send_failure');
          sent.push({packet,at:Date.now(),capture:audio.capture});
          if(packet.setup)handlers?.message({setupComplete:{}});
        },close:()=>{handlers=undefined;}};
        sockets[side]={sent,receive:value=>handlers?.message(value)};
        return new GeminiProvider(socket);
      }});
    return {controller,audio,sockets,metrics};
  }
  const output=(value:number)=>({serverContent:{modelTurn:{parts:[{inlineData:{data:encodePcm16(new Float32Array(2400).fill(value)),mimeType:'audio/pcm;rate=24000'}}]}}});
  it.each(['hold','auto'] as const)('ignores pre-voice %s output and preserves fresh speech, the complete input tail and quiet output',async mode=>{
    const f=setup(mode);await f.controller.start();if(mode==='hold')f.controller.hold('a');f.audio.frameHandler(frame(0));
    f.sockets.a.receive({serverContent:{inputTranscription:{text:'stale source',languageCode:'fr'},outputTranscription:{text:'stale translation'},turnComplete:true}});
    f.sockets.a.receive(output(1/32768));
    for(let index=0;index<40;index++)f.sockets.a.receive(output(0));
    await vi.advanceTimersByTimeAsync(10000);
    const onset=frame(.009),trigger=frame(.03);f.audio.frameHandler(onset);f.audio.frameHandler(trigger);
    if(mode==='hold'){f.controller.release('a');await vi.advanceTimersByTimeAsync(250);}
    else for(let index=0;index<6;index++){await vi.advanceTimersByTimeAsync(100);f.audio.frameHandler(frame(0));}
    const releasedAt=Date.now();expect(f.audio.playCalls).toHaveLength(0);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'translating',captions:{a:{source:'',translation:''}},fallback:null});
    await vi.advanceTimersByTimeAsync(1600);
    for(const side of mode==='auto'?['a','b'] as const:['a'] as const){
      const sent=f.sockets[side].sent;
      const input=sent.filter(item=>item.packet.realtimeInput?.audio&&item.at<=releasedAt);
      expect(input.some(item=>Math.abs(decodePcm16(item.packet.realtimeInput!.audio!.data,16000).samples[0]-.009)<1/32768)).toBe(true);
      const tail=sent.filter(item=>item.packet.realtimeInput?.audio&&item.at>releasedAt);
      expect(tail).toHaveLength(16);expect(sent.at(-1)!.packet).toEqual({realtimeInput:{audioStreamEnd:true}});
    }
    expect(f.controller.getSnapshot().phase).toBe('translating');expect(f.metrics).toHaveLength(0);
    f.sockets.a.receive({serverContent:{inputTranscription:{text:'مرحبا',languageCode:'ar'},outputTranscription:{text:'Hello',languageCode:'en'}}});
    f.sockets.a.receive(output(1/32768));
    expect(f.audio.playCalls).toHaveLength(1);expect(f.audio.playCalls[0].frame.samples[0]).toBe(1/32768);
    expect(f.audio.playCalls[0].captureAtPlay).toBe(false);
    f.sockets.a.receive({serverContent:{turnComplete:true}});f.audio.drainHandler();await vi.advanceTimersByTimeAsync(800);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',captions:{a:{source:'مرحبا',translation:'Hello'}}});
    expect(f.metrics[0].outcome).toBe('completed');f.controller.end();expect(vi.getTimerCount()).toBe(0);
  });
  it.each(['hold','auto'] as const)('gates %s capture through padded input and completes despite endless terminal zero packets',async mode=>{
    const f=setup(mode);await f.controller.start();if(mode==='hold')f.controller.hold('a');
    for(let index=0;index<15;index++){if(index)await vi.advanceTimersByTimeAsync(100);f.audio.frameHandler(frame());}
    if(mode==='hold'){f.controller.release('a');await vi.advanceTimersByTimeAsync(250);}
    else for(let index=0;index<6;index++){await vi.advanceTimersByTimeAsync(100);f.audio.frameHandler(frame(0));}
    const releasedAt=Date.now(),opened={...f.sockets};expect(f.audio.capture).toBe(false);
    await vi.advanceTimersByTimeAsync(3300-Date.now());
    f.sockets.a.receive({serverContent:{inputTranscription:{text:'مرحبا',languageCode:'ar'},outputTranscription:{text:'Hello',languageCode:'en'}}});
    f.sockets.a.receive(output(.25));expect(f.audio.playCalls).toHaveLength(1);expect(f.audio.playCalls[0].captureAtPlay).toBe(false);
    await vi.advanceTimersByTimeAsync(100);f.audio.drainHandler();
    for(let index=0;index<70;index++){await vi.advanceTimersByTimeAsync(100);f.sockets.a.receive(output(0));}
    expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',micLive:mode==='auto',error:null});
    expect(f.audio.playCalls).toHaveLength(1);expect(f.metrics).toHaveLength(1);
    expect(f.metrics[0]).toMatchObject({outcome:'completed',firstAudioReceivedMs:mode==='auto'?3400:3300,audioSecondsSent:mode==='auto'?7.4:3.1});
    for(const side of mode==='auto'?['a','b'] as const:['a'] as const){
      const end=opened[side].sent.find(item=>item.packet.realtimeInput?.audioStreamEnd)!;
      expect(end.at-releasedAt).toBe(1600);
      const tail=opened[side].sent.filter(item=>item.packet.realtimeInput?.audio&&item.at>releasedAt);
      expect(tail).toHaveLength(16);expect(tail.every(item=>!item.capture&&decodePcm16(item.packet.realtimeInput!.audio!.data,16000).samples.every(sample=>sample===0))).toBe(true);
      expect(tail.slice(1).every((item,index)=>item.at-tail[index].at===100)).toBe(true);
    }
    f.controller.end();expect(vi.getTimerCount()).toBe(0);
  });
  it('cancels a silent tap before synthetic padding and meters only padding actually sent before Pause',async()=>{
    const f=setup('hold');await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame(0));f.controller.release('a');
    const silentPackets=f.sockets.a.sent.length;await vi.advanceTimersByTimeAsync(2500);
    expect(f.sockets.a.sent).toHaveLength(silentPackets);expect(f.metrics[0]).toMatchObject({outcome:'cancelled',audioSecondsSent:0});
    f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(700);f.controller.pause();
    // Release tail250ms, then four100ms synthetic frames, then cancellation.
    expect(f.metrics[1]).toMatchObject({outcome:'cancelled',audioSecondsSent:.5});
    const pausedPackets=f.sockets.a.sent.length;await vi.advanceTimersByTimeAsync(2500);expect(f.sockets.a.sent).toHaveLength(pausedPackets);
    f.controller.end();expect(vi.getTimerCount()).toBe(0);
  });
  it.each([{mode:'hold',call:1},{mode:'auto',call:1},{mode:'auto',call:2}] as const)('handles a synchronous %s socket send failure without sending the other side or reopening capture',async({mode,call})=>{
    const f=setup(mode,call);await f.controller.start();if(mode==='hold')f.controller.hold('a');
    if(call===2){f.audio.frameHandler(frame());await vi.advanceTimersByTimeAsync(100);}
    expect(()=>f.audio.frameHandler(frame())).not.toThrow();
    expect(f.controller.getSnapshot()).toMatchObject({phase:'error',error:'connection_lost',micLive:false});
    expect(f.sockets.b.sent.filter(item=>item.packet.realtimeInput?.audio)).toHaveLength(call-1);
    expect(f.metrics).toHaveLength(1);expect(f.metrics[0].outcome).toBe('error');
    await vi.advanceTimersByTimeAsync(3000);expect(f.controller.getSnapshot().phase).toBe('error');
    expect(f.audio.playCalls).toHaveLength(0);f.controller.end();expect(vi.getTimerCount()).toBe(0);
  });
});

describe('automatic turns and direction confidence',()=>{
  it('retains quiet onset consonants and the complete trigger frame in both Auto streams',async()=>{
    const {controller,audio,sessions}=make({mode:'auto'});await controller.start();
    const idle=frame(0),onset=frame(.009),trigger=frame(.03);
    audio.frameHandler(idle);audio.frameHandler(onset);
    expect(sessions.a[0].sendAudio).not.toHaveBeenCalled();
    audio.frameHandler(trigger);
    for(const side of ['a','b'] as const){
      expect(sessions[side][0].sendAudio.mock.calls.map(call=>call[0])).toEqual([idle,onset,trigger]);
      expect(sessions[side][0].sendAudio.mock.calls[1][0].samples).toBe(onset.samples);
    }
    expect(controller.getSnapshot().phase).toBe('listening');controller.end();
  });
  it('uses provider language codes, counts both streams, buffers until VAD end, and gates playback',async()=>{
    const {controller,audio,sessions,metrics}=make({mode:'auto'});await controller.start();expect(audio.capture).toBe(true);
    audio.frameHandler(frame());expect(sessions.a[0].sendAudio).toHaveBeenCalledOnce();expect(sessions.b[0].sendAudio).toHaveBeenCalledOnce();
    sessions.b[0].source({text:'مرحبا',language:'ar'});sessions.b[0].audio(frame(.9));
    sessions.a[0].source({text:'مرحبا',language:'ar'});sessions.a[0].audio(frame(.25));
    expect(audio.playCalls).toHaveLength(0);
    for(let index=0;index<6;index++){await vi.advanceTimersByTimeAsync(100);audio.frameHandler(frame(0));}
    expect(audio.capture).toBe(false);expect(audio.playCalls).toHaveLength(1);expect(audio.playCalls[0].frame.samples[0]).toBe(.25);
    audio.frameHandler(frame());expect(sessions.a[0].sendAudio).toHaveBeenCalledTimes(7);
    await settle(audio);expect(metrics[0]).toMatchObject({mode:'auto',audioSecondsSent:1.4,sourceLanguage:'ar',endToAudioMs:600,outcome:'completed'});
    expect(audio.capture).toBe(true);controller.end();
  });
  it('never plays an unresolved direction and offers hold fallback after timeout',async()=>{
    const {controller,audio,sessions,metrics}=make({mode:'auto'});await controller.start();audio.frameHandler(frame());
    sessions.a[0].audio(frame());sessions.b[0].audio(frame());
    for(let index=0;index<6;index++){await vi.advanceTimersByTimeAsync(100);audio.frameHandler(frame(0));}
    await vi.advanceTimersByTimeAsync(12000);expect(audio.playCalls).toHaveLength(0);expect(audio.capture).toBe(false);
    expect(controller.getSnapshot().fallback).toBe('ambiguous_direction');expect(metrics[0].outcome).toBe('ambiguous');
    await controller.setMode('hold');expect(controller.getSnapshot().fallback).toBeNull();controller.hold('a');expect(audio.capture).toBe(true);controller.end();
  });
  it('rejects conflicting source language metadata without playing either candidate',async()=>{
    const {controller,audio,sessions}=make({mode:'auto'});await controller.start();audio.frameHandler(frame());
    sessions.a[0].source({text:'مرحبا',language:'ar'});sessions.a[0].audio(frame());sessions.b[0].source({text:'hello',language:'en'});
    expect(audio.playCalls).toHaveLength(0);expect(audio.capture).toBe(false);expect(controller.getSnapshot().fallback).toBe('ambiguous_direction');controller.end();
  });
  it('rejects a known out-of-pair language rather than inferring English from Latin letters',async()=>{
    const {controller,audio,sessions}=make({mode:'auto'});await controller.start();audio.frameHandler(frame());
    sessions.a[0].source({text:'Guten Morgen',language:'de'});expect(audio.playCalls).toHaveLength(0);
    expect(controller.getSnapshot().fallback).toBe('ambiguous_direction');expect(audio.capture).toBe(false);controller.end();
  });
  it('proactively requests hold for unsupported OpenAI same-script detection',async()=>{
    const {controller,audio,sessions}=make({provider:'openai',a:'en',b:'fr',mode:'auto'});await controller.start();
    expect(controller.getSnapshot().fallback).toBe('ambiguous_direction');expect(audio.capture).toBe(false);audio.frameHandler(frame());
    expect(sessions.a[0].sendAudio).not.toHaveBeenCalled();controller.end();
  });
  it('allows distinct-script OpenAI direction detection without pretending Latin languages are distinguishable',async()=>{
    const {controller,audio,sessions}=make({provider:'openai',a:'en',b:'zh',mode:'auto'});await controller.start();audio.frameHandler(frame());
    sessions.b[0].source({text:'你好'});sessions.b[0].audio(frame());
    for(let index=0;index<6;index++){await vi.advanceTimersByTimeAsync(100);audio.frameHandler(frame(0));}
    expect(controller.getSnapshot().activeSide).toBe('b');expect(controller.getSnapshot().speakingSide).toBe('a');expect(audio.playCalls).toHaveLength(1);controller.end();
  });
  it('surfaces a lost connection, gates mic and blocks late packets',async()=>{
    const {controller,audio,sessions}=make({mode:'auto'});await controller.start();audio.frameHandler(frame());sessions.a[0].error('connection_lost');
    expect(controller.getSnapshot()).toMatchObject({phase:'error',micLive:false,error:'connection_lost'});sessions.a[0].audio(frame());
    expect(audio.playCalls).toHaveLength(0);expect(sessions.b[0].stop).toHaveBeenCalledOnce();expect(audio.closed).toBe(true);controller.end();
  });
});


describe('unattended session cost guards',()=>{
  async function autoTurn(f:ReturnType<typeof make>, output:'none'|'audio'|'text'='none', known=true) {
    f.audio.frameHandler(frame());
    if(known)f.sessions.a.at(-1)!.source({text:'noise',language:'ar'});
    if(output==='audio')f.sessions.a.at(-1)!.audio(frame());
    if(output==='text')f.sessions.a.at(-1)!.text({text:'translation'});
    await vi.advanceTimersByTimeAsync(600);f.audio.frameHandler(frame(0));
    if(output==='audio'){f.sessions.a.at(-1)!.done();f.audio.drainHandler();await vi.advanceTimersByTimeAsync(1150);}
    else await vi.advanceTimersByTimeAsync(12000);
  }
  it.each(['hold','auto'] as const)('pauses %s after ten minutes without touch even while turns keep firing',async mode=>{
    const f=make({mode});await f.controller.start();
    for(let index=0;index<10;index++){
      const start=Date.now();
      if(mode==='auto')await autoTurn(f,'audio');
      else {f.controller.hold('a');f.audio.frameHandler(frame());f.sessions.a[0].audio(frame());f.controller.release('a');await settle(f.audio);}
      await vi.advanceTimersByTimeAsync(59999-(Date.now()-start));
    }
    expect(f.controller.getSnapshot().phase).toBe('ready');
    // A new VAD/hold turn cannot extend the independent touch deadline.
    if(mode==='hold')f.controller.hold('a');f.audio.frameHandler(frame());
    await vi.advanceTimersByTimeAsync(10);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'paused',error:'idle',micLive:false});
    expect(f.sessions.a[0].stop).toHaveBeenCalledOnce();expect(f.sessions.b[0].stop).toHaveBeenCalledOnce();
    const calls=f.getCredentials.mock.calls.length;await vi.advanceTimersByTimeAsync(600000);expect(f.getCredentials).toHaveBeenCalledTimes(calls);
    await f.controller.resume();expect(f.controller.getSnapshot().phase).toBe('ready');expect(f.getCredentials).toHaveBeenCalledTimes(calls+1);
    f.controller.end();expect(vi.getTimerCount()).toBe(0);
  });
  it('only explicit interaction extends the touch deadline and cannot resume a paused session',async()=>{
    const f=make({mode:'auto'});await f.controller.start();
    for(let index=0;index<9;index++){await autoTurn(f,'audio');await vi.advanceTimersByTimeAsync(58000);}
    f.controller.recordInteraction();const touched=Date.now();
    while(Date.now()<touched+599999){await autoTurn(f,'audio');await vi.advanceTimersByTimeAsync(Math.min(58000,touched+599999-Date.now()));}
    expect(f.controller.getSnapshot().phase).toBe('ready');
    await vi.advanceTimersByTimeAsync(1);expect(f.controller.getSnapshot()).toMatchObject({phase:'paused',error:'idle'});
    f.controller.recordInteraction();await vi.advanceTimersByTimeAsync(600000);
    expect(f.getCredentials).toHaveBeenCalledTimes(1);expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
  it.each([true,false])('pauses on exactly five empty Auto turns (known direction: %s)',async known=>{
    const f=make({mode:'auto'});await f.controller.start();
    for(let index=0;index<4;index++){await autoTurn(f,'none',known);expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',micLive:true,error:null});}
    await autoTurn(f,'none',known);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'paused',micLive:false,error:'idle'});
    expect(f.metrics).toHaveLength(5);expect(f.metrics.every(metric=>metric.outcome==='no_output')).toBe(true);
    expect(f.sessions.a[0].stop).toHaveBeenCalledOnce();
    await f.controller.resume();await autoTurn(f,'none',known);expect(f.controller.getSnapshot().phase).toBe('ready');f.controller.end();
  });
  it('translated output breaks the empty-turn streak, including muted audio',async()=>{
    const f=make({mode:'auto'});await f.controller.start();f.controller.setMuted(true);
    for(let index=0;index<4;index++)await autoTurn(f);
    await autoTurn(f,'audio');
    for(let index=0;index<4;index++){await autoTurn(f);expect(f.controller.getSnapshot().phase).toBe('ready');}
    await autoTurn(f);expect(f.controller.getSnapshot().phase).toBe('paused');f.controller.end();
  });
  it.each(['audio','text'] as const)('preserves the ambiguity fallback when an unresolved turn contains translated %s',async output=>{
    const f=make({mode:'auto'});await f.controller.start();
    for(let index=0;index<4;index++)await autoTurn(f);
    await autoTurn(f,output,false);await vi.advanceTimersByTimeAsync(12000);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',fallback:'ambiguous_direction',error:null,micLive:false});
    expect(f.audio.playCalls).toHaveLength(0);f.controller.end();
  });
  it('translated text counts as output, while retaining the existing missing-audio fallback',async()=>{
    const f=make({mode:'auto'});await f.controller.start();
    for(let index=0;index<4;index++)await autoTurn(f);
    await autoTurn(f,'text');expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',fallback:'no_translation'});f.controller.end();
  });
  it('does not apply the five-empty-turn guard to Hold mode and clears timers on failure',async()=>{
    const f=make();await f.controller.start();
    for(let index=0;index<5;index++){f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(12500);}
    expect(f.controller.getSnapshot().phase).toBe('ready');f.sessions.a.at(-1)!.error('connection_lost');
    expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
});


describe('microphone release and user-gesture reacquisition',()=>{
  it('releases the microphone on Pause and starts unlock and reacquisition synchronously on Resume',async()=>{
    const f=make();await f.controller.start();f.controller.pause();expect(f.audio.releaseMicrophone).toHaveBeenCalledOnce();
    let unlocked!:()=>void;f.audio.unlock.mockImplementationOnce(()=>new Promise(resolve=>{unlocked=resolve;}));
    const resuming=f.controller.resume();expect(f.audio.unlock).toHaveBeenCalledTimes(2);expect(f.audio.initialize).toHaveBeenCalledTimes(2);
    expect(f.getCredentials).toHaveBeenCalledTimes(1);unlocked();await resuming;expect(f.getCredentials).toHaveBeenCalledTimes(2);f.controller.end();
  });
  it('does not mint sessions when microphone reacquisition is denied',async()=>{
    const f=make();await f.controller.start();f.controller.pause();f.audio.initialize.mockRejectedValueOnce(new Error('mic_denied'));
    await f.controller.resume();expect(f.getCredentials).toHaveBeenCalledTimes(1);expect(f.controller.getSnapshot()).toMatchObject({phase:'error',error:'mic_denied',micLive:false});expect(f.audio.closed).toBe(true);f.controller.end();
  });
  it('ignores an old initialization completion after Pause/Resume and End during a new permission prompt',async()=>{
    const f=make();let initial!:()=>void;f.audio.initialize.mockImplementationOnce(()=>new Promise(resolve=>{initial=resolve;}));
    const first=f.controller.start();f.controller.pause();await f.controller.resume();initial();await first;
    expect(f.getCredentials).toHaveBeenCalledTimes(1);expect(f.controller.getSnapshot().phase).toBe('ready');
    f.controller.pause();let permission!:()=>void;f.audio.initialize.mockImplementationOnce(()=>new Promise(resolve=>{permission=resolve;}));
    const pending=f.controller.resume();f.controller.end();permission();await pending;
    expect(f.getCredentials).toHaveBeenCalledTimes(1);expect(f.controller.getSnapshot().phase).toBe('ended');
  });
});

describe('pending first partial worklet packet',()=>{
  const spoken=()=>Float32Array.from({length:1280},(_value,index)=>Math.sin(index*2*Math.PI*440/16000)*.2);
  it('production flush emits the exact pending 80ms voiced samples',async()=>{
    const f=make(),worklet=pendingWorklet(f.audio),samples=spoken();await f.controller.start();f.controller.hold('a');worklet.feed(samples);
    expect(f.sessions.a[0].sendAudio).not.toHaveBeenCalled();await worklet.flush();
    expect(f.sessions.a[0].sendAudio).toHaveBeenCalledOnce();expect(f.sessions.a[0].sendAudio.mock.calls[0][0].samples).toEqual(samples);f.controller.end();
  });
  it.each(['fresh','replacement'] as const)('retains a %s spoken tap whose first voice exists only in the pending partial packet',async kind=>{
    const f=make(),worklet=pendingWorklet(f.audio);await f.controller.start();
    if(kind==='replacement'){
      f.controller.hold('a');worklet.feed(frame().samples);f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    }
    f.controller.hold('a');const samples=spoken();worklet.feed(samples);const old=f.sessions.a.at(-1)!;
    const sentBefore=old.sendAudio.mock.calls.length;f.controller.release('a');await vi.advanceTimersByTimeAsync(0);
    const current=f.sessions.a.at(-1)!;
    expect(current.sendAudio.mock.calls.length-(current===old?sentBefore:0)).toBe(1);
    expect(current.sendAudio.mock.lastCall![0].samples).toEqual(samples);
    expect(f.getCredentials).toHaveBeenCalledTimes(kind==='replacement'?2:1);
    await vi.advanceTimersByTimeAsync(249);expect(f.audio.capture).toBe(true);expect(current.endInput).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);expect(f.audio.capture).toBe(false);expect(current.endInput).toHaveBeenCalledOnce();f.controller.end();
  });
  it('cancels true partial silence without provider input, padding or a replacement mint',async()=>{
    const f=make(),worklet=pendingWorklet(f.audio);await f.controller.start();
    f.controller.hold('a');worklet.feed(frame().samples);f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    f.controller.hold('a');worklet.feed(new Float32Array(1280));f.controller.release('a');await vi.advanceTimersByTimeAsync(0);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'ready',micLive:false,error:null});expect(f.getCredentials).toHaveBeenCalledOnce();expect(f.sessions.a).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(250);expect(f.sessions.a[0].sendAudio).toHaveBeenCalledOnce();expect(f.sessions.a[0].endInput).toHaveBeenCalledOnce();f.controller.end();
  });
});

describe('pending first flush races',()=>{
  it('deduplicates release and keeps the 250ms deadline measured from the press release',async()=>{
    const f=make();let acknowledge!:()=>void;
    const flush=vi.fn().mockImplementationOnce(()=>new Promise<void>(resolve=>{acknowledge=resolve;})).mockResolvedValue(undefined);
    (f.audio as ConversationAudio).flushCapture=flush;await f.controller.start();f.controller.hold('a');f.controller.release('a');f.controller.release('a');
    expect(flush).toHaveBeenCalledOnce();await vi.advanceTimersByTimeAsync(100);f.audio.frameHandler({samples:new Float32Array(1280).fill(.1),sampleRate:16000});acknowledge();await vi.advanceTimersByTimeAsync(0);
    f.controller.release('a');expect(flush).toHaveBeenCalledOnce();await vi.advanceTimersByTimeAsync(149);expect(f.audio.capture).toBe(true);
    await vi.advanceTimersByTimeAsync(1);expect(f.audio.capture).toBe(false);expect(flush).toHaveBeenCalledTimes(2);expect(f.sessions.a[0].endInput).toHaveBeenCalledOnce();f.controller.end();
  });
  it('buffers the first partial onset and subsequent tail in exact order during replacement setup',async()=>{
    const f=make(),worklet=pendingWorklet(f.audio);await f.controller.start();f.controller.hold('a');worklet.feed(frame().samples);f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
    let grant!:(value:Record<Side,SessionCredential>)=>void;
    f.getCredentials.mockImplementationOnce(()=>new Promise(resolve=>{grant=resolve;}));f.controller.hold('a');
    const onset=new Float32Array(1280).fill(.12),middle=new Float32Array(1600).fill(.2),tail=new Float32Array(640).fill(.04);
    worklet.feed(onset);f.controller.release('a');await vi.advanceTimersByTimeAsync(0);worklet.feed(middle);worklet.feed(tail);
    await vi.advanceTimersByTimeAsync(250);expect(f.audio.capture).toBe(false);expect(f.sessions.a).toHaveLength(1);expect(f.getCredentials).toHaveBeenCalledTimes(2);
    grant({a:{token:'new',target:'en',expiresAt:999999},b:{token:'unused',target:'ar',expiresAt:999999}});await vi.advanceTimersByTimeAsync(0);
    expect(f.sessions.a[1].sendAudio.mock.calls.map(call=>call[0].samples)).toEqual([onset,middle,tail]);expect(f.sessions.a[1].endInput).toHaveBeenCalledOnce();f.controller.end();
  });
  it.each(['end','pause'] as const)('cannot revive capture or input when an early flush resolves after %s',async action=>{
    const f=make();let acknowledge!:()=>void;
    const flush=vi.fn(()=>new Promise<void>(resolve=>{acknowledge=resolve;}));(f.audio as ConversationAudio).flushCapture=flush;
    await f.controller.start();f.controller.hold('a');f.controller.release('a');f.controller[action]();acknowledge();await vi.advanceTimersByTimeAsync(1000);
    expect(f.controller.getSnapshot()).toMatchObject({phase:action==='end'?'ended':'paused',micLive:false,error:null});expect(f.sessions.a[0].endInput).not.toHaveBeenCalled();expect(flush).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
  it.each(['resolve','reject'] as const)('ignores a previous flush %s after resume without touching the new release timer',async completion=>{
    const f=make();let acknowledge!:()=>void,reject!:(error:Error)=>void;
    const flush=vi.fn().mockImplementationOnce(()=>new Promise<void>((resolve,fail)=>{acknowledge=resolve;reject=fail;})).mockResolvedValue(undefined);
    (f.audio as ConversationAudio).flushCapture=flush;await f.controller.start();f.controller.hold('a');f.controller.release('a');f.controller.pause();await f.controller.resume();
    f.controller.hold('b');f.audio.frameHandler(frame());f.controller.release('b');await vi.advanceTimersByTimeAsync(100);
    if(completion==='resolve')acknowledge();else reject(new Error('old_flush_failed'));await vi.advanceTimersByTimeAsync(0);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'listening',activeSide:'b',micLive:true,error:null});await vi.advanceTimersByTimeAsync(150);
    expect(f.sessions.b[1].endInput).toHaveBeenCalledOnce();expect(f.audio.capture).toBe(false);f.controller.end();
  });
  it.each(['throw','reject'] as const)('fails closed when the current first flush %s fails',async failure=>{
    const f=make();const flush=vi.fn(()=>{if(failure==='throw')throw new Error('flush_failed');return Promise.reject(new Error('flush_failed'));});
    (f.audio as ConversationAudio).flushCapture=flush;await f.controller.start();f.controller.hold('a');f.controller.release('a');await vi.advanceTimersByTimeAsync(0);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'error',micLive:false,error:'audio_processing_failed'});expect(f.sessions.a[0].sendAudio).not.toHaveBeenCalled();expect(f.sessions.a[0].endInput).not.toHaveBeenCalled();expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
  it('does not schedule a release tail after a synchronous provider error during the first flush',async()=>{
    const f=make(),worklet=pendingWorklet(f.audio);await f.controller.start();f.controller.hold('a');
    f.sessions.a[0].sendAudio.mockImplementation(()=>f.sessions.a[0].error('connection_lost'));worklet.feed(new Float32Array(1280).fill(.1));f.controller.release('a');await vi.advanceTimersByTimeAsync(1000);
    expect(f.controller.getSnapshot()).toMatchObject({phase:'error',micLive:false,error:'connection_lost'});expect(f.sessions.a[0].endInput).not.toHaveBeenCalled();expect(worklet.flush).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);f.controller.end();
  });
});

it('a stale tail-flush callback cannot detach the next turn release timer from Pause cleanup',async()=>{
  const f=make();let acknowledge!:()=>void;
  const flush=vi.fn().mockImplementationOnce(()=>new Promise<void>(resolve=>{acknowledge=resolve;})).mockResolvedValue(undefined);
  (f.audio as ConversationAudio).flushCapture=flush;await f.controller.start();f.controller.hold('a');f.audio.frameHandler(frame());f.controller.release('a');await vi.advanceTimersByTimeAsync(250);
  f.controller.pause();await f.controller.resume();f.controller.hold('b');f.audio.frameHandler(frame());f.controller.release('b');acknowledge();await vi.advanceTimersByTimeAsync(0);
  f.controller.pause();expect(vi.getTimerCount()).toBe(0);await vi.advanceTimersByTimeAsync(1000);expect(flush).toHaveBeenCalledOnce();expect(f.controller.getSnapshot().phase).toBe('paused');f.controller.end();
});

it.each([[undefined,600],[{autoQuietMs:1200,tapQuietMs:2500,tapUnfinishedMs:4000},1200]] as const)('ends an Auto turn after the chosen quiet time (%j)',async(tuning,quiet)=>{
  const f=make({mode:'auto'},undefined,tuning);await f.controller.start();
  f.audio.frameHandler(frame());
  await vi.advanceTimersByTimeAsync(quiet-100);f.audio.frameHandler(frame(0));
  expect(f.sessions.a[0].endInput).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(100);f.audio.frameHandler(frame(0));
  expect(f.sessions.a[0].endInput).toHaveBeenCalledOnce();
  f.controller.end();
});

it('a chosen tap wait ends a tapped turn at that time and not before',async()=>{
  const f=make({},undefined,{autoQuietMs:600,tapQuietMs:1000,tapUnfinishedMs:0});await f.controller.start();
  f.controller.hold('a');f.audio.frameHandler(frame());
  f.sessions.a[0].source({text:'I need the gate and',language:'en'});
  for(let time=100;time<1000;time+=100){await vi.advanceTimersByTimeAsync(100);f.audio.frameHandler(frame(0));expect(f.controller.tapRelease('a',f.controller.getSnapshot().turnId)).toBeNull();}
  await vi.advanceTimersByTimeAsync(100);f.audio.frameHandler(frame(0));
  expect(f.controller.tapRelease('a',f.controller.getSnapshot().turnId)).toBe('speech');
  f.controller.end();
});
