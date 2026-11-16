import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
import {AccessForm} from '../src/app/access-form';
import {GET} from '../src/app/api/access/route';
import {ACCESS_COOKIE,ACCESS_SECONDS,signAccess} from '../src/server/access';

afterEach(()=>vi.unstubAllEnvs());
it.each(['ar','en'] as const)('explicitly associates the %s passcode label and field',locale=>{
  const html=renderToStaticMarkup(createElement(AccessForm,{locale,onAccess:()=>{},onCancel:()=>{}}));
  const label=html.match(/<label for="([^"]+)"/);
  expect(label).not.toBeNull();expect(html).toContain(`<input id="${label![1]}"`);
  expect(html).toContain(locale==='ar'?'رمز الدخول':'Passcode');expect(html).toContain('type="password"');
});
it('returns a normal private status response for absent, forged and expired access cookies',async()=>{
  vi.stubEnv('NODE_ENV','production');vi.stubEnv('TESTER_PASSCODE','fixture-only-pass');
  vi.stubEnv('OPENAI_API_KEY','');vi.stubEnv('GEMINI_API_KEY','fixture-only-key');
  const expired=signAccess('fixture-only-pass',Date.now()-(ACCESS_SECONDS+1)*1000);
  for(const cookie of ['', 'forged',expired]){
    const response=await GET(new NextRequest('https://fixture.example/api/access',{headers:cookie?{cookie:`${ACCESS_COOKIE}=${cookie}`}:{}}));
    expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('no-store, private');
    expect(response.headers.has('set-cookie')).toBe(false);
    expect(await response.json()).toEqual({access:false,providers:{openai:false,gemini:true,'gpt-live':false}});
  }
});
