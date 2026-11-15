import {describe,expect,it,vi} from 'vitest';
import {spawnSync} from 'node:child_process';
import type {Browser,Route} from '@playwright/test';
import {AUTHORIZED_ORIGIN,parseArguments,publicRequestAllowed,publicRoute,runBrowserCheck} from '../scripts/deployed-browser-check.mjs';

const options={url:'https://alo-test.d0deh7.workers.dev',phase:'before-design'};
const manifest={url:options.url+'/manifest.webmanifest',data:JSON.stringify({id:'/',start_url:'/',scope:'/',display:'standalone',name:'ألوو',short_name:'Aloo',icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'}]}),errors:[]};
function fixture(overrides:{manifest?:unknown;installability?:unknown;unsafeScreenshot?:boolean;failure?:boolean;cleanupFailure?:boolean;workerResponse?:boolean}={}){
  const calls:string[]=[];
  const page={setDefaultTimeout:vi.fn(),goto:vi.fn(async()=>{calls.push('goto');if(overrides.failure)throw Error('fixture-secret transcript');return {status:()=>200,fromServiceWorker:()=>overrides.workerResponse!==false};}),reload:vi.fn(async()=>{calls.push('reload');}),waitForFunction:vi.fn(async()=>{}),locator:vi.fn(()=>({waitFor:vi.fn(async()=>{})})),screenshot:vi.fn(async()=>{}),evaluate:vi.fn(async(fn:()=>unknown)=>{
    const code=String(fn);
    if(code.includes('querySelectorAll'))return !overrides.unsafeScreenshot;
    if(code.includes('caches.keys'))return {controlled:true,expectedWorker:true,cacheCount:1,cacheEntryCount:6,onlyOfflineAssets:true,allOfflineAssets:true};
    if(code.includes('offline-page'))return {networkOffline:true,controlled:true,dedicatedShell:true,heading:true,retry:true,noConversation:true};
    throw Error('unexpected fixture evaluation');
  })};
  const cdp={send:vi.fn(async(method:string)=>method==='Page.getAppManifest'?(overrides.manifest??manifest):method==='Page.getInstallabilityErrors'?(overrides.installability??{installabilityErrors:[]}):{}),detach:vi.fn(async()=>{})};
  const context={route:vi.fn(async()=>{}),routeWebSocket:vi.fn(async()=>{}),newPage:vi.fn(async()=>page),newCDPSession:vi.fn(async()=>cdp),setOffline:vi.fn(async()=>{calls.push('offline');}),close:vi.fn(async()=>{})};
  const browser={newContext:vi.fn(async()=>context),close:vi.fn(async()=>{if(overrides.cleanupFailure)throw Error('secret cleanup detail');})};
  return {calls,page,cdp,context,browser,launch:async()=>browser as unknown as Browser};
}

describe('credential-free deployed Chromium check',()=>{
  it('pins redesign requests to the isolated target and cannot cross into the existing deployment',()=>{
    const preview='https://alo-next.d0deh7.workers.dev';
    expect(parseArguments(['--url',preview,'--phase','fix'])).toMatchObject({url:preview,phase:'fix'});
    expect(parseArguments(['--url',preview,'--phase','layout'])).toMatchObject({url:preview,phase:'layout'});
    expect(()=>parseArguments(['--url',options.url,'--phase','layout'])).toThrow('origin_phase_mismatch');
    expect(()=>parseArguments(['--url',options.url,'--phase','fix'])).toThrow('origin_phase_mismatch');
    expect(parseArguments(['--url',preview,'--phase','redesign'])).toEqual({url:preview,phase:'redesign'});
    expect(()=>parseArguments(['--url',preview,'--phase','after-polish'])).toThrow('origin_phase_mismatch');
    expect(()=>parseArguments(['--url',options.url,'--phase','redesign'])).toThrow('origin_phase_mismatch');
    expect(publicRequestAllowed(preview+'/sw.js','GET',preview)).toBe(true);
    expect(publicRequestAllowed(options.url+'/sw.js','GET',preview)).toBe(false);
    expect(publicRequestAllowed(preview+'/api/session','GET',preview)).toBe(false);
  });
  it('requires the exact authorized HTTPS origin and an explicit fixed evidence phase',()=>{
    expect(AUTHORIZED_ORIGIN).toBe(options.url);
    expect(parseArguments(['--url',options.url,'--phase','before-design'])).toEqual(options);
    expect(parseArguments(['--url',options.url,'--phase','after-polish'])).toEqual({...options,phase:'after-polish'});
    for(const url of ['http://alo-test.d0deh7.workers.dev','https://other.d0deh7.workers.dev',options.url+'/path',options.url+'/?key=secret','https://user:secret@alo-test.d0deh7.workers.dev',options.url+':8443'])expect(()=>parseArguments(['--url',url,'--phase','before-design'])).toThrow();
    for(const args of [[],['--url',options.url],['--url',options.url,'--phase','../elsewhere'],['--url',options.url,'--phase','before-design','--phase','after-design'],['--url',options.url,'--phase','before-design','--live']])expect(()=>parseArguments(args)).toThrow();
  });
  it('imports inertly and refuses an unflagged CLI with environment and all network disabled',()=>{
    const guard=`process.loadEnvFile=()=>{throw Error('environment forbidden')};globalThis.fetch=()=>{throw Error('network forbidden')};process.env=new Proxy(process.env,{get(t,k){if(/API_KEY|PASSCODE/.test(String(k)))throw Error('credential forbidden');return Reflect.get(t,k)}});`;
    const child=spawnSync(process.execPath,['--experimental-strip-types','--import','./tests/no-external-network.ts','--input-type=module','-e',guard+`await import('./scripts/deployed-browser-check.mjs');console.log('inert');`],{encoding:'utf8',timeout:10000});
    expect(child.status,child.stderr).toBe(0);expect(child.stdout.trim()).toBe('inert');
    const invalid=spawnSync(process.execPath,['scripts/deployed-browser-check.mjs'],{encoding:'utf8',timeout:10000});
    expect(invalid.status).toBe(1);expect(invalid.stderr.trim()).toBe('Public browser check failed; no page content or credentials logged.');
  });
  it('allows only public static requests, never API/provider/auth or unsafe URL forms',()=>{
    for(const path of ['/','/sw.js','/manifest.webmanifest','/offline.html','/offline.css','/offline.js','/icon.svg','/offline-fonts/arabic.woff2','/_next/static/chunks/app-abc.js'])expect(publicRequestAllowed(options.url+path,'GET')).toBe(true);
    for(const url of [options.url+'/api/access',options.url+'/api/session',options.url+'/api%2fsession',options.url+'/_next/static/%2e%2e%2fapi/access','https://api.openai.com/v1/realtime','wss://generativelanguage.googleapis.com/ws',options.url+'/debug',options.url+'/?token=secret',options.url+'/unknown.js'])expect(publicRequestAllowed(url,'GET')).toBe(false);
    expect(publicRequestAllowed(options.url,'POST')).toBe(false);
  });
  it('aborts blocked/offline traffic before fetch and never follows redirects or forwards credentials',async()=>{
    const state={offline:false,allowedRequests:0,blockedApiRequests:0,blockedOtherRequests:0,blockedWebSockets:0,rejectedRedirects:0,requestFailures:0};
    const request={url:()=>options.url+'/',method:()=> 'GET',headers:()=>({accept:'text/html',authorization:'Bearer secret',cookie:'passcode=secret','x-secret':'secret'})};
    const response={status:()=>302,headers:()=>({'set-cookie':'secret'})};
    const route={request:()=>request,abort:vi.fn(async()=>{}),fetch:vi.fn(async()=>response),fulfill:vi.fn(async()=>{})};
    await publicRoute(state)(route as unknown as Route);
    expect(route.fetch).toHaveBeenCalledWith(expect.objectContaining({maxRedirects:0,headers:{accept:'text/html',authorization:'',cookie:''}}));
    expect(route.abort).toHaveBeenCalledOnce();expect(route.fulfill).not.toHaveBeenCalled();expect(state.rejectedRedirects).toBe(1);
    route.fetch.mockClear();request.url=()=>options.url+'/api/access';await publicRoute(state)(route as unknown as Route);
    expect(route.fetch).not.toHaveBeenCalled();expect(state.blockedApiRequests).toBe(1);
    request.url=()=>options.url+'/';state.offline=true;await publicRoute(state)(route as unknown as Route);expect(route.fetch).not.toHaveBeenCalled();
  });
  it('checks native manifest/installability then controlled reload and network-offline navigation',async()=>{
    const f=fixture();const report=await runBrowserCheck(options,f.launch);
    expect(report.passed).toBe(true);expect(report.providerCalls).toBe(0);expect(report.apiRequestsSent).toBe(0);
    expect(f.cdp.send.mock.calls.map(([method])=>method)).toEqual(['Page.enable','Page.getAppManifest','Page.getInstallabilityErrors','Network.overrideNetworkState']);
    expect(f.cdp.send).toHaveBeenLastCalledWith('Network.overrideNetworkState',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    expect(report.offlineFromServiceWorker).toBe(true);expect(report.offlineRequestsSent).toBe(0);
    expect(f.calls).toEqual(['goto','reload','offline','goto']);expect(f.context.setOffline).toHaveBeenCalledWith(true);
    expect(f.page.screenshot).toHaveBeenCalledTimes(2);expect(f.browser.close).toHaveBeenCalledOnce();expect(f.context.close).toHaveBeenCalledOnce();
    expect(report.limitations).toContain('Desktop Chromium');expect(JSON.stringify(report)).not.toContain('ألوو');
  });
  it('does not accept a matching offline page unless the native response came from its worker',async()=>{
    const report=await runBrowserCheck(options,fixture({workerResponse:false}).launch);
    expect(report.offlineShell).toBe(true);expect(report.offlineFromServiceWorker).toBe(false);expect(report.passed).toBe(false);
  });
  it('fails manifest/installability errors without persisting raw diagnostic data',async()=>{
    const f=fixture({manifest:{...manifest,errors:[{message:'fixture-secret transcript',critical:1}]},installability:{installabilityErrors:[{errorId:'manifest-missing-suitable-icon',errorArguments:[{name:'secret',value:'fixture-secret'}]},{errorId:'fixture-secret'}]}});
    const report=await runBrowserCheck(options,f.launch);
    expect(report.passed).toBe(false);expect(report.manifest.errorCount).toBe(1);expect(report.installability.errorIds).toEqual(['manifest-missing-suitable-icon','unrecognized-installability-error']);
    expect(JSON.stringify(report)).not.toMatch(/fixture-secret|transcript|errorArguments/);
  });
  it('refuses screenshots with filled fields, sanitizes failures, and always closes its browser',async()=>{
    const unsafe=fixture({unsafeScreenshot:true});const report=await runBrowserCheck(options,unsafe.launch);
    expect(report.passed).toBe(false);expect(unsafe.page.screenshot).not.toHaveBeenCalled();expect(unsafe.browser.close).toHaveBeenCalledOnce();
    const failed=fixture({failure:true});const failure=await runBrowserCheck(options,failed.launch);
    expect(failure.error).toBe('browser_check_failed');expect(JSON.stringify(failure)).not.toMatch(/fixture-secret|transcript/);expect(failed.browser.close).toHaveBeenCalledOnce();
    const cleanup=await runBrowserCheck(options,fixture({cleanupFailure:true}).launch);expect(cleanup.passed).toBe(false);expect(cleanup.error).toBe('browser_cleanup_failed');
  });
});
