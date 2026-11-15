import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {afterEach, expect, it, vi} from 'vitest';

type WorkerEvent = { request?:{url:string;method:string;mode:string}; waitUntil?:(value:Promise<unknown>)=>void; respondWith?:(value:Promise<Response>)=>void };
function worker() {
  const origin='https://test.example';
  const listeners:Record<string,(event:WorkerEvent)=>void>={};
  const entries=new Map<string,Map<string,Response>>();
  const fetched:Request[]=[];
  const fetcher=vi.fn(async()=>new Response('online'));
  const skipWaiting=vi.fn(),claim=vi.fn();
  class WorkerRequest extends Request { constructor(path:string,options:RequestInit){super(new URL(path,origin),options);} }
  const cache={
    async open(key:string){
      if(!entries.has(key))entries.set(key,new Map());
      const contents=entries.get(key)!;
      return {async addAll(requests:Request[]){for(const request of requests){fetched.push(request);contents.set(new URL(request.url).pathname,new Response(new URL(request.url).pathname));}},async match(path:string){return contents.get(path)?.clone();}};
    },
    async keys(){return [...entries.keys()];},
    async delete(key:string){return entries.delete(key);},
  };
  runInNewContext(readFileSync('public/sw.js','utf8'),{self:{location:{origin},addEventListener:(type:string,listener:(event:WorkerEvent)=>void)=>listeners[type]=listener,skipWaiting,clients:{claim}},caches:cache,Request:WorkerRequest,Response,URL,fetch:fetcher});
  async function lifecycle(type:string){let pending:Promise<unknown>|undefined;listeners[type]({waitUntil:promise=>{pending=promise;}});await pending;}
  function request(path:string,mode='navigate',method='GET'){
    let result:Promise<Response>|undefined;
    listeners.fetch({request:{url:new URL(path,origin).href,method,mode},respondWith:response=>{result=response;}});return result;
  }
  return {lifecycle,request,entries,fetcher,fetched,skipWaiting,claim};
}
afterEach(()=>{vi.unstubAllGlobals();vi.resetModules();});
it('pre-caches only an explicit credential-free offline shell and never activates over live clients',async()=>{
  const w=worker();await w.lifecycle('install');
  expect(w.fetched.map(request=>new URL(request.url).pathname)).toEqual(['/offline.html','/offline.css','/offline.js','/icon.svg','/offline-fonts/latin.woff2','/offline-fonts/arabic.woff2']);
  expect(w.fetched.every(request=>request.credentials==='omit')).toBe(true);
  await w.lifecycle('activate');expect(w.skipWaiting).not.toHaveBeenCalled();expect(w.claim).not.toHaveBeenCalled();
});
it('uses an offline document only when navigation fails and never caches live pages',async()=>{
  const w=worker();await w.lifecycle('install');
  expect(await (await w.request('/debug'))!.text()).toBe('online');
  expect([...w.entries.values()][0].has('/debug')).toBe(false);
  w.fetcher.mockRejectedValue(new Error('offline'));
  expect(await (await w.request('/'))!.text()).toBe('/offline.html');
  expect(await (await w.request('/offline.css','cors'))!.text()).toBe('/offline.css');
});
it('does not intercept API, credential, audio, cross-origin or non-GET requests',async()=>{
  const w=worker();await w.lifecycle('install');w.fetcher.mockRejectedValue(new Error('offline'));
  expect(w.request('/api/session')).toBeUndefined();expect(w.request('/api/access','navigate')).toBeUndefined();
  expect(w.request('/api/session','cors','POST')).toBeUndefined();
  expect(w.request('/conversation.wav','cors')).toBeUndefined();expect(w.request('/icon.svg?token=private','cors')).toBeUndefined();
  expect(w.request('https://api.openai.com/v1/realtime','cors')).toBeUndefined();
  expect(w.fetcher).not.toHaveBeenCalled();
});
it('removes only obsolete Aloo and pre-rename offline caches upon normal activation',async()=>{
  const w=worker();
  for(const name of ['alo-offline-older','tarjimak-offline-older','other-app','tarjimak-other-data','other-alo-offline-data'])w.entries.set(name,new Map());
  await w.lifecycle('install');
  const current=[...w.entries.keys()].find(name=>name.startsWith('alo-offline-')&&name!=='alo-offline-older');
  expect(current).toBeDefined();
  expect(w.entries.has('alo-offline-older')).toBe(true);expect(w.entries.has('tarjimak-offline-older')).toBe(true);
  await w.lifecycle('activate');
  expect(w.entries.has('alo-offline-older')).toBe(false);expect(w.entries.has('tarjimak-offline-older')).toBe(false);
  expect([...w.entries.keys()].sort()).toEqual([current,'other-app','tarjimak-other-data','other-alo-offline-data'].sort());
  expect(w.skipWaiting).not.toHaveBeenCalled();expect(w.claim).not.toHaveBeenCalled();
});
it('registers once per launch without messaging a waiting worker or reloading a page',async()=>{
  const postMessage=vi.fn();const register=vi.fn(async()=>({waiting:{postMessage}}));
  vi.stubGlobal('navigator',{serviceWorker:{register}});
  const {registerAppWorker}=await import('../src/browser/service-worker');
  expect(await Promise.all([registerAppWorker(),registerAppWorker()])).toEqual(['ready','ready']);
  expect(register).toHaveBeenCalledOnce();expect(register).toHaveBeenCalledWith('/sw.js',{scope:'/',updateViaCache:'none'});expect(postMessage).not.toHaveBeenCalled();
});
it('reports unsupported and failed registration, and permits an explicit retry',async()=>{
  vi.stubGlobal('navigator',{});const {registerAppWorker}=await import('../src/browser/service-worker');
  expect(await registerAppWorker()).toBe('unsupported');
  const register=vi.fn().mockRejectedValueOnce(new Error('blocked')).mockResolvedValue({});vi.stubGlobal('navigator',{serviceWorker:{register}});
  expect(await registerAppWorker()).toBe('failed');expect(await registerAppWorker()).toBe('ready');expect(register).toHaveBeenCalledTimes(2);
});

function offline(locale:string) {
  const nodes=Object.fromEntries(['heading','description','retry','error'].map(id=>[id,{textContent:'',hidden:false,disabled:false,addEventListener:vi.fn()}]));
  const meta={content:''};
  const doc={documentElement:{lang:'',dir:''},title:'',getElementById:(id:string)=>nodes[id],querySelector:(selector:string)=>selector==='meta[name=description]'?meta:null};
  const replace=vi.fn();const fetcher=vi.fn();
  runInNewContext(readFileSync('public/offline.js','utf8'),{document:doc,localStorage:{getItem:()=>locale},fetch:fetcher,AbortSignal,location:{pathname:'/privacy',href:'https://test.example/privacy',replace}});
  const click=nodes.retry.addEventListener.mock.calls[0][1] as ()=>Promise<void>;
  return {nodes,doc,meta,fetcher,replace,click};
}
it.each(['ar','en'])('localizes the offline shell and provides pending/error/retry states (%s)',async locale=>{
  const o=offline(locale);expect(o.doc.documentElement).toEqual({lang:locale,dir:locale==='ar'?'rtl':'ltr'});
  expect(o.nodes.heading.textContent).toBe(locale==='ar'?'غير متصل':'Offline');
  expect(o.meta.content).toBe(o.nodes.description.textContent);
  expect(o.meta.content.length).toBeGreaterThan(0);
  let reject!:(reason:unknown)=>void;o.fetcher.mockReturnValueOnce(new Promise((_,failure)=>{reject=failure;}));
  const retry=o.click();expect(o.nodes.retry.disabled).toBe(true);expect(o.nodes.error.hidden).toBe(true);
  reject(new Error('offline'));await retry;expect(o.nodes.retry.disabled).toBe(false);expect(o.nodes.error.hidden).toBe(false);
  o.fetcher.mockResolvedValueOnce({ok:true});await o.click();expect(o.replace).toHaveBeenCalledWith('https://test.example/privacy');
  expect(o.fetcher.mock.calls[0][0]).toBe('/manifest.webmanifest');expect(o.fetcher.mock.calls[0][1]).toMatchObject({method:'HEAD',cache:'no-store',credentials:'omit'});
});
