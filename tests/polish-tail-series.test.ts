import {afterEach,describe,it,expect,vi} from 'vitest';
import {fixtureTailSeriesDependencies,runTailSeries,renderTailSeries,type TailSeriesOptions} from '../scripts/polish-tail-series';
import type {SocketTransport} from '../src/providers/types';
import {encodePcm16} from '../src/providers/pcm';
import {LIVE_TASK_LIMIT,type TaskLease} from '../scripts/live-budget';
import {parseArguments} from '../scripts/live-check.mjs';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';

afterEach(()=>vi.useRealTimers());
const options=(extra:Partial<TailSeriesOptions>={}):TailSeriesOptions=>({...fixtureTailSeriesDependencies(),fixture:true,tail:'0',key:'fixture-secret',timings:{pace:100,quiet:6000,drain:20000,gap:1000},...extra});
async function settle<T>(promise:Promise<T>){await vi.runAllTimersAsync();return promise;}

describe('single-session tail series',()=>{
  it('accepts only a bounded English-to-Arabic tail series with no conflicting sample mode',()=>{
    const args=['--diagnostic','tail-0','--source','en','--target','ar','--polish-tail','0','--polish-series'];
    expect(parseArguments(args)).toMatchObject({polishTail:'0',polishSeries:true});
    for(const extra of [['--polish-sample','short'],['--polish-dialect','msa'],['--save-speech'],['--polish-series']])expect(()=>parseArguments([...args,...extra])).toThrow('invalid_arguments');
    expect(()=>parseArguments(['--polish-series'])).toThrow('invalid_arguments');
    expect(()=>parseArguments(args.map(value=>value==='en'?'ar':value==='ar'?'en':value))).toThrow('invalid_arguments');
  });

  it('fixture CLI bypasses environment, secrets, budget files and networking',()=>{
    const folder=mkdtempSync(join(tmpdir(),'alo-tail-series-')),guard=join(folder,'guard.mjs'),destination=join(folder,'report.md');
    try{
      writeFileSync(guard,`import process from 'node:process';import {syncBuiltinESMExports} from 'node:module';import {Socket} from 'node:net';import fs from 'node:fs';
process.loadEnvFile=()=>{throw new Error('env touched')};for(const name of ['openSync','readFileSync','lstatSync']){const original=fs[name];fs[name]=function(path,...args){if(String(path).includes('live-fix-budget'))throw new Error('budget touched');return original.call(this,path,...args)}}syncBuiltinESMExports();
process.env=new Proxy(process.env,{get(target,key){if(key==='OPENAI_API_KEY'||key==='GEMINI_API_KEY')throw new Error('key read');return Reflect.get(target,key)}});globalThis.fetch=()=>{throw new Error('external fetch')};Socket.prototype.connect=function(){throw new Error('external socket')};`);
      const result=spawnSync(process.execPath,['--import',pathToFileURL(guard).href,'scripts/live-check.mjs','--fixture','--diagnostic','tail-fixture','--source','en','--target','ar','--polish-tail','0','--polish-series','--report',destination],{cwd:process.cwd(),encoding:'utf8',timeout:15000});
      expect(result.status,result.stderr).toBe(0);expect(readFileSync(destination,'utf8')).toContain('Mode: **fixture**');expect(result.stdout).toContain('6/6 bounded turns');
    }finally{
      const target=resolve(folder);if(!target.startsWith(resolve(tmpdir())+sep)||!target.split(sep).at(-1)?.startsWith('alo-tail-series-'))throw new Error('unsafe_temp_cleanup');rmSync(target,{recursive:true,force:true});
    }
  },20000);

  it('runs short/five three times using one credential and socket with independent measurements',async()=>{
    vi.useFakeTimers();const dependencies=fixtureTailSeriesDependencies();const fetcher=vi.fn(dependencies.fetcher),socketFactory=vi.fn(dependencies.socketFactory);
    const report=await settle(runTailSeries(options({fetcher,socketFactory})));
    expect(report.status).toBe('passed');expect(fetcher).toHaveBeenCalledOnce();expect(socketFactory).toHaveBeenCalledOnce();
    expect(report.turns.map(turn=>turn.sample)).toEqual(['short','five','short','five','short','five']);
    expect(report.turns.map(turn=>turn.repetition)).toEqual([1,1,2,2,3,3]);
    expect(report.turns.every(turn=>turn.status==='passed'&&turn.codesMatch&&turn.nonSilentFrames===1&&turn.quietObservedMs>=6000)).toBe(true);
    expect(report.turns.every(turn=>turn.sourceCharacters===14&&turn.translatedCharacters===19&&turn.playbackDrainRemainingMs===0)).toBe(true);
    expect(report.turns.map(turn=>turn.firstAudioAfterSpeechMs)).toEqual([-200,-500,-200,-500,-200,-500]);
    for(const secret of ['fixture-secret','auth_tokens/series-fixture','Fixture source','Fixture translation'])expect(renderTailSeries(report)).not.toContain(secret);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['source','translation','audio','codes'] as const)('cannot inherit %s evidence from the preceding turn',async missing=>{
    vi.useFakeTimers();const base=fixtureTailSeriesDependencies();let count=0;
    const socketFactory=()=>{const inner=base.socketFactory();return {...inner,async connect(url:string,handlers:Parameters<SocketTransport['connect']>[1]){
      await inner.connect(url,{...handlers,message(value){
        const event=value as {serverContent?:Record<string,unknown>};
        if(event.serverContent&&++count===2){
          const content={...event.serverContent};
          if(missing==='source')delete content.inputTranscription;
          if(missing==='translation')delete content.outputTranscription;
          if(missing==='audio')delete content.modelTurn;
          if(missing==='codes')for(const key of ['inputTranscription','outputTranscription']){const text={...content[key] as Record<string,unknown>};delete text.languageCode;content[key]=text;}
          handlers.message({serverContent:content});return;
        }
        handlers.message(value);
      }});
    }};};
    const report=await settle(runTailSeries(options({socketFactory})));
    expect(report.status).toBe('failed');expect(report.turns).toHaveLength(2);expect(report.turns[0].status).toBe('passed');expect(report.turns[1].status).toBe('failed');
    if(missing==='source')expect(report.turns[1].sourceCharacters).toBe(0);
    if(missing==='translation')expect(report.turns[1].translatedCharacters).toBe(0);
    if(missing==='audio')expect(report.turns[1].firstAudioAfterSpeechMs).toBeNull();
    if(missing==='codes')expect(report.turns[1].codesMatch).toBe(false);
  });

  it('waits for delivered PCM duration after fast generation before releasing a turn',async()=>{
    vi.useFakeTimers();const base=fixtureTailSeriesDependencies();
    const socketFactory=()=>{const inner=base.socketFactory();return {...inner,async connect(url:string,handlers:Parameters<SocketTransport['connect']>[1]){
      await inner.connect(url,{...handlers,message(value){
        const event=value as {serverContent?:Record<string,unknown>};
        if(event.serverContent){handlers.message({serverContent:{...event.serverContent,modelTurn:{parts:[{inlineData:{data:encodePcm16(new Float32Array(24000*8).fill(.2)),mimeType:'audio/pcm;rate=24000'}}]}}});return;}
        handlers.message(value);
      }});
    }};};
    const report=await settle(runTailSeries(options({socketFactory})));
    expect(report.status).toBe('passed');expect(report.turns.every(turn=>turn.deliveredAudioMs===8000&&turn.quietObservedMs>=8000&&turn.playbackDrainRemainingMs===0)).toBe(true);
  });

  it('uses manual boundaries without any stream-end or synthetic tail and matches both setup configs',async()=>{
    vi.useFakeTimers();const dependencies=fixtureTailSeriesDependencies(),events:unknown[]=[];
    const socketFactory=()=>{const inner=dependencies.socketFactory();return {...inner,send(value:unknown){events.push(value);inner.send(value);}};};
    const report=await settle(runTailSeries(options({tail:'manual',socketFactory})));
    expect(report.status).toBe('passed');expect(report.configurationMatches).toBe(true);
    const text=JSON.stringify(events);expect(text).not.toContain('audioStreamEnd');
    expect(text.match(/activityStart/g)).toHaveLength(6);expect(text.match(/activityEnd/g)).toHaveLength(6);
    expect(report.turns.every(turn=>turn.endSignal==='activityEnd'&&turn.syntheticAudioMs===0)).toBe(true);
  });

  it('stops on the first incomplete turn without minting again',async()=>{
    vi.useFakeTimers();let handlers:Parameters<SocketTransport['connect']>[1]|undefined;
    const fetcher=vi.fn(fixtureTailSeriesDependencies().fetcher);
    const report=await settle(runTailSeries(options({fetcher,socketFactory:()=>({async connect(_url,next){handlers=next;},send(value){if((value as {setup?:unknown}).setup)handlers?.message({setupComplete:{}});},close(){handlers=undefined;}})})));
    expect(report.status).toBe('failed');expect(report.turns).toHaveLength(1);expect(report.turns[0].status).toBe('failed');expect(fetcher).toHaveBeenCalledOnce();expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores continuous exact-zero PCM for quiet but waits for late transcript and quiet nonzero audio',async()=>{
    vi.useFakeTimers();const base=fixtureTailSeriesDependencies();let outputHandlers:Parameters<SocketTransport['connect']>[1]|undefined;const pending:ReturnType<typeof setTimeout>[]=[];let interval:ReturnType<typeof setInterval>|undefined;
    const socketFactory=()=>{const inner=base.socketFactory();let count=0;return {async connect(url:string,handlers:Parameters<SocketTransport['connect']>[1]){outputHandlers=handlers;await inner.connect(url,handlers);},send(value:unknown){
      inner.send(value);const event=value as {realtimeInput?:{audioStreamEnd?:boolean}};
      if(event.realtimeInput?.audioStreamEnd&&count++===0){
        const emit=(sample:number)=>outputHandlers?.message({serverContent:{modelTurn:{parts:[{inlineData:{data:encodePcm16(Float32Array.from([sample])),mimeType:'audio/pcm;rate=24000'}}]}}});
        interval=setInterval(()=>emit(0),100);
        pending.push(setTimeout(()=>outputHandlers?.message({serverContent:{outputTranscription:{text:'late private transcript',languageCode:'ar'}}}),1000));
        pending.push(setTimeout(()=>emit(1/32768),5900));
      }
    },close(){inner.close();outputHandlers=undefined;if(interval)clearInterval(interval);pending.forEach(clearTimeout);}};};
    const report=await settle(runTailSeries(options({socketFactory})));
    expect(report.status).toBe('passed');expect(report.turns[0].nonzeroFrames).toBe(2);expect(report.turns[0].quietObservedMs).toBeGreaterThanOrEqual(6000);expect(renderTailSeries(report)).not.toContain('late private transcript');expect(vi.getTimerCount()).toBe(0);
  });

  it('fails attribution when meaningful old output arrives in the guarded gap',async()=>{
    vi.useFakeTimers();const base=fixtureTailSeriesDependencies();let handlers:Parameters<SocketTransport['connect']>[1]|undefined;let scheduled:ReturnType<typeof setTimeout>|undefined;let count=0;
    const socketFactory=()=>{const inner=base.socketFactory();return {async connect(url:string,next:Parameters<SocketTransport['connect']>[1]){handlers=next;await inner.connect(url,next);},send(value:unknown){inner.send(value);if((value as {realtimeInput?:{audioStreamEnd?:boolean}}).realtimeInput?.audioStreamEnd&&count++===0)scheduled=setTimeout(()=>handlers?.message({serverContent:{outputTranscription:{text:'late private',languageCode:'ar'}}}),6200);},close(){inner.close();handlers=undefined;clearTimeout(scheduled);}};};
    const report=await settle(runTailSeries(options({socketFactory})));
    expect(report.status).toBe('failed');expect(report.turns).toHaveLength(1);expect(report.turns[0].status).toBe('failed');expect(report.errors.some(error=>error.stage==='attribution')).toBe(true);
  });

  it('reserves exactly one unit before a failed mint and finishes after cleanup',async()=>{
    const order:string[]=[];const lease:TaskLease={reserve:vi.fn(()=>{order.push('reserve');return 1;}),reserveReplacement:()=>{throw Error('fixture_unexpected_replacement');},finish:vi.fn(()=>{order.push('finish');}),status:()=>({scope:'gemini-live-fix-2026-11-12',used:1,limit:LIVE_TASK_LIMIT,remaining:LIVE_TASK_LIMIT-1}),release:vi.fn()};
    const report=await runTailSeries(options({fixture:false,taskLease:lease,fetcher:async()=>{order.push('fetch');return new Response('private upstream',{status:403});}}));
    expect(report.status).toBe('failed');expect(order).toEqual(['reserve','fetch','finish']);expect(lease.reserve).toHaveBeenCalledOnce();expect(lease.finish).toHaveBeenCalledWith(1,'failed');expect(renderTailSeries(report)).not.toContain('private upstream');
  });
});
