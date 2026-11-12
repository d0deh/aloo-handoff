import { expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildEnvironment } from '../scripts/cloudflare-build.mjs';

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
