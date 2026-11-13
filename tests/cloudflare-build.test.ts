import { expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildEnvironment, cloudflareOptions, readTargetConfig, runCloudflare } from '../scripts/cloudflare-build.mjs';
import {deploymentTarget} from '../scripts/deployment-targets.mjs';

it('keeps OpenNext dotenv extraction and inherited Next subprocesses free of local secrets', () => {
  const directory=mkdtempSync(join(tmpdir(),'alo-cf-build-'));
  try {
    for(const name of ['.env','.env.local','.env.production','.env.production.local','.env.development.local']) writeFileSync(join(directory,name),'GEMINI_API_KEY=fixture-must-never-be-bundled\nTESTER_PASSCODE=fixture-private-pass\n');
    const extractor=pathToFileURL(resolve('node_modules/@opennextjs/cloudflare/dist/cli/utils/extract-project-env-vars.js')).href;
    const code=`import {extractProjectEnvVars} from ${JSON.stringify(extractor)}; import {spawnSync} from 'node:child_process'; import {existsSync} from 'node:fs';
      const directory=${JSON.stringify(directory)};
      const modes=['production','development','test'].map(mode=>extractProjectEnvVars(mode,{appPath:directory,monorepoRoot:directory}));
      const child=spawnSync(process.execPath,['-e','process.loadEnvFile('+JSON.stringify(directory+'/.env.local')+'); process.stdout.write(JSON.stringify({key:process.env.GEMINI_API_KEY||"",site:process.env.SITE_URL}))'],{env:process.env,encoding:'utf8'});
      process.stdout.write(JSON.stringify({modes,exists:existsSync(directory+'/.env.local'),childStatus:child.status,childOutput:child.stdout,key:process.env.GEMINI_API_KEY,pass:process.env.TESTER_PASSCODE}));`;
    const result=spawnSync(process.execPath,['--input-type=module','-e',code],{env:buildEnvironment({...process.env,GEMINI_API_KEY:'fixture-parent-key',TESTER_PASSCODE:'fixture-parent-pass'},{SITE_URL:'https://fixture.example',GEMINI_API_KEY:'fixture-config-key',TESTER_PASSCODE:'fixture-config-pass'}),encoding:'utf8',windowsHide:true});
    expect(result.status,result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual({modes:[{},{},{}],exists:false,childStatus:0,childOutput:JSON.stringify({key:'',site:'https://fixture.example'}),key:'',pass:''});
    expect(result.stdout+result.stderr).not.toMatch(/fixture-must-never|fixture-private-pass|fixture-parent|fixture-config/);
  } finally {
    if(resolve(directory).startsWith(resolve(tmpdir())+sep)&&directory.includes('alo-cf-build-'))rmSync(directory,{recursive:true,force:true});
  }
});
it('copies only the public HTTPS origin from Wrangler vars, leaving secrets out of build input',()=>{
  const env=buildEnvironment({SITE_URL:'http://localhost:3000',GEMINI_API_KEY:'parent-secret'},{SITE_URL:'https://public.example/',GEMINI_API_KEY:'config-secret',UNRELATED_SECRET:'not-public'});
  expect(env.SITE_URL).toBe('https://public.example');expect(env.GEMINI_API_KEY).toBe('');expect(env.UNRELATED_SECRET).toBeUndefined();
  for(const site of ['http://public.example','https://user:pass@public.example','https://public.example/path','https://public.example?key=value'])expect(()=>buildEnvironment({},{SITE_URL:site})).toThrow('Invalid public Cloudflare origin');
});

it('pins both configurations to their own Worker, SQLite namespace, self binding and metadata origin',()=>{
  for(const name of ['alo-test','alo-next']){
    const target=deploymentTarget(name),{config}=readTargetConfig(target);
    expect(config.name).toBe(name);expect(config.vars.SITE_URL).toBe(target.origin);
    expect(config.services).toEqual([{binding:'WORKER_SELF_REFERENCE',service:name}]);
    expect(config.durable_objects.bindings[0]).not.toHaveProperty('script_name');
  }
  for(const args of [['--target','another-worker'],['--config','wrangler.jsonc'],['--target','alo-next','--name','alo-test']])expect(()=>cloudflareOptions(args)).toThrow();
  const target=deploymentTarget('alo-next'),base=JSON.parse(readFileSync(target.config,'utf8'));
  for(const patch of [{name:'alo-test'},{services:[{binding:'WORKER_SELF_REFERENCE',service:'alo-test'}]},{durable_objects:{bindings:[{name:'ALO_LIMITS',class_name:'AloRateLimiter',script_name:'alo-test'}]}},{vars:{...base.vars,SITE_URL:deploymentTarget().origin}},{vars:{...base.vars,GEMINI_API_KEY:'fixture-forbidden'}},{r2_buckets:[]},{migrations:[]}]){
    expect(()=>readTargetConfig(target,vi.fn(()=>JSON.stringify({...base,...patch})))).toThrow('authorized target');
  }
});

function artifactFixture(){
  const files=new Map<string,string>([
    [resolve('wrangler.jsonc'),readFileSync('wrangler.jsonc','utf8')],
    [resolve('wrangler.redesign.jsonc'),readFileSync('wrangler.redesign.jsonc','utf8')],
    [resolve('.open-next/worker.js'),'fixture-worker'],
    [resolve('.open-next/cloudflare/next-env.mjs'),['production','development','test'].map(mode=>`export const ${mode} = {};\n`).join('')],
  ]);
  const read=vi.fn((path:string)=>{const value=files.get(resolve(path));if(value===undefined)throw Error('missing fixture artifact');return value;});
  const write=vi.fn((path:string,value:string)=>{files.set(resolve(path),value);});
  const remove=vi.fn((path:string)=>{files.delete(resolve(path));});
  const run=vi.fn(()=>({status:0}));
  return {files,read,write,remove,run,env:{SITE_URL:'https://old.invalid',GEMINI_API_KEY:'fixture-inherited-secret'}};
}
it('records the built target and refuses a cross-target, changed or unguarded artifact before spawning deploy',()=>{
  const f=artifactFixture();expect(runCloudflare('build',['--target','alo-next'],f)).toBe(0);
  const build=f.run.mock.calls[0] as unknown as [string,string[],{env:Record<string,string>}];
  expect(build[1].slice(1)).toEqual(['build','--config',resolve('wrangler.redesign.jsonc')]);
  expect(build[2].env.SITE_URL).toBe(deploymentTarget('alo-next').origin);expect(build[2].env.GEMINI_API_KEY).toBe('');
  expect(()=>runCloudflare('deploy',[],f)).toThrow('artifact target changed');expect(f.run).toHaveBeenCalledTimes(1);
  expect(runCloudflare('deploy',['--target','alo-next'],f)).toBe(0);
  f.files.set(resolve('.open-next/worker.js'),'changed-worker');
  expect(()=>runCloudflare('deploy',['--target','alo-next'],f)).toThrow('artifact target changed');expect(f.run).toHaveBeenCalledTimes(2);
  f.files.set(resolve('.open-next/cloudflare/next-env.mjs'),'fixture-secret-data');
  expect(()=>runCloudflare('preview',['--target','alo-next'],f)).toThrow('dotenv data');expect(f.run).toHaveBeenCalledTimes(2);
});
it('invalidates the previous receipt before a failed build and never certifies partial output',()=>{
  const f=artifactFixture();runCloudflare('build',[],f);f.run.mockReturnValue({status:1});
  expect(runCloudflare('build',['--target','alo-next'],f)).toBe(1);
  expect(f.files.has(resolve('.open-next/alo-target.json'))).toBe(false);
  expect(()=>runCloudflare('deploy',[],f)).toThrow('missing fixture artifact');expect(f.run).toHaveBeenCalledTimes(2);
});
