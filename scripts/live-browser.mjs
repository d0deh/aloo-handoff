// Inert on import. Live traffic requires an explicit flag, outside CI.
import {pathToFileURL} from 'node:url';
import {liveBrowserOptions} from './live-browser-options.mjs';
export {liveBrowserOptions,liveSessionRequestAllowed,liveAppRequest} from './live-browser-options.mjs';
async function main(){
  const options=liveBrowserOptions(process.argv.slice(2),process.env.CI);
  process.loadEnvFile('.env.local');
  if(!process.env.TESTER_PASSCODE||!process.env.GEMINI_API_KEY)throw new Error('live_browser_missing_configuration');
  const {spawn}=await import('node:child_process');
  const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test','--config','playwright.live.config.ts'],{
    stdio:'inherit',env:{...process.env,ALO_LIVE_BROWSER:'1',ALO_LIVE_URL:options.baseURL,ALO_LIVE_CASE:options.only,ALO_LIVE_EVIDENCE:options.evidence,TRACK_EVIDENCE:'trackEvidence' in options?'1':'0',PLAYWRIGHT_NO_COPY_PROMPT:'1'},
  });
  child.on('error',()=>{process.exitCode=1;process.stderr.write('Live browser process failed.\n');});
  child.on('exit',code=>{process.exitCode=code??1;});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(error=>{
  const code=error instanceof Error&&/^live_browser_[a-z_]+$/.test(error.message)?error.message:'live_browser_failed';
  process.stderr.write(`${code}\n`);process.exitCode=1;
});
