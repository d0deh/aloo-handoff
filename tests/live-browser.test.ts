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

afterEach(()=>vi.restoreAllMocks());
function isolated(args:string[],ci='',envFailure='env_file_forbidden'){
  const preload=`data:text/javascript,${encodeURIComponent(`import process from 'node:process';import {syncBuiltinESMExports} from 'node:module';import {Socket} from 'node:net';process.loadEnvFile=()=>{throw new Error(${JSON.stringify(envFailure)})};syncBuiltinESMExports();globalThis.fetch=()=>{throw new Error('network_forbidden')};Socket.prototype.connect=function(){throw new Error('network_forbidden')};`)}`;
  return spawnSync(process.execPath,['--import',preload,...args],{encoding:'utf8',timeout:15000,maxBuffer:2_000_000,env:{...process.env,CI:ci,ALO_LIVE_BROWSER:'',ALO_LIVE_URL:'',ALO_LIVE_CASE:''}});
}

describe('explicit live browser boundary',()=>{
  it('imports without execution and requires live consent outside CI',()=>{
    expect(()=>liveBrowserOptions([],undefined)).toThrow('requires_explicit');
    expect(()=>liveBrowserOptions(['--live'],'true')).toThrow('forbidden_in_ci');
    expect(liveBrowserOptions(['--live'],undefined)).toEqual({baseURL:'http://localhost:3100',only:''});
  });
  it('rejects credentials and non-origin URLs and unknown cases',()=>{
    for(const url of ['http://example.com','https://user:secret@example.com','https://example.com/path','https://example.com/?key=value'])expect(()=>liveBrowserOptions(['--live','--url',url],undefined)).toThrow();
    expect(()=>liveBrowserOptions(['--live','--case','anything'],undefined)).toThrow('invalid_case');
    expect(liveBrowserOptions(['--live','--url','https://alo.example.com','--case','ar-en-hold'],undefined)).toEqual({baseURL:'https://alo.example.com',only:'ar-en-hold'});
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
