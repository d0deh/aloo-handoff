import { expect, it, vi } from 'vitest';
import { uploadSecrets } from '../scripts/cloudflare-secrets.mjs';
import {readFileSync} from 'node:fs';
const targetConfig=readFileSync('wrangler.jsonc','utf8');

it('uploads the same two secrets only to an explicitly selected, already deployed preview',()=>{
  const read=vi.fn().mockReturnValueOnce(readFileSync('wrangler.redesign.jsonc','utf8')).mockReturnValueOnce('GEMINI_API_KEY=fixture-key\nTESTER_PASSCODE=fixture-pass');
  const run=vi.fn().mockReturnValueOnce({status:0,stdout:'[{}]'}).mockReturnValueOnce({status:0});
  expect(uploadSecrets(['--upload','--target','alo-next'],{env:{NODE_ENV:'test'},read,run})).toBeNull();
  expect(String(read.mock.calls[0][0])).toMatch(/wrangler\.redesign\.jsonc$/);
  for(const [,args] of run.mock.calls){expect(args).toContain('alo-next');expect(args).not.toContain('alo-test');expect(args).toContain('--config');}
  expect(JSON.parse(run.mock.calls[1][2].input)).toEqual({GEMINI_API_KEY:'fixture-key',TESTER_PASSCODE:'fixture-pass'});
});
it('rejects a preview config accidentally pointing to production before local secrets or network',()=>{
  const read=vi.fn().mockReturnValue(targetConfig),run=vi.fn();
  expect(uploadSecrets(['--upload','--target','alo-next'],{env:{NODE_ENV:'test'},read,run})).toContain('authorized target');
  expect(read).toHaveBeenCalledOnce();expect(run).not.toHaveBeenCalled();
});

it('is inert without explicit upload and refuses CI before reads or subprocesses',()=>{
  const read=vi.fn(),run=vi.fn();
  expect(uploadSecrets([],{env:{NODE_ENV:'test'},read,run})).toBe('Upload requires --upload outside CI.');
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test',CI:'1'},read,run})).toBe('Upload requires --upload outside CI.');
  expect(read).not.toHaveBeenCalled();expect(run).not.toHaveBeenCalled();
});
it('requires the exact configured existing target before reading local secrets',()=>{
  const read=vi.fn().mockReturnValue('{"name":"other-project"}'),run=vi.fn();
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test'},read,run})).toContain('authorized target');
  expect(run).not.toHaveBeenCalled();
  read.mockReturnValue('{"name":"alo-test","account_id":"other-account"}');
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test'},read,run})).toContain('authorized target');
  expect(run).not.toHaveBeenCalled();
  read.mockReturnValue(targetConfig);run.mockReturnValue({status:0,stdout:'[]'});
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test'},read,run})).toContain('before uploading');
  expect(read.mock.calls.every(([path])=>!String(path).endsWith('.env.local'))).toBe(true);
});
it('sends exactly two secrets through stdin, never argv or child environment',()=>{
  const read=vi.fn().mockReturnValueOnce(targetConfig).mockReturnValueOnce('GEMINI_API_KEY=fixture-key\nTESTER_PASSCODE="fixture four word pass"\nUNRELATED_SECRET=do-not-upload');
  // Actual Wrangler --json writes through its log-level output, so error-only
  // logging yields exit 0 with an empty stdout and must not be used here.
  const run=vi.fn().mockImplementationOnce((_command,_args,options)=>({status:0,stdout:options.env.WRANGLER_LOG==='log'?'[{"id":"fixture-deployment"}]':''})).mockReturnValueOnce({status:0,stdout:'must not be returned',stderr:'must not be returned'});
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test',GEMINI_API_KEY:'fixture-parent-key',TESTER_PASSCODE:'fixture-parent-pass'},read,run})).toBeNull();
  const [,args,options]=run.mock.calls[1];
  expect(args.slice(1)).toEqual(['secret','bulk','--config',expect.stringMatching(/wrangler\.jsonc$/),'--name','alo-test']);
  expect(JSON.parse(options.input)).toEqual({GEMINI_API_KEY:'fixture-key',TESTER_PASSCODE:'fixture four word pass'});
  expect(JSON.stringify(args)).not.toMatch(/fixture-key|fixture four/);
  expect(options.env.GEMINI_API_KEY).toBe('');expect(options.env.TESTER_PASSCODE).toBe('');
  expect(options.env.WRANGLER_LOG_SANITIZE).toBe('true');expect(options.env.WRANGLER_SEND_METRICS).toBe('false');
  expect(options.env.WRANGLER_WRITE_LOGS).toBe('false');
  expect(options.env.WRANGLER_LOG).toBe('error');
  expect(run.mock.calls[0][2].env.WRANGLER_WRITE_LOGS).toBe('false');
  expect(options.env.NODE_OPTIONS).toContain('cloudflare-env-guard.cjs');
});
it.each(['','not JSON'])('denies an unparseable existing-worker receipt before reading secrets (%s)',stdout=>{
  const read=vi.fn().mockReturnValue(targetConfig),run=vi.fn().mockReturnValue({status:0,stdout});
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test'},read,run})).toBe('Existing Worker response could not be verified; nothing uploaded.');
  expect(read).toHaveBeenCalledTimes(1);expect(run).toHaveBeenCalledTimes(1);
  expect(String(read.mock.calls[0][0])).not.toContain('.env.local');
});
it('withholds subprocess failure output and never retries an upload',()=>{
  const read=vi.fn().mockReturnValueOnce(targetConfig).mockReturnValueOnce('GEMINI_API_KEY=fixture-key\nTESTER_PASSCODE=fixture-pass');
  const run=vi.fn().mockReturnValueOnce({status:0,stdout:'[{}]'}).mockReturnValueOnce({status:1,stdout:'fixture-key',stderr:'fixture-pass'});
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test'},read,run})).toBe('Secret upload failed; child output was withheld.');
  expect(run).toHaveBeenCalledTimes(2);
});
it('stops when either secret is absent without calling secret bulk',()=>{
  const read=vi.fn().mockReturnValueOnce(targetConfig).mockReturnValueOnce('GEMINI_API_KEY=fixture-key');
  const run=vi.fn().mockReturnValue({status:0,stdout:'[{}]'});
  expect(uploadSecrets(['--upload'],{env:{NODE_ENV:'test'},read,run})).toContain('Required local secrets');
  expect(run).toHaveBeenCalledTimes(1);
});
