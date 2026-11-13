import {afterEach,describe,it,expect,vi} from 'vitest';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import type {Reporter,TestCase,TestResult} from '@playwright/test/reporter';
import SafeReporter from './live/safe-reporter';
import {liveBrowserOptions} from '../scripts/live-browser.mjs';
import {prepareMicrophone} from '../scripts/live-browser-input.mjs';
import {installLiveProbe,nativeCleanupComplete,playbackAfterInputMs,safeScreenshot} from './live/browser-evidence';

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
function isolated(args:string[],ci='',envFailure='env_file_forbidden'){
  const preload=`data:text/javascript,${encodeURIComponent(`import process from 'node:process';import {syncBuiltinESMExports} from 'node:module';import {Socket} from 'node:net';process.loadEnvFile=()=>{throw new Error(${JSON.stringify(envFailure)})};syncBuiltinESMExports();globalThis.fetch=()=>{throw new Error('network_forbidden')};Socket.prototype.connect=function(){throw new Error('network_forbidden')};`)}`;
  return spawnSync(process.execPath,['--import',preload,...args],{encoding:'utf8',timeout:15000,maxBuffer:2_000_000,env:{...process.env,CI:ci,ALO_LIVE_BROWSER:'',ALO_LIVE_URL:'',ALO_LIVE_CASE:'',ALO_LIVE_EVIDENCE:''}});
}

describe('explicit live browser boundary',()=>{
  it('imports without execution and requires live consent outside CI',()=>{
    expect(()=>liveBrowserOptions([],undefined)).toThrow('requires_explicit');
    expect(()=>liveBrowserOptions(['--live'],'true')).toThrow('forbidden_in_ci');
    expect(liveBrowserOptions(['--live'],undefined)).toEqual({baseURL:'http://localhost:3100',only:'',evidence:''});
  });
  it('rejects credentials and non-origin URLs and unknown cases',()=>{
    for(const url of ['http://example.com','https://user:secret@example.com','https://example.com/path','https://example.com/?key=value'])expect(()=>liveBrowserOptions(['--live','--url',url],undefined)).toThrow();
    expect(()=>liveBrowserOptions(['--live','--case','anything'],undefined)).toThrow('invalid_case');
    expect(liveBrowserOptions(['--live','--url','https://alo.example.com','--case','ar-en-hold'],undefined)).toEqual({baseURL:'https://alo.example.com',only:'ar-en-hold',evidence:''});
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
});

describe('native phone cleanup and safe evidence',()=>{
  it('reports playback relative to the last input without substituting an absent timestamp',()=>{
    expect(playbackAfterInputMs({playbackAt:2000.1,lastInput:1450.3})).toBe(550);
    expect(playbackAfterInputMs({playbackAt:0,lastInput:1450})).toBeNull();
    expect(playbackAfterInputMs({playbackAt:1450,lastInput:0})).toBeNull();
  });
  it('requires CLOSED native sockets, ended tracks and no pending permission before a second batch',async()=>{
    class Socket {static CLOSED=3;readyState=1;}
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
