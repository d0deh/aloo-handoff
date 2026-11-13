import {afterEach, expect, it, vi} from 'vitest';
import {CredentialRequestError,requestCredentials} from '../src/browser/session';
const settings={provider:'gemini',a:'ar',b:'en',mode:'hold'} as const;
afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers();});
it('maps server credentials to the opposite speaker without changing the request pair',async()=>{
  const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({toA:{token:'fixture-ar'},toB:{token:'fixture-en'}})));
  expect(await requestCredentials(settings,undefined,fetcher)).toEqual({a:{token:'fixture-en'},b:{token:'fixture-ar'}});
  expect(fetcher.mock.calls[0][0]).toBe('/api/session');
  expect(fetcher.mock.calls[0][1]).toMatchObject({method:'POST',body:JSON.stringify(settings)});
});
it.each(['a','b'] as const)('requests and returns only the %s speaker credential on replacement',async side=>{
  const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(side==='a'?{toB:{token:'fixture-en'}}:{toA:{token:'fixture-ar'}})));
  expect(await requestCredentials(settings,side,fetcher)).toEqual({[side]:{token:side==='a'?'fixture-en':'fixture-ar'}});
  expect(JSON.parse(fetcher.mock.calls[0][1]!.body as string)).toEqual({...settings,side});
});
it('aborts a stalled credential request after twenty seconds',async()=>{
  vi.useFakeTimers();
  const timeout=vi.spyOn(AbortSignal,'timeout').mockImplementation(ms=>{
    const controller=new AbortController();setTimeout(()=>controller.abort(),ms);return controller.signal;
  });
  const fetcher=vi.fn((_url:RequestInfo|URL,init?:RequestInit)=>new Promise<Response>((_resolve,reject)=>{
    init!.signal!.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError')));
  }));
  let settled=false;
  const pending=requestCredentials(settings,undefined,fetcher).finally(()=>{settled=true;});
  const rejected=expect(pending).rejects.toThrow('connection_timeout');
  await vi.advanceTimersByTimeAsync(19999);expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);await rejected;expect(timeout).toHaveBeenCalledWith(20000);
});
it('preserves actionable server access errors and rejects invalid response bodies',async()=>{
  await expect(requestCredentials(settings,undefined,vi.fn(async()=>new Response(JSON.stringify({error:'tester_access_required'}),{status:401})))).rejects.toThrow('tester_access_required');
  await expect(requestCredentials(settings,undefined,vi.fn(async()=>new Response('invalid-json')))).rejects.toThrow();
});
it('carries actual Retry-After seconds and HTTP dates without inventing a wait for invalid headers',async()=>{
  vi.useFakeTimers();vi.setSystemTime('2026-11-13T10:00:00Z');
  for(const [header,seconds] of [['137',137],['Fri, 13 Nov 2026 10:00:25 GMT',25],['0',0],['-1',undefined],['invalid',undefined],['9999999',undefined],[null,undefined]] as const){
    const fetcher=vi.fn(async()=>new Response(JSON.stringify({error:'rate_limited'}),{status:429,headers:header?{'Retry-After':header}:{}}));
    const error=await requestCredentials(settings,undefined,fetcher).catch(error=>error);
    expect(error).toBeInstanceOf(CredentialRequestError);
    expect(error).toMatchObject({message:'rate_limited',retryAfterSeconds:seconds});
  }
});
