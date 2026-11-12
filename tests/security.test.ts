import {afterEach,expect,it,vi} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import config from '../next.config';
import { staticAssetHeaders } from '../config/security-headers.mjs';
afterEach(()=>vi.unstubAllEnvs());
async function headers(){
  const rules=await config.headers!();
  return Object.fromEntries(rules.find(rule=>rule.source==='/(.*)')!.headers.map(header=>[header.key,header.value]));
}
it('marks every server module so Next rejects accidental client imports',()=>{
  const files=readdirSync('src/server').filter(file=>file.endsWith('.ts'));
  expect(files.length).toBeGreaterThanOrEqual(4);
  for(const file of files)expect(readFileSync(join('src/server',file),'utf8')).toMatch(/^import ['"]server-only['"];?/);
});
it('restricts production connections and execution without blocking app-owned workers or media',async()=>{
  vi.stubEnv('NODE_ENV','production');
  const values=await headers();const csp=values['Content-Security-Policy'];
  expect(csp).toBeDefined();
  const directives=Object.fromEntries(csp.split(';').filter(Boolean).map(part=>{const [key,...sources]=part.trim().split(/\s+/);return [key,sources];}));
  expect(directives['default-src']).toEqual(["'self'"]);
  expect(directives['connect-src']).toEqual(["'self'",'https://api.openai.com/v1/realtime/translations/calls','wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained']);
  expect(directives['script-src']).toEqual(["'self'","'unsafe-inline'"]);
  expect(directives['worker-src']).toEqual(["'self'"]);
  expect(directives['font-src']).toEqual(["'self'"]);
  expect(directives['media-src']).toEqual(["'self'",'blob:']);
  expect(directives['object-src']).toEqual(["'none'"]);
  expect(directives['frame-ancestors']).toEqual(["'none'"]);
  expect(directives['form-action']).toEqual(["'self'"]);
  expect(csp).not.toMatch(/unsafe-eval|https?: \*|localhost|127\.0\.0\.1/);
  expect(values['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
  expect(values['X-Content-Type-Options']).toBe('nosniff');
  expect(values['X-Frame-Options']).toBe('DENY');
  expect(values['Referrer-Policy']).toBe('no-referrer');
  expect(values['Permissions-Policy']).toContain('microphone=(self)');
  expect(values['Permissions-Policy']).toContain('screen-wake-lock=(self)');
});
it('confines eval and local HMR connection exceptions to development',async()=>{
  vi.stubEnv('NODE_ENV','development');
  const csp=(await headers())['Content-Security-Policy'];
  expect(csp).toContain("'unsafe-eval'");
  expect(csp).toContain('ws://localhost:3000');
  expect(csp).not.toContain('*');
});
it('keeps Cloudflare static headers identical to Next and prevents service-worker caching',async()=>{
  vi.stubEnv('NODE_ENV','production');
  const output=readFileSync('public/_headers','utf8');
  expect(output).toBe(staticAssetHeaders());
  for(const [name,value] of Object.entries(await headers()))expect(output).toContain(`  ${name}: ${value}\n`);
  expect(output).toContain('/sw.js\n  Cache-Control: no-cache, no-store, must-revalidate');
  expect(output).toContain('/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable');
  expect(output).not.toMatch(/unsafe-eval|localhost|127\.0\.0\.1/);
});
