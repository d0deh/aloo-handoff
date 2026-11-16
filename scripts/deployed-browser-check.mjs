// Explicit public-shell check only. Importing does not read credentials or start a browser.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {qaEvidencePath} from './evidence-paths.mjs';
import {DEPLOYMENT_ORIGINS,DEPLOYMENT_TARGETS} from './deployment-targets.mjs';

export const AUTHORIZED_ORIGIN='https://alo-test.d0deh7.workers.dev';
const offlineAssets=['/offline.html','/offline.css','/offline.js','/icon.svg','/offline-fonts/latin.woff2','/offline-fonts/arabic.woff2'];
const publicPaths=new Set(['/', '/manifest.webmanifest','/sw.js','/capture-worklet.js','/openai-audio-worklet.js','/icon-192.png','/icon-512.png','/icon-maskable-512.png','/apple-touch-icon.png','/favicon.ico',...offlineAssets]);
const knownInstallabilityErrors=new Set(['no-manifest','manifest-empty','manifest-missing-name-or-short-name','manifest-missing-suitable-icon','manifest-missing-start-url','manifest-start-url-not-valid','manifest-display-not-supported','manifest-display-override-not-supported','no-matching-service-worker','not-from-secure-origin','no-icon-available','cannot-download-icon','no-acceptable-icon','not-in-main-frame','not-offline-capable','prefer-related-applications','already-installed','in-incognito','not-supported-on-platform']);

export function parseArguments(args){
  const options={url:'',phase:''};const seen=new Set();
  for(let i=0;i<args.length;i++){
    const flag=args[i];
    if(flag==='--track-evidence'&&!seen.has(flag)){seen.add(flag);Object.assign(options,{trackEvidence:true});continue;}
    if(!['--url','--phase'].includes(flag)||seen.has(flag)||!args[i+1]||args[i+1].startsWith('--'))throw Error('invalid_arguments');
    seen.add(flag);options[flag.slice(2)]=args[++i];
  }
  options.url=options.url.replace(/\/$/,'');
  if(!DEPLOYMENT_ORIGINS.includes(options.url))throw Error('unauthorized_origin');
  if(!['before-design','after-design','after-polish','redesign','fix','layout'].includes(options.phase))throw Error('invalid_phase');
  if((options.url===DEPLOYMENT_TARGETS['alo-next'].origin)!==(['redesign','fix','layout'].includes(options.phase)))throw Error('origin_phase_mismatch');
  return options;
}

export function publicRequestAllowed(value,method,origin=AUTHORIZED_ORIGIN){
  try{
    const url=new URL(value);
    return DEPLOYMENT_ORIGINS.includes(origin)&&['GET','HEAD'].includes(method)&&url.origin===origin&&!url.username&&!url.password&&!url.search&&!url.hash&&
      (publicPaths.has(url.pathname)||/^\/_next\/static\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(url.pathname));
  }catch{return false;}
}

/** Only this allowlist reaches the network. Fetch follows no redirects. API attempts
 * are aborted, and offline fetches fail before route.fetch (which ignores offline mode).
 * @param {{offline:boolean,allowedRequests:number,blockedApiRequests:number,blockedOtherRequests:number,blockedWebSockets:number,rejectedRedirects:number,requestFailures:number}} state */
export function publicRoute(state,origin=AUTHORIZED_ORIGIN){
  /** @param {import('@playwright/test').Route} route */
  return async route=>{
    const request=route.request();const url=request.url();
    if(state.offline||!publicRequestAllowed(url,request.method(),origin)){
      if(url.startsWith(origin+'/api/'))state.blockedApiRequests++;else state.blockedOtherRequests++;
      await route.abort('blockedbyclient');return;
    }
    // A new context has no credentials; explicitly empty these headers as a second boundary.
    const headers={authorization:'',cookie:''};
    for(const [name,value] of Object.entries(request.headers()))if(['accept','accept-language','user-agent'].includes(name))headers[name]=value;
    try{
      state.allowedRequests++;
      const response=await route.fetch({headers,maxRedirects:0,timeout:15000});
      if(response.status()>=300&&response.status()<400){state.rejectedRedirects++;await route.abort('blockedbyclient');return;}
      const responseHeaders={...response.headers()};delete responseHeaders['set-cookie'];
      await route.fulfill({response,headers:responseHeaders});
    }catch{state.requestFailures++;await route.abort('failed').catch(()=>{});}
  };
}

async function launchChromium(){
  const {chromium}=await import('@playwright/test');
  return chromium.launch({headless:true});
}
/** @param {import('@playwright/test').Page} page */
async function screenshotEmptyShell(page,path){
  const empty=await page.evaluate(()=>![...document.querySelectorAll('input,textarea')].some(element=>'value' in element&&!!element.value)&&!document.querySelector('.conversation'));
  if(!empty)throw Error('unsafe_screenshot');
  await page.screenshot({path,fullPage:true,animations:'disabled',caret:'hide'});
}

/** @param {{url:string,phase:string,trackEvidence?:boolean}} input
 * @param {()=>Promise<import('@playwright/test').Browser>} [launch] */
export async function runBrowserCheck(input,launch=launchChromium){
  const options=parseArguments(['--url',input.url,'--phase',input.phase,...(input.trackEvidence?['--track-evidence']:[])]);
  const directory=resolve(qaEvidencePath('deployed','trackEvidence' in options),options.phase);
  const traffic={offline:false,allowedRequests:0,blockedApiRequests:0,blockedOtherRequests:0,blockedWebSockets:0,rejectedRedirects:0,requestFailures:0};
  const report={checkedAt:new Date().toISOString(),origin:options.url,phase:options.phase,passed:false,providerCalls:0,apiRequestsSent:0,
    manifest:{present:false,errorCount:0,criticalErrorCount:0,expectedUrl:false,standalone:false},
    installability:{errorCount:0,errorIds:/** @type {string[]} */([])},
    serviceWorker:{controlled:false,expectedWorker:false,cacheCount:0,cacheEntryCount:0,onlyOfflineAssets:false,allOfflineAssets:false},
    offlineShell:false,offline:{networkOffline:false,controlled:false,dedicatedShell:false,heading:false,retry:false,noConversation:false},offlineFromServiceWorker:false,offlineRequestsSent:0,homeStatus:0,traffic,error:'',stage:'launch',
    limitations:'Desktop Chromium only. Browser manifest/installability diagnostics and an actual cached offline navigation do not establish iOS Safari, Android Chrome, physical-phone behavior, or a native installation. All API traffic and WebSockets are blocked; no provider or passcode check is performed.'};
  let browser,context,cdp;
  try{
    browser=await launch();
    context=await browser.newContext({serviceWorkers:'allow',viewport:{width:375,height:812},permissions:[],acceptDownloads:false});
    await context.route('**/*',publicRoute(traffic,options.url));
    await context.routeWebSocket('**/*',socket=>{traffic.blockedWebSockets++;socket.close();});
    const page=await context.newPage();page.setDefaultTimeout(20000);
    cdp=await context.newCDPSession(page);await cdp.send('Page.enable');
    report.stage='home';const home=await page.goto(options.url,{waitUntil:'networkidle',timeout:30000});report.homeStatus=home?.status()??0;
    report.stage='worker-activation';
    await page.waitForFunction(async()=>(await navigator.serviceWorker.getRegistration('/'))?.active?.state==='activated',null,{timeout:20000});
    // The app intentionally does not claim its first client; reload must acquire control.
    report.stage='worker-control';await page.reload({waitUntil:'networkidle',timeout:30000});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:20000});
    report.stage='manifest';
    const manifest=await cdp.send('Page.getAppManifest');
    report.manifest.errorCount=manifest.errors.length;
    report.manifest.criticalErrorCount=manifest.errors.filter(error=>error.critical).length;
    report.manifest.expectedUrl=manifest.url===options.url+'/manifest.webmanifest';
    // Retain only structural booleans, never manifest text or raw protocol diagnostics.
    try{
      const value=JSON.parse(manifest.data??'');
      report.manifest.present=!!value&&typeof value.name==='string'&&!!value.name&&typeof value.short_name==='string'&&!!value.short_name;
      report.manifest.standalone=value.id==='/'&&value.start_url==='/'&&value.scope==='/'&&value.display==='standalone';
    }catch{}
    const installability=await cdp.send('Page.getInstallabilityErrors');
    report.installability.errorCount=installability.installabilityErrors.length;
    report.installability.errorIds=installability.installabilityErrors.map(error=>knownInstallabilityErrors.has(error.errorId)?error.errorId:'unrecognized-installability-error');
    report.stage='offline-cache';
    report.serviceWorker=await page.evaluate(async({origin,assets})=>{
      const names=await caches.keys();const entries=[];
      for(const name of names)for(const request of await(await caches.open(name)).keys())entries.push(new URL(request.url));
      const controller=navigator.serviceWorker.controller;
      return {controlled:!!controller,expectedWorker:controller?.scriptURL===origin+'/sw.js',cacheCount:names.length,cacheEntryCount:entries.length,
        onlyOfflineAssets:entries.length>0&&entries.every(url=>url.origin===origin&&!url.search&&assets.includes(url.pathname)),
        allOfflineAssets:assets.every(path=>entries.some(url=>url.origin===origin&&url.pathname===path&&!url.search))};
    },{origin:options.url,assets:offlineAssets});
    await screenshotEmptyShell(page,resolve(directory,'browser-home.png'));
    report.stage='offline-navigation';traffic.offline=true;await context.setOffline(true);
    // Current Chromium exposes navigator state separately from network emulation.
    // Keep native offline mode and route-level denial, then explicitly match navigator state.
    await cdp.send('Network.overrideNetworkState',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    const requestsBeforeOffline=traffic.allowedRequests;
    const offlineResponse=await page.goto(options.url,{waitUntil:'load',timeout:20000});
    report.offlineFromServiceWorker=offlineResponse?.fromServiceWorker()===true;
    report.offlineRequestsSent=traffic.allowedRequests-requestsBeforeOffline;
    await page.locator('main.offline-page').waitFor({state:'visible',timeout:10000});
    report.offline=await page.evaluate(()=>({networkOffline:!navigator.onLine,controlled:!!navigator.serviceWorker.controller,dedicatedShell:!!document.querySelector('main.offline-page'),heading:!!document.querySelector('main.offline-page #heading'),retry:!!document.querySelector('main.offline-page #retry'),noConversation:!document.querySelector('.conversation')}));
    report.offlineShell=Object.values(report.offline).every(Boolean);
    await screenshotEmptyShell(page,resolve(directory,'browser-offline.png'));
    report.stage='complete';report.passed=report.homeStatus===200&&report.manifest.present&&report.manifest.expectedUrl&&report.manifest.standalone&&report.manifest.errorCount===0&&report.installability.errorCount===0&&
      report.serviceWorker.controlled&&report.serviceWorker.expectedWorker&&report.serviceWorker.onlyOfflineAssets&&report.serviceWorker.allOfflineAssets&&report.serviceWorker.cacheCount===1&&report.serviceWorker.cacheEntryCount===6&&report.offlineShell&&report.offlineFromServiceWorker&&report.offlineRequestsSent===0&&traffic.rejectedRedirects===0&&traffic.requestFailures===0&&traffic.blockedWebSockets===0;
  }catch{report.error='browser_check_failed';report.passed=false;}
  finally{
    await cdp?.detach().catch(()=>{});
    await context?.close().catch(()=>{});
    try{await browser?.close();}catch{report.error='browser_cleanup_failed';report.passed=false;}
  }
  return report;
}

export async function main(args=process.argv.slice(2)){
  const options=parseArguments(args);const directory=resolve(qaEvidencePath('deployed','trackEvidence' in options),options.phase);
  await mkdir(directory,{recursive:true});
  const report=await runBrowserCheck(options);
  const path=resolve(directory,'browser-installability.json');
  await writeFile(path,JSON.stringify(report,null,2)+'\n');
  console.log(`Public browser check: ${report.passed?'passed':'failed'}; safe report: ${path}`);
  if(!report.passed)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  main().catch(()=>{console.error('Public browser check failed; no page content or credentials logged.');process.exitCode=1;});
}
