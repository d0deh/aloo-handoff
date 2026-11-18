import {afterEach,describe,it,expect,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {parsePair,mintCredentials} from '../src/server/session';
import {POST} from '../src/app/api/session/route';
import {geminiInstruction} from '../src/providers/gemini-instruction';

afterEach(()=>{
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
describe('session boundary',()=>{
  it('validates the optional replacement direction without forwarding unknown fields',()=>{
    expect(parsePair({provider:'gemini',a:'ar',b:'en',side:'a',uses:99})).toEqual({provider:'gemini',a:'ar',b:'en',side:'a'});
    for(const side of [null,'en','both',0,{},['a']])expect(()=>parsePair({provider:'gemini',a:'ar',b:'en',side})).toThrow('invalid_request');
  });
  it('rejects impossible two-way OpenAI Arabic and identical pairs',()=>{
    expect(()=>parsePair({provider:'openai',a:'ar',b:'en'})).toThrow('unsupported_pair');
    expect(()=>parsePair({provider:'gemini',a:'ar',b:'ar'})).toThrow('unsupported_pair');
    expect(parsePair({provider:'gemini',a:'ar',b:'zh'})).toEqual({provider:'gemini',a:'ar',b:'zh'});
  });
  it('uses constrained raw Gemini schema and only returns ephemeral names',async()=>{
    const f=vi.fn().mockResolvedValue(new Response(JSON.stringify({name:'auth_tokens/ephemeral'})));
    const [c]=await mintCredentials('gemini',['zh'],'server-secret',f);
    expect(c.token).toBe('auth_tokens/ephemeral');
    expect(JSON.stringify(c)).not.toContain('server-secret');
    const payload=JSON.parse(f.mock.calls[0][1].body);
    expect(payload.uses).toBe(1);
    expect(payload.bidiGenerateContentSetup.generationConfig.translationConfig.targetLanguageCode).toBe('zh-Hans');
    expect(payload.bidiGenerateContentSetup.inputAudioTranscription).toEqual({});
    expect(payload.liveConnectConstraints).toBeUndefined();
  });
  it('uses dedicated OpenAI translation secret endpoint and redacts errors',async()=>{
    const expiresAt=Math.floor(Date.now()/1000)+60;
    const f=vi.fn().mockResolvedValue(new Response(JSON.stringify({value:'ek_short',expires_at:expiresAt})));
    const [c]=await mintCredentials('openai',['en'],'server-secret',f);
    expect(c.expiresAt).toBe(expiresAt*1000);
    expect(f.mock.calls[0][0]).toContain('/realtime/translations/client_secrets');
    expect(JSON.parse(f.mock.calls[0][1].body).session.audio.input.transcription.model).toBe('gpt-realtime-whisper');
    f.mockResolvedValue(new Response('server-secret private error',{status:401}));
    await expect(mintCredentials('openai',['en'],'server-secret',f)).rejects.toThrow('provider_access_denied');
  });

  it.each(['gemini','openai'] as const)('rejects redirects during %s credential issuance', async provider => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, {status:307, headers:{Location:'/moved'}}));
    await expect(mintCredentials(provider, ['en'], 'fixture', fetcher)).rejects.toThrow('provider_unavailable');
    expect(fetcher.mock.calls[0][1].redirect).toBe('manual');
  });

  it('sends a fresh nonpersonal hashed safety identifier for each OpenAI mint invocation',async()=>{
    const expiresAt=Math.floor(Date.now()/1000)+60;
    const fetcher=vi.fn().mockImplementation(async()=>new Response(JSON.stringify({value:'ek_fixture',expires_at:expiresAt})));
    const credentials=await mintCredentials('openai',['en','zh'],'fixture-secret',fetcher);
    await mintCredentials('openai',['en'],'fixture-secret',fetcher);
    const ids=fetcher.mock.calls.map(([,options])=>options.headers['OpenAI-Safety-Identifier']);
    expect(ids[0]).toMatch(/^[a-f0-9]{64}$/);
    expect(ids[1]).toBe(ids[0]);expect(ids[2]).not.toBe(ids[0]);
    expect(JSON.stringify(credentials)).not.toContain(ids[0]);
    expect(ids[0]).not.toContain('fixture-secret');
  });

  it('rejects malformed credentials and never returns a server key as a token',async()=>{
    for(const response of [{name:'server-secret'},{name:'not-a-token'},null,[],{name:42}]){
      const f=vi.fn().mockResolvedValue(new Response(JSON.stringify(response)));
      await expect(mintCredentials('gemini',['en'],'server-secret',f)).rejects.toThrow('provider_unavailable');
    }
    const f=vi.fn().mockResolvedValue(new Response(JSON.stringify({value:'ek_short'})));
    await expect(mintCredentials('openai',['en'],'server-secret',f)).rejects.toThrow('provider_unavailable');
  });

  it('locks both Gemini directions separately with transcription and short expiry',async()=>{
    const f=vi.fn().mockImplementation(async()=>new Response(JSON.stringify({name:'auth_tokens/ephemeral'})));
    const credentials=await mintCredentials('gemini',['en','ar'],'server-secret',f);
    expect(credentials.map(value=>value.target)).toEqual(['en','ar']);
    for(let index=0;index<2;index++){
      const [url,options]=f.mock.calls[index];
      expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/auth_tokens');
      expect(options.headers['x-goog-api-key']).toBe('server-secret');
      expect(options.cache).toBe('no-store');
      const payload=JSON.parse(options.body);
      const setup=payload.bidiGenerateContentSetup;
      expect(setup.model).toBe('models/gemini-3.5-live-translate-preview');
      expect(setup.generationConfig.translationConfig).toEqual({targetLanguageCode:['en','ar'][index],echoTargetLanguage:false});
      expect(setup.systemInstruction).toEqual({parts:[{text:geminiInstruction((['en','ar'] as const)[index])}]});
      expect(setup.outputAudioTranscription).toEqual({});
      expect(setup.sessionResumption).toEqual({});
      expect(setup.generationConfig.inputAudioTranscription).toBeUndefined();
      expect(new Date(payload.newSessionExpireTime).getTime()-Date.now()).toBeGreaterThan(50000);
      expect(new Date(payload.expireTime).getTime()-Date.now()).toBeLessThanOrEqual(30*60000);
    }
  });
});

function request(body: string, headers: Record<string,string> = {}) {
  return new NextRequest('https://alo.example/api/session',{
    method:'POST',headers:{origin:'https://alo.example','content-type':'application/json',...headers},body,
  });
}

describe('session HTTP boundary',()=>{
  it('rejects cross-origin and malformed requests before contacting providers',async()=>{
    const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
    const pair=JSON.stringify({provider:'gemini',a:'ar',b:'en'});
    expect((await POST(request(pair,{origin:'https://other.example'}))).status).toBe(403);
    expect((await POST(request(pair,{'sec-fetch-site':'cross-site'}))).status).toBe(403);
    expect((await POST(request(pair,{'content-type':'application/json-invalid'}))).status).toBe(415);
    expect((await POST(request('{broken'))).status).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('enforces request bytes before parsing or provider calls',async()=>{
    const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);
    const response=await POST(request(JSON.stringify({padding:'ع'.repeat(600)})));
    expect(response.status).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('returns the two ephemeral directions without server credentials and forbids caching',async()=>{
    vi.stubEnv('GEMINI_API_KEY','fixture-server-secret');
    const fetcher=vi.fn().mockImplementation(async()=>new Response(JSON.stringify({name:'auth_tokens/fixture'})));
    vi.stubGlobal('fetch',fetcher);
    const response=await POST(request(JSON.stringify({provider:'gemini',a:'ar',b:'en'})));
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store, private');
    expect(response.headers.get('Pragma')).toBe('no-cache');
    const body=await response.text();
    expect(body).not.toContain('fixture-server-secret');
    const data=JSON.parse(body);
    expect(data.toB.target).toBe('en');expect(data.toA.target).toBe('ar');
    expect(data.toA.token).toBe('auth_tokens/fixture');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('sanitizes upstream errors and rejects unsupported pairs',async()=>{
    vi.stubEnv('GEMINI_API_KEY','fixture-server-secret');
    const fetcher=vi.fn().mockImplementation(async()=>new Response('fixture-server-secret private upstream error',{status:403}));
    vi.stubGlobal('fetch',fetcher);
    const invalid=await POST(request(JSON.stringify({provider:'openai',a:'ar',b:'en'})));
    expect(invalid.status).toBe(400);expect(fetcher).not.toHaveBeenCalled();
    const response=await POST(request(JSON.stringify({provider:'gemini',a:'ar',b:'en'})));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({error:'provider_access_denied'});
  });
});
