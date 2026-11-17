import {afterEach,describe,it,expect,vi} from 'vitest';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import type {Reporter,TestCase,TestResult} from '@playwright/test/reporter';
import SafeReporter,{safeFailureCode} from './live/safe-reporter';
import {liveBrowserOptions,liveSessionRequestAllowed,liveAppRequest} from '../scripts/live-browser.mjs';
import {prepareMicrophone,prepareMicrophoneSequence} from '../scripts/live-browser-input.mjs';
import {installLiveProbe,nativeCleanupComplete,playbackAfterInputMs,safeScreenshot} from './live/browser-evidence';
import {requestCredentials} from '../src/browser/session';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
function isolated(args:string[],ci='',envFailure='env_file_forbidden',liveEnv:Record<string,string>={}){
  const preload=`data:text/javascript,${encodeURIComponent(`import process from 'node:process';import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';import {Socket} from 'node:net';process.loadEnvFile=()=>{throw new Error(${JSON.stringify(envFailure)})};for(const method of ['readFileSync','openSync','lstatSync']){const original=fs[method];fs[method]=function(path,...args){if(String(path).includes('live-fix-budget.json'))throw new Error('budget_forbidden');return original(path,...args);};}syncBuiltinESMExports();globalThis.fetch=()=>{throw new Error('network_forbidden')};Socket.prototype.connect=function(){throw new Error('network_forbidden')};`)}`;
  return spawnSync(process.execPath,['--import',preload,...args],{encoding:'utf8',timeout:15000,maxBuffer:2_000_000,env:{...process.env,CI:ci,ALO_LIVE_BROWSER:'',ALO_LIVE_URL:'',ALO_LIVE_CASE:'',ALO_LIVE_EVIDENCE:'',...liveEnv}});
}

describe('explicit live browser boundary',()=>{
  it('limits FIX evidence to explicitly selected preview Hold or Auto cases',()=>{
    for(const phase of ['fix-before','fix-part1','fix-final'])for(const name of ['en-ar-hold','ar-en-hold','en-ar-auto','en-ar-six']){
      expect(liveBrowserOptions(['--live','--url','https://alo-next.d0deh7.workers.dev','--case',name,'--evidence',phase],undefined)).toMatchObject({only:name,evidence:phase});
      expect(()=>liveBrowserOptions(['--live','--url','https://alo-test.d0deh7.workers.dev','--case',name,'--evidence',phase],undefined)).toThrow('fix_scope');
    }
  });
  it('keeps live artifacts outside normal Playwright cleanup and emits only fixed failure classifications',()=>{
    expect(readFileSync('playwright.live.config.ts','utf8')).toContain("outputDir:'./.live-results/playwright'");
    expect(readFileSync('playwright.live.config.ts','utf8')).toContain("preserveOutput:'never'");
    expect(readFileSync('tests/live/conversation.live.ts','utf8')).toContain("resolve('.live-results/input')");
    expect(readFileSync('.gitignore','utf8')).toContain('.live-results/');
    expect(safeFailureCode('ENOENT fixture-private-key')).toBe('artifact_missing');
    expect(safeFailureCode('worker process exited unexpectedly fixture-secret')).toBe('worker_exited');
    expect(safeFailureCode('live_browser_unexpected_session')).toBe('session_guard');
    expect(safeFailureCode('fixture-private-key private transcript')).toBe('unclassified');
    expect(safeFailureCode('live_browser_failed_at_translation')).toBe('step_translation');
    expect(safeFailureCode('live_browser_failed_at_ready')).toBe('step_ready');
    expect(safeFailureCode('live_browser_failed_at_secret')).toBe('unclassified');
  });
  it('discovers actual live config through Playwright without loading the launcher or touching credentials/network/budget',()=>{
    const child=isolated(['node_modules/@playwright/test/cli.js','test','--list','--reporter=list','--config','playwright.live.config.ts'],'','env_file_forbidden',{ALO_LIVE_BROWSER:'1',ALO_LIVE_URL:'https://alo-next.d0deh7.workers.dev',ALO_LIVE_CASE:'en-ar-hold',ALO_LIVE_EVIDENCE:'redesign'});
    expect(child.status,child.stderr).toBe(0);expect(child.stdout).toContain('en-ar-hold');expect(child.stdout).toContain('ar-en-hold');
  },20000);
  it('never follows a same-origin passcode POST redirect into another target',async()=>{
    const origin='https://alo-next.d0deh7.workers.dev';
    const response={status:()=>307};
    const route={request:()=>({url:()=>origin+'/api/access'}),fetch:vi.fn(async()=>response),abort:vi.fn(async()=>{}),fulfill:vi.fn(async()=>{})};
    await expect(liveAppRequest(route as unknown as Parameters<typeof liveAppRequest>[0],origin)).rejects.toThrow('unexpected_redirect');
    expect(route.fetch).toHaveBeenCalledWith({maxRedirects:0});expect(route.abort).toHaveBeenCalledOnce();expect(route.fulfill).not.toHaveBeenCalled();
    route.fetch.mockClear();
    await expect(liveAppRequest(route as unknown as Parameters<typeof liveAppRequest>[0],'https://alo-test.d0deh7.workers.dev')).rejects.toThrow('unexpected_origin');
    expect(route.fetch).not.toHaveBeenCalled();
    response.status=()=>200;await liveAppRequest(route as unknown as Parameters<typeof liveAppRequest>[0],origin);expect(route.fulfill).toHaveBeenCalledWith({response});
  });
  it('limits redesign to the isolated preview and exactly one desktop Hold direction',()=>{
    const base=['--live','--url','https://alo-next.d0deh7.workers.dev'];
    for(const name of ['en-ar-hold','ar-en-hold'])expect(liveBrowserOptions([...base,'--case',name,'--evidence','redesign'],undefined)).toMatchObject({only:name,evidence:'redesign'});
    for(const extra of [[],['--case','en-ar-hold'],['--case','en-ar-auto','--evidence','redesign'],['--case','en-ar-iphone','--evidence','redesign'],['--case','ar-en-android','--evidence','redesign']])expect(()=>liveBrowserOptions([...base,...extra],undefined)).toThrow('redesign_scope');
    expect(()=>liveBrowserOptions(['--live','--url','https://alo-test.d0deh7.workers.dev','--case','en-ar-hold','--evidence','redesign'],undefined)).toThrow('redesign_scope');
  });
  it('reserves only an exact same-origin Gemini session for the selected fixture pair',()=>{
    const origin='https://alo-next.d0deh7.workers.dev',body=JSON.stringify({provider:'gemini',a:'en',b:'ar',mode:'hold'});
    expect(liveSessionRequestAllowed(origin+'/api/session','POST',body,origin,'en','ar','hold')).toBe(true);
    for(const [url,method,payload] of [[origin+'/api/session?retry=1','POST',body],['https://alo-test.d0deh7.workers.dev/api/session','POST',body],[origin+'/api/session','GET',body],[origin+'/api/session','POST',body.replace('gemini','openai')],[origin+'/api/session','POST',body.replace('hold','auto')],[origin+'/api/session','POST','bad'],[origin+'/api/session','POST',JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:'hold'})],[origin+'/api/session','POST',JSON.stringify({provider:'gemini',a:'en',b:'ar'})],[origin+'/api/session','POST',JSON.stringify({provider:'gemini',a:'en',b:'ar',mode:'hold',extra:true})]])expect(liveSessionRequestAllowed(url,method,payload,origin,'en','ar','hold')).toBe(false);
  });
  it('accepts the actual browser credential serializer for the selected pair and mode without network',async()=>{
    const origin='https://alo-next.d0deh7.workers.dev';
    for(const [a,b] of [['en','ar'],['ar','en']] as const)for(const mode of ['hold','auto'] as const){
      const fetcher=vi.fn(async(url:RequestInfo|URL,init?:RequestInit)=>{
        expect(liveSessionRequestAllowed(new URL(String(url),origin).href,init?.method,init?.body,origin,a,b,mode)).toBe(true);
        return new Response(JSON.stringify({toA:{},toB:{}}),{status:200});
      });
      await requestCredentials({provider:'gemini',a,b,mode},undefined,fetcher);expect(fetcher).toHaveBeenCalledOnce();
    }
  });
  it('imports without execution and requires live consent outside CI',()=>{
    expect(()=>liveBrowserOptions([],undefined)).toThrow('requires_explicit');
    expect(()=>liveBrowserOptions(['--live'],'true')).toThrow('forbidden_in_ci');
    expect(liveBrowserOptions(['--live'],undefined)).toEqual({baseURL:'http://localhost:3100',only:'',evidence:''});
  });
  it('rejects credentials and non-origin URLs and unknown cases',()=>{
    for(const url of ['http://example.com','https://user:secret@example.com','https://example.com/path','https://example.com/?key=value'])expect(()=>liveBrowserOptions(['--live','--url',url],undefined)).toThrow();
    expect(()=>liveBrowserOptions(['--live','--case','anything'],undefined)).toThrow('invalid_case');
    expect(()=>liveBrowserOptions(['--live','--url','https://alo.example.com','--case','ar-en-hold'],undefined)).toThrow('invalid_url');
    expect(liveBrowserOptions(['--live','--url','https://alo-test.d0deh7.workers.dev','--case','ar-en-hold'],undefined)).toEqual({baseURL:'https://alo-test.d0deh7.workers.dev',only:'ar-en-hold',evidence:''});
  });
  it('requires an explicit evidence phase for phone cases and rejects unsafe evidence names',()=>{
    for(const name of ['en-ar-iphone','ar-en-android']){
      expect(()=>liveBrowserOptions(['--live','--case',name],undefined)).toThrow('evidence_required');
      for(const evidence of ['before-design','after-design'])expect(liveBrowserOptions(['--live','--case',name,'--evidence',evidence],undefined)).toMatchObject({only:name,evidence});
    }
    for(const evidence of ['../private','latest','',undefined])expect(()=>liveBrowserOptions(['--live','--evidence',evidence as string],undefined)).toThrow('invalid_evidence');
    expect(()=>liveBrowserOptions(['--live','--evidence','before-design','--evidence','after-design'],undefined)).toThrow('invalid_argument');
  });
  it('imports inertly in a real process that forbids environment-file reads and networking',()=>{
    const launcher=pathToFileURL(resolve('scripts/live-browser.mjs')).href;
    const child=isolated(['--input-type=module','-e',`await import(${JSON.stringify(launcher)});process.stdout.write('inert\\n');`]);
    expect(child.status,child.stderr).toBe(0);expect(child.stdout).toBe('inert\n');expect(child.stderr).toBe('');
  });
  it('rejects CLI execution without an explicit flag or inside CI before reading keys',()=>{
    const missing=isolated(['scripts/live-browser.mjs']);
    expect(missing.status).toBe(1);expect(missing.stdout).toBe('');expect(missing.stderr.trim()).toBe('live_browser_requires_explicit_live_flag');
    const ci=isolated(['scripts/live-browser.mjs','--live'],'true');
    expect(ci.status).toBe(1);expect(ci.stdout).toBe('');expect(ci.stderr.trim()).toBe('live_browser_forbidden_in_ci');
  });
  it('redacts an unexpected launcher failure instead of printing its secret-like text',()=>{
    const child=isolated(['scripts/live-browser.mjs','--live'],'','fixture-private-key fixture-passcode private transcript');
    expect(child.status).toBe(1);expect(child.stdout).toBe('');expect(child.stderr.trim()).toBe('live_browser_failed');
    expect(child.stdout+child.stderr).not.toMatch(/fixture-private-key|fixture-passcode|private transcript/);
  });
  it('excludes live cases from normal Playwright collection with no network or environment-file access',()=>{
    const child=isolated(['node_modules/@playwright/test/cli.js','test','--list','--config','playwright.config.ts']);
    expect(child.status,child.stderr).toBe(0);
    expect(child.stdout).toContain('provider-availability.spec.ts');
    expect(child.stdout).not.toMatch(/conversation\.live\.ts|en-ar-hold|ar-en-hold|en-ar-auto/);
  },20000);
  it('reports sanitized receipt fields without leaking raw failure diagnostics',()=>{
    const out=vi.spyOn(process.stdout,'write').mockImplementation(()=>true);
    const err=vi.spyOn(process.stderr,'write').mockImplementation(()=>true);
    const reporter:Reporter=new SafeReporter();
    const secret='fixture-private-key fixture-passcode private transcript';
    reporter.onTestEnd?.({title:'en-ar-hold',annotations:[{type:'safe-live-result',description:JSON.stringify({outcome:'failed',step:'access'})}]} as TestCase,{status:'failed',error:{message:secret},errors:[{message:secret}],stdout:[secret],stderr:[secret]} as TestResult);
    reporter.onError?.({message:secret,stack:secret});
    const printed=[...out.mock.calls,...err.mock.calls].map(([value])=>String(value)).join('');
    expect(printed).toContain('en-ar-hold: failed');expect(printed).toContain('"step":"access"');
    expect(printed).not.toContain(secret);expect(printed).not.toContain('fixture-passcode');
  });
  it('feeds committed speech unchanged between silent lead and tail',()=>{
    const dir=mkdtempSync(join(tmpdir(),'alo-microphone-'));
    try{
      const path=join(dir,'microphone.wav');const metadata=prepareMicrophone('tests/fixtures/speech/ar-live.wav',path);
      const wav=readFileSync(path),original=readFileSync('tests/fixtures/speech/ar-live.wav').subarray(44);
      const offset=44+metadata.rate*2*metadata.leadSeconds;
      expect(wav.subarray(44,offset).every(value=>value===0)).toBe(true);
      expect(wav.subarray(offset,offset+original.length)).toEqual(original);
      expect(wav.subarray(offset+original.length).every(value=>value===0)).toBe(true);
      expect(wav.readUInt32LE(40)).toBe(wav.length-44);
    }finally{rmSync(dir,{recursive:true});}
  });
  it('preserves all six alternating inputs at distinct non-looping offsets',()=>{
    const dir=mkdtempSync(join(tmpdir(),'alo-microphone-'));
    try{
      const path=join(dir,'sequence.wav'),files=Array.from({length:6},(_,index)=>`tests/fixtures/speech/${index%2?'ar-live.wav':'en.wav'}`);
      const metadata=prepareMicrophoneSequence(files,path),wav=readFileSync(path);
      expect(metadata.turns).toBe(6);expect(wav.readUInt32LE(40)).toBe(wav.length-44);
      for(let index=0;index<files.length;index++){
        const originalFile=readFileSync(files[index]),dataOffset=originalFile.indexOf('data',12);
        const original=originalFile.subarray(dataOffset+8,dataOffset+8+originalFile.readUInt32LE(dataOffset+4)),offset=44+(metadata.leadSeconds+index*metadata.spacingSeconds)*metadata.rate*2;
        expect(wav.subarray(offset,offset+original.length)).toEqual(original);
        expect(wav.subarray(offset+original.length,offset+metadata.spacingSeconds*metadata.rate*2).every(value=>value===0)).toBe(true);
      }
    }finally{rmSync(dir,{recursive:true});}
  });
});

describe('native phone cleanup and safe evidence',()=>{
  it('observes binary completion, native playback end and semantic ready without retaining captions',async()=>{
    class Socket extends EventTarget {static CLOSED=3;readyState=1;send=vi.fn();}
    class Worklet {port={addEventListener:vi.fn(),start:vi.fn()};}
    class BufferSource extends EventTarget {buffer={duration:0.1,getChannelData:()=>new Float32Array([0.2])};context={currentTime:2};start=vi.fn();}
    Object.defineProperty(BufferSource.prototype,'start',{value:vi.fn(),writable:true});
    let frame:()=>void=()=>{};let blocked=true;let captionsVisible=true;
    vi.stubGlobal('AudioBufferSourceNode',BufferSource);
    vi.stubGlobal('window',{WebSocket:Socket,AudioWorkletNode:Worklet,addEventListener:vi.fn()});
    vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:vi.fn()}});
    vi.stubGlobal('requestAnimationFrame',(callback:()=>void)=>{frame=callback;});
    vi.stubGlobal('document',{querySelector:(selector:string)=>selector==='.conversation'?{getAttribute:()=> 'ready'}:{textContent:selector.includes('source')?'Where is the entrance?':'fixture translation'},querySelectorAll:(selector:string)=>selector==='.hold-button'?[{getAttribute:()=>blocked?'true':'false'}]:selector.includes('data-testid')&&captionsVisible?[{textContent:'private fixture'}]:[]});
    installLiveProbe();window.__aloLive.firstInput=1;
    const socket=new window.WebSocket('wss://fixture.invalid');
    socket.send(JSON.stringify({setup:{generationConfig:{translationConfig:{targetLanguageCode:'ar'}}}}));
    socket.dispatchEvent(new MessageEvent('message',{data:new TextEncoder().encode(JSON.stringify({serverContent:{generationComplete:true,turnComplete:true,inputTranscription:{text:'private fixture',languageCode:'en'},outputTranscription:{text:'private reply'}}})).buffer}));
    await Promise.resolve();
    expect(window.__aloLive.generationCompleteAt).toBeGreaterThan(0);expect(window.__aloLive.turnCompleteAt).toBeGreaterThan(0);
    expect(window.__aloLive.sourceLanguageCodes).toEqual(['en']);expect(window.__aloLive.sourceCodesByTarget).toEqual({ar:['en']});expect(JSON.stringify(window.__aloLive)).not.toContain('private');
    const node=new AudioBufferSourceNode({} as BaseAudioContext);
    AudioBufferSourceNode.prototype.start.call(node);node.dispatchEvent(new Event('ended'));frame();
    expect(window.__aloLive.playbackEndedAt).toBeGreaterThan(0);expect(window.__aloLive.readyAt).toBeUndefined();expect(window.__aloLive.firstWordPresent).toBe(true);
    expect(window.__aloLive.playbackNodesStarted).toBe(1);expect(window.__aloLive.playbackNodesEnded).toBe(1);expect(window.__aloLive.scheduledPlaybackSeconds).toBe(0.1);expect(window.__aloLive.maximumPlaybackQueueMs).toBeCloseTo(100);
    blocked=false;frame();expect(window.__aloLive.readyAt).toBeGreaterThanOrEqual(window.__aloLive.playbackEndedAt!);
    expect(window.__aloLive.renderedSourceAnySide).toBe(true);expect(window.__aloLive.renderedTranslationAnySide).toBe(true);
    captionsVisible=false;frame();expect(window.__aloLive.renderedSourceAnySide).toBe(true);expect(window.__aloLive.renderedTranslationAnySide).toBe(true);
    window.__aloResetLive('b','ar');expect(window.__aloLive.renderedSourceAnySide).toBeUndefined();expect(window.__aloLive.renderedTranslationAnySide).toBeUndefined();
  });
  it('reports playback relative to the last input without substituting an absent timestamp',()=>{
    expect(playbackAfterInputMs({playbackAt:2000.1,lastInput:1450.3})).toBe(550);
    expect(playbackAfterInputMs({playbackAt:0,lastInput:1450})).toBeNull();
    expect(playbackAfterInputMs({playbackAt:1450,lastInput:0})).toBeNull();
  });
  it('requires CLOSED native sockets, ended tracks and no pending permission before a second batch',async()=>{
    class Socket extends EventTarget {static CLOSED=3;readyState=1;}
    class Worklet {port={addEventListener:vi.fn(),start:vi.fn()};}
    let grant!:(stream:{getAudioTracks:()=>{readyState:string}[]})=>void;
    const microphone=vi.fn(()=>new Promise<{getAudioTracks:()=>{readyState:string}[]}>(resolve=>{grant=resolve;}));
    const addEventListener=vi.fn();
    vi.stubGlobal('window',{WebSocket:Socket,AudioWorkletNode:Worklet,addEventListener});
    vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:microphone}});
    vi.stubGlobal('document',{querySelector:()=>null,querySelectorAll:()=>[]});
    vi.stubGlobal('requestAnimationFrame',vi.fn());
    installLiveProbe({manualInstall:true});
    expect(addEventListener).toHaveBeenCalledWith('beforeinstallprompt',expect.any(Function),{capture:true});
    const permission=navigator.mediaDevices.getUserMedia({audio:true});
    const first=new window.WebSocket('wss://fixture.invalid') as unknown as Socket;
    const second=new window.WebSocket('wss://fixture.invalid') as unknown as Socket;
    expect(window.__aloLiveCleanup()).toEqual({sockets:2,closedSockets:0,tracks:0,endedTracks:0,pendingMicrophones:1});
    const track={readyState:'live'};grant({getAudioTracks:()=>[track]});await permission;
    first.readyState=3;second.readyState=2;track.readyState='ended';
    expect(nativeCleanupComplete(window.__aloLiveCleanup())).toBe(false); // CLOSING is insufficient.
    second.readyState=3;expect(nativeCleanupComplete(window.__aloLiveCleanup())).toBe(true);
    const nextPermission=navigator.mediaDevices.getUserMedia({audio:true});
    expect(nativeCleanupComplete(window.__aloLiveCleanup())).toBe(false);
    const nextTrack={readyState:'live'};grant({getAudioTracks:()=>[nextTrack]});await nextPermission;
    expect(nativeCleanupComplete(window.__aloLiveCleanup())).toBe(false);
    const third=new window.WebSocket('wss://fixture.invalid') as unknown as Socket;
    const fourth=new window.WebSocket('wss://fixture.invalid') as unknown as Socket;
    third.readyState=3;fourth.readyState=3;nextTrack.readyState='ended';
    expect(nativeCleanupComplete(window.__aloLiveCleanup(),4,2)).toBe(true);
    expect(window.__aloLive.micRequests).toBe(2);
  });
  it('does not treat an empty probe as evidence of native shutdown',()=>{
    expect(nativeCleanupComplete({sockets:0,closedSockets:0,tracks:0,endedTracks:0,pendingMicrophones:0})).toBe(false);
  });
  it('refuses screenshots with even a masked passcode value and captures only empty fields',async()=>{
    let value='fixture-private-passcode';
    const screenshot=vi.fn(async()=>Buffer.alloc(0));
    const page={locator:vi.fn(()=>({evaluateAll:async(check:(elements:{value:string}[])=>boolean)=>check([{value}])})),screenshot};
    await expect(safeScreenshot(page as unknown as Parameters<typeof safeScreenshot>[0],'fixture.png')).rejects.toThrow('filled_passcode_screenshot_forbidden');
    expect(screenshot).not.toHaveBeenCalled();
    value='';await safeScreenshot(page as unknown as Parameters<typeof safeScreenshot>[0],'fixture.png',false);
    expect(screenshot).toHaveBeenCalledWith({path:'fixture.png',fullPage:false,animations:'disabled',caret:'hide'});
  });
});

it('allows V1 tail comparisons only for the two Hold cases on the preview',()=>{
  const next='https://alo-next.d0deh7.workers.dev';
  for(const evidence of ['v1-fixed','v1-adaptive'])for(const only of ['en-ar-hold','ar-en-hold'])
    expect(liveBrowserOptions(['--live','--url',next,'--case',only,'--evidence',evidence],undefined)).toMatchObject({baseURL:next,only,evidence});
  expect(()=>liveBrowserOptions(['--live','--case','en-ar-hold','--evidence','v1-fixed'],undefined)).toThrow('live_browser_v1_scope');
  expect(()=>liveBrowserOptions(['--live','--url',next,'--case','en-ar-auto','--evidence','v1-adaptive'],undefined)).toThrow('live_browser_v1_scope');
  expect(()=>liveBrowserOptions(['--live','--url',next,'--case','en-ar-hold','--evidence','v1-other'],undefined)).toThrow('live_browser_invalid_evidence');
});
