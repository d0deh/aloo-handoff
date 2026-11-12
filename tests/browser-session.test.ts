import {afterEach, expect, it, vi} from 'vitest';
import {requestCredentials} from '../src/browser/session';
const settings={provider:'gemini',a:'ar',b:'en',mode:'hold'} as const;
afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers();});
it('maps server credentials to the opposite speaker without changing the request pair',async()=>{
  const fetcher=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({toA:{token:'fixture-ar'},toB:{token:'fixture-en'}})));
  expect(await requestCredentials(settings,fetcher)).toEqual({a:{token:'fixture-en'},b:{token:'fixture-ar'}});
  expect(fetcher.mock.calls[0][0]).toBe('/api/session');
  expect(fetcher.mock.calls[0][1]).toMatchObject({method:'POST',body:JSON.stringify(settings)});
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
  const pending=requestCredentials(settings,fetcher).finally(()=>{settled=true;});
  const rejected=expect(pending).rejects.toThrow('connection_timeout');
  await vi.advanceTimersByTimeAsync(19999);expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);await rejected;expect(timeout).toHaveBeenCalledWith(20000);
});
it('preserves actionable server access errors and rejects invalid response bodies',async()=>{
  await expect(requestCredentials(settings,vi.fn(async()=>new Response(JSON.stringify({error:'tester_access_required'}),{status:401})))).rejects.toThrow('tester_access_required');
  await expect(requestCredentials(settings,vi.fn(async()=>new Response('invalid-json')))).rejects.toThrow();
});
