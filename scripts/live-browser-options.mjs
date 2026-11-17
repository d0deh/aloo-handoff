// Import-safe helpers shared by Playwright's CommonJS loader and the ESM CLI.
// No import.meta, environment access, credential reads or execution on import.
import {DEPLOYMENT_ORIGINS,DEPLOYMENT_TARGETS} from './deployment-targets.mjs';
export const LAYOUT_LIVE_CASES=['layout-six-hold','layout-six-auto','layout-cold-ar-hold','layout-cold-ar-auto','layout-six-pacing','layout-onset-en-hold','layout-onset-ar-hold','layout-onset-en-auto','layout-onset-ar-auto','layout-ten-interrupt'];
const VOICE_PHASES=['voice-before','voice-after','voice-saudi'];
// V1 compares the fixed and adaptive Gemini turn endings on the preview.
const V1_PHASES=['v1-fixed','v1-adaptive'];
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
    if(arg==='--track-evidence'){Object.assign(options,{trackEvidence:true});continue;}
    if(arg==='--url') {
      const url=new URL(args[++index]);
      if(!DEPLOYMENT_ORIGINS.includes(url.origin)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw new Error('live_browser_invalid_url');
      options.baseURL=url.origin;
    } else if(arg==='--case') {
      const name=args[++index];
      if(!['en-ar-hold','ar-en-hold','en-ar-auto','en-ar-six','en-ar-iphone','ar-en-android','uncle-tap','voice-pair',...LAYOUT_LIVE_CASES].includes(name))throw new Error('live_browser_invalid_case');
      options.only=name;
    } else if(arg==='--evidence') {
      const evidence=args[++index];
      if(!['before-design','after-design','redesign','fix-before','fix-part1','fix-final','layout-before','layout-after','layout-final','uncle-final',...VOICE_PHASES,...V1_PHASES].includes(evidence))throw new Error('live_browser_invalid_evidence');
      options.evidence=evidence;
    } else throw new Error('live_browser_invalid_argument');
  }
  if(['en-ar-iphone','ar-en-android'].includes(options.only)&&!options.evidence)throw new Error('live_browser_evidence_required');
  if(options.only==='voice-pair'||VOICE_PHASES.includes(options.evidence)){
    if(options.baseURL!==DEPLOYMENT_TARGETS['alo-next'].origin||options.only!=='voice-pair'||!VOICE_PHASES.includes(options.evidence))throw Error('live_browser_voice_scope');
  }else if(options.only==='uncle-tap'||options.evidence==='uncle-final'){
    if(options.baseURL!==DEPLOYMENT_TARGETS['alo-next'].origin||options.only!=='uncle-tap'||options.evidence!=='uncle-final')throw Error('live_browser_uncle_scope');
  }else if(options.evidence.startsWith('layout-')||LAYOUT_LIVE_CASES.includes(options.only)){
    if(options.baseURL!==DEPLOYMENT_TARGETS['alo-next'].origin||!options.evidence.startsWith('layout-')||!LAYOUT_LIVE_CASES.includes(options.only))throw Error('live_browser_layout_scope');
    if(options.only==='layout-ten-interrupt'&&options.evidence!=='layout-final')throw Error('live_browser_layout_scope');
    if((options.only==='layout-six-pacing'||options.only.startsWith('layout-onset-'))&&options.evidence==='layout-before')throw Error('live_browser_layout_scope');
  }else if(V1_PHASES.includes(options.evidence)){
    if(options.baseURL!==DEPLOYMENT_TARGETS['alo-next'].origin||!['en-ar-hold','ar-en-hold'].includes(options.only))throw Error('live_browser_v1_scope');
  }else if(options.evidence.startsWith('fix-')){
    if(options.baseURL!==DEPLOYMENT_TARGETS['alo-next'].origin||!['en-ar-hold','ar-en-hold','en-ar-auto','en-ar-six'].includes(options.only))throw Error('live_browser_fix_scope');
  }else if(options.baseURL===DEPLOYMENT_TARGETS['alo-next'].origin||options.evidence==='redesign'){
    if(options.baseURL!==DEPLOYMENT_TARGETS['alo-next'].origin||options.evidence!=='redesign'||!['en-ar-hold','ar-en-hold'].includes(options.only))throw Error('live_browser_redesign_scope');
  }
  if(options.only==='en-ar-six'&&!options.evidence.startsWith('fix-'))throw Error('live_browser_fix_scope');
  return options;
}
export function liveSessionRequestAllowed(url,method,body,origin,source,target,mode) {
  if(url!==origin+'/api/session'||method!=='POST'||!['http://localhost:3100',...DEPLOYMENT_ORIGINS].includes(origin))return false;
  try { const value=JSON.parse(body);return value?.provider==='gemini'&&value.a===source&&value.b===target&&['hold','auto'].includes(mode)&&value.mode===mode&&Object.keys(value).every(key=>['provider','a','b','mode'].includes(key)); }
  catch { return false; }
}
/** Explicit mint count: pairs at start, exactly the pressed direction on renewal.
 * @param {string|null} replacementSide */
export function layoutSessionRequestCost(url,method,body,origin,a,b,mode,replacementSide=null){
  if(replacementSide===null)return liveSessionRequestAllowed(url,method,body,origin,a,b,mode)?2:0;
  if(origin!==DEPLOYMENT_TARGETS['alo-next'].origin||url!==origin+'/api/session'||method!=='POST'||mode!=='hold'||!['a','b'].includes(replacementSide))return 0;
  try{const value=JSON.parse(body);return value?.provider==='gemini'&&value.a===a&&value.b===b&&value.mode==='hold'&&value.side===replacementSide&&Object.keys(value).every(key=>['provider','a','b','mode','side'].includes(key))?1:0;}
  catch{return 0;}
}
/** App HTTP stays on the selected origin, including POST redirect boundaries.
 * @param {import('@playwright/test').Route} route */
export async function liveAppRequest(route,origin) {
  if(!['http://localhost:3100',...DEPLOYMENT_ORIGINS].includes(origin)||new URL(route.request().url()).origin!==origin){await route.abort();throw Error('live_browser_unexpected_origin');}
  const response=await route.fetch({maxRedirects:0});
  if(response.status()>=300&&response.status()<400){await route.abort();throw Error('live_browser_unexpected_redirect');}
  await route.fulfill({response});
}
