// Inert on import. Live traffic requires an explicit flag, outside CI.
import {pathToFileURL} from 'node:url';
import {DEPLOYMENT_ORIGINS,DEPLOYMENT_TARGETS} from './deployment-targets.mjs';
export function liveBrowserOptions(args, ci) {
  if (ci) throw new Error('live_browser_forbidden_in_ci');
  if (!args.includes('--live')) throw new Error('live_browser_requires_explicit_live_flag');
  const options = {baseURL:'http://localhost:3100',only:'',evidence:''};
  const seen = new Set();
  for (let index=0;index<args.length;index++) {
    const arg=args[index];
    if(seen.has(arg))throw new Error('live_browser_invalid_argument');
    seen.add(arg);
    if(arg==='--live')continue;
    if(arg==='--url') {
      const url=new URL(args[++index]);
      if(!DEPLOYMENT_ORIGINS.includes(url.origin)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('live_browser_invalid_url');
      options.baseURL=url.origin;
    } else if(arg==='--case') {
      const name=args[++index];
      if(!['en-ar-hold','ar-en-hold','en-ar-auto','en-ar-iphone','ar-en-android'].includes(name))throw new Error('live_browser_invalid_case');
      options.only=name;
    } else if(arg==='--evidence') {
      const evidence=args[++index];
      if(!['before-design','after-design','redesign'].includes(evidence))throw new Error('live_browser_invalid_evidence');
      options.evidence=evidence;
    } else throw new Error('live_browser_invalid_argument');
  }
  if(['en-ar-iphone','ar-en-android'].includes(options.only)&&!options.evidence)throw new Error('live_browser_evidence_required');
  if(options.baseURL===DEPLOYMENT_TARGETS['alo-next'].origin||options.evidence==='redesign'){
    if(options.baseURL!==DEPLOYMENT_TARGETS['alo-next'].origin||options.evidence!=='redesign'||!['en-ar-hold','ar-en-hold'].includes(options.only))throw Error('live_browser_redesign_scope');
  }
  return options;
}
export function liveSessionRequestAllowed(url,method,body,origin,source,target) {
  if(url!==origin+'/api/session'||method!=='POST'||!['http://localhost:3100',...DEPLOYMENT_ORIGINS].includes(origin))return false;
  try { const value=JSON.parse(body);return value?.provider==='gemini'&&value.a===source&&value.b===target&&Object.keys(value).every(key=>['provider','a','b'].includes(key)); }
  catch { return false; }
}
/** App HTTP stays on the selected origin, including POST redirect boundaries.
 * @param {import('@playwright/test').Route} route */
export async function liveAppRequest(route,origin) {
  if(!['http://localhost:3100',...DEPLOYMENT_ORIGINS].includes(origin)||new URL(route.request().url()).origin!==origin){await route.abort();throw Error('live_browser_unexpected_origin');}
  const response=await route.fetch({maxRedirects:0});
  if(response.status()>=300&&response.status()<400){await route.abort();throw Error('live_browser_unexpected_redirect');}
  await route.fulfill({response});
}
async function main(){
  const options=liveBrowserOptions(process.argv.slice(2),process.env.CI);
  process.loadEnvFile('.env.local');
  if(!process.env.TESTER_PASSCODE||!process.env.GEMINI_API_KEY)throw new Error('live_browser_missing_configuration');
  const {spawn}=await import('node:child_process');
  const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test','--config','playwright.live.config.ts'],{
    stdio:'inherit',env:{...process.env,ALO_LIVE_BROWSER:'1',ALO_LIVE_URL:options.baseURL,ALO_LIVE_CASE:options.only,ALO_LIVE_EVIDENCE:options.evidence,PLAYWRIGHT_NO_COPY_PROMPT:'1'},
  });
  child.on('error',()=>{process.exitCode=1;process.stderr.write('Live browser process failed.\n');});
  child.on('exit',code=>{process.exitCode=code??1;});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{
  const code=error instanceof Error&&/^live_browser_[a-z_]+$/.test(error.message)?error.message:'live_browser_failed';
  process.stderr.write(`${code}\n`);process.exitCode=1;
});
