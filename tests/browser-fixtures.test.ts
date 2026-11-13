import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const {register}=vi.hoisted(()=>({register:vi.fn()}));
vi.mock('@playwright/test',()=>({test:{extend:register},expect:{}}));

type MockRoute={request:()=>{url:()=>string;method:()=>string};fetch:ReturnType<typeof vi.fn>;fulfill:ReturnType<typeof vi.fn>;abort:ReturnType<typeof vi.fn>;continue:ReturnType<typeof vi.fn>};
type MockSocket={url:()=>string;close:ReturnType<typeof vi.fn>;connectToServer:ReturnType<typeof vi.fn>};
const origin='https://alo-next.d0deh7.workers.dev';

beforeEach(()=>{vi.stubEnv('SELF_REVIEW','before');vi.resetModules();register.mockClear();});
afterEach(()=>vi.unstubAllEnvs());

async function withGuard(run:(http:(route:MockRoute)=>Promise<unknown>,socket:(socket:MockSocket)=>void,blocked:string[])=>Promise<void>){
  await import('./browser-fixtures');
  let http:((route:MockRoute)=>Promise<unknown>)|undefined,socket:((socket:MockSocket)=>void)|undefined;
  const context={
    route:vi.fn(async(_pattern:string,handler:typeof http)=>{http=handler;}),
    routeWebSocket:vi.fn(async(_pattern:string,handler:typeof socket)=>{socket=handler;}),
    unrouteAll:vi.fn(async()=>{}),
  };
  const setup=register.mock.calls[0][0].blockedNetwork[0] as (deps:{context:typeof context},use:(blocked:string[])=>Promise<void>)=>Promise<void>;
  await setup({context},async blocked=>{expect(http).toBeDefined();expect(socket).toBeDefined();await run(http!,socket!,blocked);});
  expect(context.unrouteAll).toHaveBeenCalledExactlyOnceWith({behavior:'wait'});
}

function route(url:string,method='GET',status=200):MockRoute{
  return{request:()=>({url:()=>url,method:()=>method}),fetch:vi.fn(async()=>({status:()=>status})),fulfill:vi.fn(async()=>{}),abort:vi.fn(async()=>{}),continue:vi.fn(async()=>{})};
}

it('limits the native connection-reset retry to already-allowed public GET/HEAD reads',async()=>{
  await withGuard(async(http,_socket,blocked)=>{
    for(const [path,method] of [['/_next/static/chunks/fixture.js','GET'],['/manifest.webmanifest','HEAD'],['/terms','GET']]){
      const request=route(origin+path,method);await http(request);
      expect(request.fetch).toHaveBeenCalledExactlyOnceWith({maxRedirects:0,maxRetries:1});
      expect(request.fulfill).toHaveBeenCalledOnce();expect(request.abort).not.toHaveBeenCalled();expect(request.continue).not.toHaveBeenCalled();
    }
    expect(blocked).toEqual([]);
  });
});

it('never fetches or retries API, mutating, foreign-origin or provider requests',async()=>{
  await withGuard(async(http,socket,blocked)=>{
    const forbidden=[[origin+'/api/access','GET'],[origin+'/api/session','POST'],[origin+'/api','HEAD'],[origin+'/','POST'],['http://localhost:3000/','GET'],['https://example.invalid/asset.js','GET'],['https://generativelanguage.googleapis.com/v1/fixture','GET']];
    for(const [url,method] of forbidden){
      const request=route(url,method);await http(request);
      expect(request.fetch).not.toHaveBeenCalled();expect(request.fulfill).not.toHaveBeenCalled();expect(request.continue).not.toHaveBeenCalled();expect(request.abort).toHaveBeenCalledExactlyOnceWith('blockedbyclient');
    }
    const provider={url:()=> 'wss://generativelanguage.googleapis.com/fixture',close:vi.fn(),connectToServer:vi.fn()};socket(provider);
    expect(provider.connectToServer).not.toHaveBeenCalled();expect(provider.close).toHaveBeenCalledExactlyOnceWith({code:1008,reason:'External network disabled in tests'});
    expect(blocked).toEqual([...forbidden.map(()=>'http'),'websocket']);
  });
});

it('keeps redirects blocked and does not add an HTTP-error retry loop',async()=>{
  await withGuard(async(http,_socket,blocked)=>{
    const redirect=route(origin+'/terms','GET',302);await http(redirect);
    expect(redirect.fetch).toHaveBeenCalledExactlyOnceWith({maxRedirects:0,maxRetries:1});expect(redirect.fulfill).not.toHaveBeenCalled();expect(redirect.abort).toHaveBeenCalledExactlyOnceWith('blockedbyclient');
    const unavailable=route(origin+'/_next/static/chunks/fixture.js','GET',503);await http(unavailable);
    expect(unavailable.fetch).toHaveBeenCalledOnce();expect(unavailable.fulfill).toHaveBeenCalledOnce();expect(unavailable.abort).not.toHaveBeenCalled();
    expect(blocked).toEqual(['redirect']);
  });
});
