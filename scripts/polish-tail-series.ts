import { appendFile, mkdir } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mintCredentials } from '../src/server/session';
import { GeminiProvider } from '../src/providers/gemini';
import { decodePcm16, encodePcm16 } from '../src/providers/pcm';
import type { AudioFrame, SocketTransport } from '../src/providers/types';
import { acquireTaskLease, type TaskLease } from './live-budget';
import { NodeSocketTransport } from './node-socket';
import { sanitizeError, type SafeError, type Speech } from './live-check-runner';
import { applyPolishTailSetup, beginPolishTailInput, endPolishTailInput, parsePolishTail, polishSpeechFacts, readPolishTailSpeech, type PolishSample, type PolishTail } from './polish-tail';

type ObjectValue=Record<string,unknown>;
const object=(value:unknown):ObjectValue|undefined=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as ObjectValue:undefined;
const wait=(milliseconds:number)=>new Promise<void>(resolve=>setTimeout(resolve,milliseconds));
const sequence: readonly PolishSample[]=['short','five','short','five','short','five'];
type Facts=ReturnType<typeof polishSpeechFacts>;
export type TailTurn={run:number;sample:PolishSample;repetition:number;status:'running'|'passed'|'failed';sourceTranscript:boolean;translatedTranscript:boolean;sourceCharacters:number;translatedCharacters:number;sourceCodes:string[];translatedCodes:string[];codesMatch:boolean;nonSilentFrames:number;deliveredFrames:number;deliveredAudioMs:number;nonzeroFrames:number;syntheticAudioMs:number;endSignal:string;facts:Facts;firstAudioAfterSpeechMs:number|null;firstAudioAfterInputEndMs:number|null;quietObservedMs:number;playbackDrainRemainingMs:number;errors:SafeError[]};
export type TailSeriesReport={mode:'fixture'|'live';startedAt:string;tail:PolishTail;taskSession?:number;setupAccepted:boolean;configurationMatches:boolean;instructionSha256:string|null;turns:TailTurn[];status:'passed'|'failed';errors:SafeError[];budget?:ReturnType<TaskLease['status']>};
export type TailSeriesOptions={tail:PolishTail;fixture:boolean;key:string;fetcher:typeof fetch;socketFactory:()=>SocketTransport;speech:(sample:PolishSample)=>Speech;taskLease?:TaskLease;timings?:Partial<{setup:number;pace:number;quiet:number;drain:number;gap:number}>};

function canonical(value:unknown):string {
  if(Array.isArray(value))return `[${value.map(canonical).join(',')}]`;
  const record=object(value);if(record)return `{${Object.keys(record).sort().map(key=>`${JSON.stringify(key)}:${canonical(record[key])}`).join(',')}}`;
  return JSON.stringify(value);
}
function wireAudio(event:ObjectValue):AudioFrame[]{
  const parts=object(object(event.serverContent)?.modelTurn)?.parts;
  if(!Array.isArray(parts))return [];
  const result:AudioFrame[]=[];
  for(const part of parts){
    const inline=object(object(part)?.inlineData);if(typeof inline?.data!=='string')continue;
    const mime=typeof inline.mimeType==='string'?inline.mimeType:'audio/pcm;rate=24000';
    if(mime.startsWith('audio/pcm'))result.push(decodePcm16(inline.data,Number(/rate=(\d+)/.exec(mime)?.[1]??24000)));
  }
  return result;
}

/** Six bounded turns on one provider session; no reconnect or retry path. */
export async function runTailSeries(options:TailSeriesOptions):Promise<TailSeriesReport>{
  const tail=parsePolishTail(options.tail);
  if(!options.fixture&&!options.taskLease)throw new Error('task_budget_required');
  const timing={setup:15000,pace:100,quiet:6000,drain:20000,gap:1000,...options.timings};
  const report:TailSeriesReport={mode:options.fixture?'fixture':'live',startedAt:new Date().toISOString(),tail,setupAccepted:false,configurationMatches:false,instructionSha256:null,turns:[],status:'failed',errors:[]};
  const secrets=[options.key];
  let tokenSetup:ObjectValue|undefined;
  let active:TailTurn|undefined;
  let lastActivity=0,playbackReadyAt=0,firstNonSilentAt:number|undefined,inputEndAt:number|undefined,voicedEndAt:number|undefined;
  let terminal=false,betweenTurns=false,inputStarted=false;
  let provider:GeminiProvider|undefined;
  let socket:SocketTransport|undefined;
  const error=(value:unknown,stage:string)=>{
    const safe=sanitizeError(value,stage,secrets);
    report.errors.push(safe);active?.errors.push(safe);terminal=true;
  };
  const addCode=(codes:string[],value:unknown)=>{if(typeof value==='string'&&/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8}){0,3}$/.test(value)&&!secrets.includes(value)&&!codes.includes(value))codes.push(value);};
  try{
    // Preflight every fixed local fixture before consuming a budget unit.
    const samples={short:options.speech('short'),five:options.speech('five')};
    for(const sample of Object.values(samples))if(sample.sample.spokenLanguage!=='en'||sample.sample.fallback||polishSpeechFacts(sample.frame).lastSpeechOffsetMs===null)throw new Error('sample_invalid');
    if(!options.fixture)report.taskSession=options.taskLease!.reserve(`polish-tail-series/${tail}`);
    const observingFetch:typeof fetch=async(url,init)=>{
      const body=JSON.parse(String(init?.body)) as ObjectValue;
      const setup=object(body.bidiGenerateContentSetup);if(!setup)throw new Error('invalid_request');
      tokenSetup=applyPolishTailSetup(setup,tail);
      const instruction=object(tokenSetup.systemInstruction);
      report.instructionSha256=instruction?createHash('sha256').update(canonical(instruction)).digest('hex'):null;
      return options.fetcher(url,{...init,body:JSON.stringify({...body,bidiGenerateContentSetup:tokenSetup})});
    };
    const [credential]=await mintCredentials('gemini',['ar'],options.key,observingFetch);
    secrets.push(credential.token);
    socket=options.socketFactory();
    const observed:SocketTransport={
      connect:(url,handlers,transportOptions)=>socket!.connect(url,{
        error:code=>{error(new Error(code),'socket');handlers.error(code);},
        message:value=>{
          const event=typeof value==='string'?object(JSON.parse(value)):object(value);if(!event){error(new Error('invalid_message'),'socket');return;}
          if(event.error){error(event,'provider');return;}
          if('setupComplete' in event)report.setupAccepted=true;
          const content=object(event.serverContent);
          const input=object(content?.inputTranscription),output=object(content?.outputTranscription);
          const hasText=(typeof input?.text==='string'&&input.text.length>0)||(typeof output?.text==='string'&&output.text.length>0);
          let hasNonzero=false;
          for(const frame of wireAudio(event)){
            let energy=0,nonzero=false;
            for(const sample of frame.samples){energy+=sample*sample;if(sample!==0)nonzero=true;}
            if(nonzero){hasNonzero=true;if(active&&inputStarted)active.nonzeroFrames++;}
            if(active&&inputStarted&&frame.samples.length&&Math.sqrt(energy/frame.samples.length)>.001){active.nonSilentFrames++;firstNonSilentAt??=Date.now();}
          }
          if(hasText||hasNonzero){
            lastActivity=Date.now();
            if(betweenTurns||(active&&!inputStarted)){error(new Error('late_output_between_turns'),'attribution');return;}
          }
          if(active){addCode(active.sourceCodes,input?.languageCode);addCode(active.translatedCodes,output?.languageCode);}
          handlers.message(event);
        },
      },transportOptions),
      send:value=>{
        const event=object(value),setup=object(event?.setup);
        if(setup){const transformed=applyPolishTailSetup(setup,tail);report.configurationMatches=canonical(transformed)===canonical(tokenSetup);if(!report.configurationMatches)throw new Error('configuration_mismatch');socket!.send({setup:transformed});}
        else socket!.send(value);
      },close:()=>socket!.close(),
    };
    provider=new GeminiProvider(observed,timing.setup);
    provider.onSourceText(event=>{if(active){active.sourceTranscript=true;active.sourceCharacters+=event.text.length;}});
    provider.onTranslatedText(event=>{if(active){active.translatedTranscript=true;active.translatedCharacters+=event.text.length;}});
    provider.onTranslatedAudio(frame=>{if(active){active.deliveredFrames++;const duration=frame.samples.length/frame.sampleRate*1000;active.deliveredAudioMs+=duration;playbackReadyAt=Math.max(Date.now(),playbackReadyAt)+duration;}});
    provider.onError(code=>error(new Error(code),'provider'));
    await provider.start(credential);
    if(!report.setupAccepted||!report.configurationMatches||terminal)throw new Error('setup_timeout');
    for(let index=0;index<sequence.length&&!terminal;index++){
      const sample=sequence[index],frame=samples[sample].frame,facts=polishSpeechFacts(frame);
      active={run:index+1,sample,repetition:Math.floor(index/2)+1,status:'running',sourceTranscript:false,translatedTranscript:false,sourceCharacters:0,translatedCharacters:0,sourceCodes:[],translatedCodes:[],codesMatch:false,nonSilentFrames:0,deliveredFrames:0,deliveredAudioMs:0,nonzeroFrames:0,syntheticAudioMs:0,endSignal:'not_sent',facts,firstAudioAfterSpeechMs:null,firstAudioAfterInputEndMs:null,quietObservedMs:0,playbackDrainRemainingMs:0,errors:[]};
      report.turns.push(active);firstNonSilentAt=undefined;inputEndAt=undefined;voicedEndAt=undefined;lastActivity=Date.now();playbackReadyAt=Date.now();betweenTurns=false;inputStarted=false;
      beginPolishTailInput(tail,value=>observed.send(value),()=>terminal);
      const chunkSize=Math.round(frame.sampleRate/10);
      for(let offset=0;offset<frame.samples.length&&!terminal;offset+=chunkSize){
        const end=Math.min(offset+chunkSize,frame.samples.length),startMs=offset/frame.sampleRate*1000,endMs=end/frame.sampleRate*1000;
        if(facts.lastSpeechOffsetMs!==null&&facts.lastSpeechOffsetMs>startMs&&facts.lastSpeechOffsetMs<=endMs)voicedEndAt=Date.now()+facts.lastSpeechOffsetMs-startMs;
        inputStarted=true;provider.sendAudio({sampleRate:frame.sampleRate,samples:frame.samples.subarray(offset,end)});
        await wait(timing.pace);
      }
      inputEndAt=Date.now();
      const flushed=await endPolishTailInput(tail,{send:value=>observed.send(value),wait:milliseconds=>wait(options.fixture?Math.min(milliseconds,timing.pace):milliseconds),isCancelled:()=>terminal});
      active.syntheticAudioMs=flushed.syntheticAudioMs;active.endSignal=flushed.ended?flushed.endSignal:'not_sent';
      const drainDeadline=Date.now()+timing.drain;
      while(!terminal&&Date.now()<drainDeadline){
        active.quietObservedMs=Date.now()-lastActivity;
        active.playbackDrainRemainingMs=Math.max(0,playbackReadyAt-Date.now());
        if(active.sourceTranscript&&active.translatedTranscript&&active.nonSilentFrames>0&&active.deliveredFrames>0&&active.quietObservedMs>=timing.quiet&&active.playbackDrainRemainingMs===0)break;
        await wait(20);
      }
      active.codesMatch=active.sourceCodes.length>0&&active.translatedCodes.length>0&&active.sourceCodes.every(code=>code.toLowerCase().split('-')[0]==='en')&&active.translatedCodes.every(code=>code.toLowerCase().split('-')[0]==='ar');
      if(firstNonSilentAt!==undefined){active.firstAudioAfterInputEndMs=firstNonSilentAt-inputEndAt;if(voicedEndAt!==undefined)active.firstAudioAfterSpeechMs=firstNonSilentAt-voicedEndAt;}
      const passed=!terminal&&flushed.ended&&active.sourceTranscript&&active.translatedTranscript&&active.nonSilentFrames>0&&active.deliveredFrames>0&&active.codesMatch&&active.quietObservedMs>=timing.quiet&&active.playbackDrainRemainingMs===0;
      active.status=passed?'passed':'failed';
      provider.finishTurn();
      if(!passed){if(!terminal)error(new Error('series_turn_incomplete'),'turn');break;}
      if(index<sequence.length-1){
        betweenTurns=true;
        const gapDeadline=Date.now()+timing.gap;
        while(!terminal&&Date.now()<gapDeadline)await wait(20);
        if(terminal){active.status='failed';break;}
      }
      active=undefined;
    }
    if(!terminal&&report.turns.length===sequence.length&&report.turns.every(turn=>turn.status==='passed'))report.status='passed';
  }catch(value){error(value,report.setupAccepted?'stream':'setup');if(active)active.status='failed';}
  finally{
    betweenTurns=false;provider?.stop();socket?.close();
    if(report.taskSession!==undefined){options.taskLease!.finish(report.taskSession,report.status==='passed'?'finished':'failed');report.budget=options.taskLease!.status();}
  }
  return report;
}

export function renderTailSeries(report:TailSeriesReport):string {
  return `\n\n## Tail series ${report.tail} — ${report.startedAt}\n\nMode: **${report.mode}**. One credential/session; screening short/five then two further repetitions of each. Stops at the first failure, without retry. Repetitions share provider context; they are not independent cold starts. Six seconds of transcript/nonzero-audio quiet plus a guarded gap bounds attribution, but this protocol has no utterance IDs. Exact-zero output cannot extend quiet. Signed timing is first non-silent wire PCM minus scheduled voiced input end, not acoustic playback. No audio, captions or credentials are retained.\n\n\`\`\`json\n${JSON.stringify(report,null,2)}\n\`\`\`\n`;
}

export function fixtureTailSeriesDependencies(){
  return {
    fetcher:async()=>new Response(JSON.stringify({name:'auth_tokens/series-fixture'})),
    speech:(sample:PolishSample):Speech=>({frame:{sampleRate:16000,samples:new Float32Array(sample==='short'?3200:8000).fill(.2)},sample:{requestedLanguage:'en',spokenLanguage:'en',fallback:false,file:`${sample}.wav`}}),
    socketFactory:():SocketTransport=>{
      let handlers:Parameters<SocketTransport['connect']>[1]|undefined,emitted=false;
      return {async connect(_url,next){handlers=next;},send(value){
        const event=object(value),input=object(event?.realtimeInput);
        if(event?.setup){handlers?.message({setupComplete:{}});return;}
        if(input?.audioStreamEnd||input?.activityEnd){emitted=false;return;}
        if(!input?.audio||emitted)return;emitted=true;
        handlers?.message({serverContent:{inputTranscription:{text:'Fixture source',languageCode:'en'},outputTranscription:{text:'Fixture translation',languageCode:'ar'},modelTurn:{parts:[{inlineData:{data:encodePcm16(Float32Array.from([.2,-.2])),mimeType:'audio/pcm;rate=24000'}}]},turnComplete:true}});
      },close(){handlers=undefined;}};
    },
  };
}

export async function main(options:{fixture:boolean;polishTail?:string;reportPath?:string}):Promise<void>{
  let lease:TaskLease|undefined;
  try{
    const tail=parsePolishTail(options.polishTail);
    let key='fixture-key';
    if(!options.fixture){lease=acquireTaskLease();loadEnvFile(new URL('../.env.local',import.meta.url));key=process.env.GEMINI_API_KEY??'';if(!key)throw new Error('provider_not_configured');}
    const dependencies=options.fixture?fixtureTailSeriesDependencies():{fetcher:fetch,socketFactory:()=>new NodeSocketTransport(),speech:readPolishTailSpeech};
    const report=await runTailSeries({tail,fixture:options.fixture,key,...dependencies,taskLease:lease,...(options.fixture?{timings:{pace:1,quiet:20,gap:20,drain:1000}}:{})});
    const reportsDirectory=new URL('../.live-results/reports/',import.meta.url);
    if(!options.reportPath)await mkdir(reportsDirectory,{recursive:true});
    await appendFile(options.reportPath??new URL('polish-tail.md',reportsDirectory),renderTailSeries(report));
    console.log(`Tail series ${tail}: ${report.status}; ${report.turns.length}/6 bounded turns; sanitized report written.`);
    if(report.status!=='passed')process.exitCode=1;
  }catch{console.error('Tail-series check failed. No provider details or credentials were printed.');process.exitCode=1;}
  finally{lease?.release();}
}

// Importing this module does not load keys, create a lease or contact providers.
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)throw new Error('use_live_check_launcher');
