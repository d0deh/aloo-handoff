import { afterEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { alternativeToken, appendCheckReport, checkFailed, fixtureDependencies, messageDiagnostic, closeDiagnostic, renderReport, resolveFixtureMode, runLiveCheck, sanitizeError, type AttemptContext, type CheckOptions, type Experiment, type Speech } from '../scripts/live-check-runner';
import { decodePcm16, encodePcm16 } from '../src/providers/pcm';
import { parseArguments } from '../scripts/live-check.mjs';
import { LIVE_TASK_LIMIT, type TaskLease } from '../scripts/live-budget';
import type { Language, SocketTransport } from '../src/providers/types';
import { geminiInstruction } from '../src/providers/gemini-instruction';

const speech = (language: Language): Speech => ({ frame: { samples: new Float32Array(4800).fill(0.2), sampleRate: 24000 },
  sample: { requestedLanguage: language, spokenLanguage: language, fallback: false, file: `${language}.wav` } });
const guardSource = `import process from 'node:process'; import {syncBuiltinESMExports} from 'node:module'; import {Socket} from 'node:net'; import fs from 'node:fs';
  process.loadEnvFile=()=>{throw new Error('env file touched')}; syncBuiltinESMExports();
  for(const name of ['openSync','readFileSync','lstatSync']){const original=fs[name];fs[name]=function(path,...args){if(String(path).includes('live-fix-budget'))throw new Error('live budget touched');return original.call(this,path,...args)}}syncBuiltinESMExports();
  process.env=new Proxy(process.env,{get(target,key){if(key==='OPENAI_API_KEY'||key==='GEMINI_API_KEY')throw new Error('key read');return Reflect.get(target,key)}});
  globalThis.fetch=()=>{throw new Error('external fetch')}; Socket.prototype.connect=function(){throw new Error('external socket')};`;
function options(extra: Partial<CheckOptions> = {}): CheckOptions {
  return { ...fixtureDependencies(), keys: { openai: 'SECRET_OPENAI', gemini: 'SECRET_GEMINI' }, speech, fixture: true,
    timings: { setup: 100, drain: 500, quiet: 20, pace: 100 }, ...extra };
}
async function settle<T>(promise: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync();
  return promise;
}
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('credential-free live harness', () => {
  it('skips missing keys without minting or opening sockets and still runs the available provider', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(fixtureDependencies().fetcher);
    const socketFactory = vi.fn(fixtureDependencies().socketFactory);
    const missing = await runLiveCheck(options({ keys: {}, fetcher, socketFactory }));
    expect(missing.skipped).toEqual(['openai', 'gemini']);
    expect(missing.sessions).toBe(0); expect(fetcher).not.toHaveBeenCalled(); expect(socketFactory).not.toHaveBeenCalled();
    const one = await settle(runLiveCheck(options({ keys: { gemini: 'SECRET_GEMINI' }, fetcher, socketFactory })));
    expect(one.skipped).toEqual(['openai']); expect(one.sessions).toBe(4);
    expect(one.attempts.every(attempt => attempt.provider === 'gemini' && attempt.setupAccepted && attempt.translatedAudio)).toBe(true);
  });

  it('uses real minting and portable protocol with observed setup, audio and literal wire codes', async () => {
    vi.useFakeTimers();
    const report = await settle(runLiveCheck(options()));
    expect(report.sessions).toBe(6);
    expect(report.attempts.every(attempt => attempt.setupAccepted && attempt.sourceTranscript && attempt.translatedTranscript && attempt.translatedAudio)).toBe(true);
    expect(report.attempts.every(attempt => attempt.firstAudioMs !== null && attempt.firstAudioMs >= 0)).toBe(true);
    expect(report.attempts[0].configuredTarget).toBe('zh');
    expect(report.attempts[0].translatedCodes).toEqual([]); // OpenAI's callback target is not wire evidence.
    expect(report.attempts[4].translatedCodes).toEqual(['zh-Hans']);
    expect(report.attempts[5].sourceCodes).toEqual(['zh-CN']);
    expect(report.attempts[0].credentialRequest).toMatchObject({ session: { model: 'gpt-realtime-translate' } });
    expect(report.attempts[2].setupMessage).toMatchObject({ setup: { model: 'models/gemini-3.5-live-translate-preview', inputAudioTranscription: {} } });
    const text = renderReport(report);
    for (const privateValue of ['SECRET_OPENAI', 'SECRET_GEMINI', 'fixture-ephemeral', 'auth_tokens/fixture-token', 'Fixture source', 'Fixture translation', 'delta']) expect(text).not.toContain(privateValue);
    expect(text).toContain('No live provider call was made by this fixture invocation');
  });

  it('waits for actual setup acknowledgement, including when OpenAI socket-open succeeds', async () => {
    vi.useFakeTimers();
    const socketFactory = (): SocketTransport => ({ connect: async () => {}, send: () => {}, close: vi.fn() });
    const report = await settle(runLiveCheck(options({ directions: [{ provider: 'openai', source: 'en', target: 'zh' }], socketFactory })));
    expect(report.attempts[0].setupAccepted).toBe(false);
    expect(report.attempts[0].errors).toContainEqual(expect.objectContaining({ code: 'setup_timeout' }));
    expect(report.attempts[0].translatedCodes).toEqual([]);
  });

  it('counts failed credential attempts and retries, never exceeding 12', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ error: { code: 400, message: 'Unknown name liveConnectConstraints' } }), { status: 400 }));
    const cases = Array.from({ length: 20 }, () => ({ provider: 'gemini' as const, source: 'en' as const, target: 'ar' as const }));
    const report = await settle(runLiveCheck(options({ fetcher, directions: cases })));
    expect(fetcher).toHaveBeenCalledTimes(12); expect(report.sessions).toBe(12); expect(report.budgetReached).toBe(true);
    expect(report.attempts[1].variant.token).toBe('guide-rest');
    await expect(runLiveCheck(options({ sessionLimit: 13 }))).rejects.toThrow('session_limit');
  });

  it('tries the guide REST shape only after an explicit credential schema rejection', async () => {
    vi.useFakeTimers();
    const bodies: Record<string, unknown>[] = [];
    const standard = fixtureDependencies();
    const fetcher: typeof fetch = async (url, init) => {
      const body = JSON.parse(String(init?.body)); bodies.push(body);
      if (body.bidiGenerateContentSetup) return new Response(JSON.stringify({ error: { code: 400, message: 'Unknown name bidiGenerateContentSetup' } }), { status: 400 });
      return standard.fetcher(url, init);
    };
    const report = await settle(runLiveCheck(options({ fetcher, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    expect(report.sessions).toBe(2); expect(report.attempts[1].setupAccepted).toBe(true);
    expect(bodies[1]).toMatchObject({ liveConnectConstraints: { config: { inputAudioTranscription: {}, translationConfig: { targetLanguageCode: 'ar' } } } });
    const denied = await settle(runLiveCheck(options({ directions: [{ provider: 'gemini', source: 'en', target: 'ar' }],
      fetcher: async () => new Response(JSON.stringify({ error: { code: 401, message: 'Bad key SECRET_GEMINI' } }), { status: 401 }) })));
    expect(denied.sessions).toBe(1); expect(renderReport(denied)).not.toContain('SECRET_GEMINI');
  });

  it('aligns alternate constrained credentials and socket transcript placement after setup rejection', async () => {
    vi.useFakeTimers();
    const standard = fixtureDependencies();
    const socketFactory = (context: AttemptContext): SocketTransport => {
      if (context.variant.socket !== 'production') return standard.socketFactory(context);
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      return { connect: async (_url, value) => { handlers = value; }, send: () => handlers?.message({ error: { code: 'INVALID_ARGUMENT', message: 'Unknown field inputAudioTranscription in setup' } }), close: () => { handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ socketFactory, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    expect(report.sessions).toBe(2);
    const accepted = report.attempts[1];
    expect(accepted.setupAccepted).toBe(true);
    expect(accepted.credentialRequest).toMatchObject({ bidiGenerateContentSetup: { generationConfig: { inputAudioTranscription: {}, outputAudioTranscription: {} } } });
    expect(accepted.setupMessage).toMatchObject({ setup: { generationConfig: { inputAudioTranscription: {}, outputAudioTranscription: {} } } });
    expect(accepted.setupMessage).not.toHaveProperty('setup.inputAudioTranscription');
    expect(alternativeToken({ bidiGenerateContentSetup: { model: 'm', generationConfig: {}, inputAudioTranscription: {}, outputAudioTranscription: {} } }, { token: 'guide-rest', socket: 'guide-transcripts' })).toMatchObject({ liveConnectConstraints: { model: 'm', config: { inputAudioTranscription: {}, outputAudioTranscription: {} } } });
  });

  it('bounds missing output and calls same-language fallback inconclusive', async () => {
    vi.useFakeTimers();
    const socketFactory = (): SocketTransport => {
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      return { connect: async (_url, value) => { handlers = value; }, send: value => {
        if ((value as { setup?: unknown }).setup) handlers?.message({ setupComplete: {} });
      }, close: () => { handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ socketFactory, directions: [{ provider: 'gemini', source: 'ar', target: 'en' }],
      speech: language => ({ ...speech(language), sample: { ...speech(language).sample, spokenLanguage: 'en', fallback: true } }) })));
    expect(report.attempts[0].completion).toBe('inconclusive_same_language_fallback');
    expect(report.attempts[0].translatedAudio).toBe(false);
    const normal = await settle(runLiveCheck(options({ socketFactory, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    expect(normal.attempts[0].completion).toBe('drain_timeout');
  });

  it('drops secrets, audio, transcripts, close reasons and nested arbitrary error content', () => {
    const secret = 'sk-proj-PRIVATE';
    const payload = { error: { code: 400, status: 'INVALID_ARGUMENT', message: `Unknown name generationConfig ${secret} private transcript`,
      details: [{ Authorization: `Bearer ${secret}`, audio: 'AAAA', transcript: 'private words', nested: { access_token: secret } }], reason: `wss://host?key=${secret}` } };
    const clean = sanitizeError(payload, 'setup', [secret]);
    expect(clean).toEqual({ stage: 'setup', code: 400, status: 'INVALID_ARGUMENT', fields: ['generationConfig'], schemaRejection: true, message: '[omitted: provider free text]' });
    const text = JSON.stringify(clean);
    for (const value of [secret, 'Bearer', 'AAAA', 'private', 'wss://', 'Authorization']) expect(text).not.toContain(value);
    expect(sanitizeError(new Error(`Failed with ${secret}`), 'socket', [secret])).toEqual({ stage: 'socket', fields: [], schemaRejection: false, message: '[omitted: provider free text]' });
  });

  it('loads actual TypeScript server code in Node without weakening the application marker', () => {
    const script = guardSource + "import {register} from 'node:module'; register('./scripts/live-check-loader.mjs',import.meta.url); const {mintCredentials}=await import('./src/server/session.ts'); const [result]=await mintCredentials('gemini',['ar'],'test',async()=>new Response(JSON.stringify({name:'auth_tokens/fixture'}))); console.log(result.target);";
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: process.cwd(), encoding: 'utf8' });
    expect(run.status, run.stderr).toBe(0); expect(run.stdout.trim()).toBe('ar');
    expect(readFileSync('src/server/session.ts', 'utf8')).toMatch(/^import 'server-only';/);
  });

  it('imports the launcher without env access or execution and fixture CLI cannot touch keys/network', () => {
    const folder = mkdtempSync(join(tmpdir(), 'alo-harness-test-'));
    const guard = join(folder, 'guard.mjs');
    const destination = join(folder, 'report.md');
    const guardedImport = join(folder, 'import.mjs');
    try {
      writeFileSync(guard, guardSource);
      writeFileSync(guardedImport, `await import(${JSON.stringify(pathToFileURL(resolve('scripts/live-check.mjs')).href)}); console.log('import inert');`);
      const imported = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, guardedImport], { cwd: process.cwd(), encoding: 'utf8', timeout: 10_000 });
      expect(imported.status, imported.stderr).toBe(0); expect(imported.stdout.trim()).toBe('import inert');
      for (const typo of ['--fixtures', '--unknown']) {
        const rejected = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, 'scripts/live-check.mjs', typo], { cwd: process.cwd(), encoding: 'utf8', timeout: 10_000 });
        expect(rejected.status).toBe(1); expect(rejected.stderr).toContain('Usage: npm run live:check');
        expect(rejected.stderr).not.toContain('env file touched'); expect(rejected.stdout).toBe('');
      }
      const before = readFileSync('docs/live-check.md', 'utf8');
      const fixture = spawnSync(process.execPath, ['--import', pathToFileURL(guard).href, 'scripts/live-check.mjs', '--fixture', '--report', destination], { cwd: process.cwd(), encoding: 'utf8', timeout: 20_000 });
      expect(fixture.status, fixture.stderr).toBe(0);
      const report = readFileSync(destination, 'utf8');
      expect(report).toContain('Mode: **fixture**'); expect(report).toContain('Sessions attempted: 6/12');
      expect(report).toContain('Both live providers were skipped');
      expect(readFileSync('docs/live-check.md', 'utf8')).toBe(before);
    } finally {
      const target = resolve(folder);
      if (!target.startsWith(resolve(tmpdir()) + sep) || !target.split(sep).at(-1)?.startsWith('alo-harness-test-')) throw new Error('unsafe_temp_cleanup');
      rmSync(target, { recursive: true, force: true });
    }
  }, 25_000);

  it('does not count output before sample input and fails audio-only output', async () => {
    vi.useFakeTimers();
    const socketFactory = (): SocketTransport => {
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      return { connect: async (_url, value) => { handlers = value; }, send: value => {
        if ((value as { setup?: unknown }).setup) handlers?.message({ setupComplete: {}, serverContent: {
          inputTranscription: { text: 'before', languageCode: 'fr' }, outputTranscription: { text: 'before', languageCode: 'ar' },
          modelTurn: { parts: [{ inlineData: { data: 'AAA=', mimeType: 'audio/pcm;rate=24000' } }] }, turnComplete: true,
        } });
        else if ((value as { realtimeInput?: { audio?: unknown } }).realtimeInput?.audio) handlers?.message({ serverContent: {
          modelTurn: { parts: [{ inlineData: { data: 'AAA=', mimeType: 'audio/pcm;rate=24000' } }] },
        } });
      }, close: () => { handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ socketFactory, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    const result = report.attempts[0];
    expect(result.sourceTranscript).toBe(false); expect(result.translatedTranscript).toBe(false);
    expect(result.sourceCodes).toEqual([]); expect(result.translatedCodes).toEqual([]);
    expect(result.translatedAudio).toBe(true); expect(result.firstAudioMs).toBe(0);
    expect(result.completion).toBe('drain_timeout'); expect(checkFailed(report)).toBe(true);
  });

  it('diagnoses close-based schema rejection, while permission closure never retries', async () => {
    vi.useFakeTimers();
    const standard = fixtureDependencies();
    const socketFactory: CheckOptions['socketFactory'] = (context, diagnostics) => {
      if (context.variant.socket !== 'production') return standard.socketFactory(context);
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      return { connect: async (_url, value) => { handlers = value; }, send: () => {
        diagnostics.onClose({ code: 1007, reason: 'Unknown field inputAudioTranscription SECRET_GEMINI' });
        handlers?.error('connection_lost');
      }, close: () => { handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ socketFactory, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    expect(report.sessions).toBe(2); expect(checkFailed(report)).toBe(false);
    expect(report.attempts[0].errors[0]).toMatchObject({ code: 1007, schemaRejection: true });
    expect(renderReport(report)).not.toContain('SECRET_GEMINI');
    const denied: CheckOptions['socketFactory'] = (_context, diagnostics) => ({ connect: async (_url, handlers) => {
      diagnostics.onClose({ code: 1008, reason: 'Permission denied SECRET_GEMINI' }); handlers.error('connection_lost');
    }, send: () => {}, close: () => {} });
    const failure = await settle(runLiveCheck(options({ socketFactory: denied, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    expect(failure.sessions).toBe(1); expect(checkFailed(failure)).toBe(true);
  });

  it('changes transcript placement in constrained token when that precise field is rejected during mint', async () => {
    vi.useFakeTimers();
    const standard = fixtureDependencies();
    const fetcher: typeof fetch = async (url, init) => {
      const body = JSON.parse(String(init?.body));
      if (body.bidiGenerateContentSetup?.inputAudioTranscription) return new Response(JSON.stringify({ error: { code: 400, message: 'Unknown field inputAudioTranscription in bidiGenerateContentSetup' } }), { status: 400 });
      return standard.fetcher(url, init);
    };
    const report = await settle(runLiveCheck(options({ fetcher, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    expect(report.sessions).toBe(2); expect(checkFailed(report)).toBe(false);
    expect(report.attempts[1].variant).toEqual({ token: 'production', socket: 'guide-transcripts' });
    expect(report.attempts[1].credentialRequest).toMatchObject({ bidiGenerateContentSetup: { generationConfig: { inputAudioTranscription: {} } } });
  });

  it('records ordered server kinds, numeric usage and sanitized closure without any content', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-13T00:00:00Z'));
    const socketFactory: CheckOptions['socketFactory'] = (_context, diagnostic) => {
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      let emitted = false;
      return { connect: async (_url, value) => { handlers = value; }, send: value => {
        if ((value as { setup?: unknown }).setup) { handlers?.message({ setupComplete: {}, sessionResumptionUpdate: { newHandle: 'PRIVATE_HANDLE' } }); return; }
        if (!emitted) {
          emitted = true;
          handlers?.message({ serverContent: { inputTranscription: { text: 'PRIVATE_TRANSCRIPT', languageCode: 'en' }, unexpectedSignal: 'PRIVATE_CONTENT' },
            usageMetadata: { promptTokenCount: 8, responseTokenCount: 0, totalTokenCount: 8, promptTokensDetails: [{ modality: 'AUDIO', tokenCount: 8 }], audio: [0.25], privateValue: 123 } });
          diagnostic.onClose({ code: 1008, reason: 'Resource exhausted: quota billing SECRET_GEMINI PRIVATE_TRANSCRIPT' });
          handlers?.error('connection_lost');
        }
      }, close: () => { handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ diagnostic: 'baseline-1', directions: [{ provider: 'gemini', source: 'en', target: 'ar' }], socketFactory })));
    expect(report.sessions).toBe(1); expect(report.limit).toBe(1);
    const trace = report.attempts[0].diagnostics!;
    expect(trace.messages.map(message => message.sequence)).toEqual([1,2]);
    expect(trace.messages[0].topLevelKeys).toEqual(['setupComplete','sessionResumptionUpdate']);
    expect(trace.messages[1].serverContentKeys).toEqual(['inputTranscription','unexpectedSignal']);
    expect(trace.messages[1].usageNumbers).toEqual({ promptTokenCount: 8, responseTokenCount: 0, totalTokenCount: 8, 'promptTokensDetails[0].tokenCount': 8 });
    expect(trace.closes[0]).toMatchObject({ sequence: 3, code: 1008, reason: { categories: ['quota_or_rate_limit','billing'], freeText: '[omitted]' } });
    expect(trace.messages.every(message => message.atMs >= 0)).toBe(true);
    expect(trace.clientClosedAtMs).toBeGreaterThanOrEqual(trace.closes[0].atMs);
    const text = renderReport(report);
    for (const secret of ['PRIVATE_HANDLE','PRIVATE_TRANSCRIPT','PRIVATE_CONTENT','SECRET_GEMINI','privateValue','0.25']) expect(text).not.toContain(secret);
  });

  it('rejects unsafe diagnostic names/arguments before the launcher can load environment', () => {
    expect(parseArguments(['--diagnostic','baseline-1','--source','en','--target','ar'])).toEqual({ fixture: false, diagnostic: 'baseline-1', source: 'en', target: 'ar' });
    for (const args of [['--diagnostic','baseline'], ['--source','en'], ['--diagnostic','bad value','--source','en','--target','ar'], ['--diagnostic','x','--source','en','--target','en'], ['--fixture','--fixture'], ['--fixtures']]) expect(() => parseArguments(args)).toThrow('invalid_arguments');
    expect(messageDiagnostic({ 'sk-private': 1, usageMetadata: { totalTokenCount: Number.NaN }, serverContent: { 'private words': 1 } }, 1, 0).topLevelKeys).toEqual(['[omitted-key]','usageMetadata','serverContent']);
    expect(closeDiagnostic(1007, 'Unknown field inputAudioTranscription SECRET', 1, 0, ['SECRET']).reason).toEqual({ categories: ['schema_rejection'], phrases: ['unknown field'], fields: ['inputAudioTranscription'], freeText: '[omitted]' });
  });

  it('requires a persistent lease for live mode, consumes before mint and closes before finish without retrying', async () => {
    vi.useFakeTimers();
    await expect(runLiveCheck(options({ fixture: false }))).rejects.toThrow('task_budget_required');
    const order: string[] = []; let used = 0;
    const taskLease: TaskLease = { reserve: () => { order.push('reserve'); return ++used; }, reserveReplacement: () => { throw Error('fixture_unexpected_replacement'); }, finish: () => { order.push('finish'); },
      status: () => ({ scope: 'gemini-live-fix-2026-11-12', used, limit: LIVE_TASK_LIMIT, remaining: LIVE_TASK_LIMIT-used }), release: () => {} };
    await expect(runLiveCheck(options({ fixture: false, taskLease, directions: [{ provider: 'openai', source: 'en', target: 'zh' }] }))).rejects.toThrow('task_provider_not_authorized');
    expect(used).toBe(0);
    const standard = fixtureDependencies();
    const socketFactory: CheckOptions['socketFactory'] = context => {
      const socket = standard.socketFactory(context);
      return { ...socket, close: () => { order.push('close'); socket.close(); } };
    };
    const fetcher: typeof fetch = async (url, init) => { order.push('mint'); return standard.fetcher(url, init); };
    const report = await settle(runLiveCheck(options({ fixture: false, taskLease, fetcher, socketFactory, diagnostic: 'baseline-1', directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    expect(order.indexOf('reserve')).toBeLessThan(order.indexOf('mint'));
    expect(order.lastIndexOf('close')).toBeLessThan(order.indexOf('finish'));
    expect(report.attempts[0].taskSession).toBe(1); expect(report.taskBudget?.used).toBe(1);
    const rejected = await settle(runLiveCheck(options({ fixture: false, taskLease, directions: [{ provider: 'gemini', source: 'en', target: 'ar' }],
      fetcher: async () => new Response(JSON.stringify({ error: { code: 400, message: 'Unknown name bidiGenerateContentSetup' } }), { status: 400 }) })));
    expect(rejected.sessions).toBe(1); expect(used).toBe(2); // No schema/token retry in any live task invocation.
    const defaultFetch = vi.fn(standard.fetcher);
    const defaults = await settle(runLiveCheck(options({ fixture: false, taskLease, fetcher: defaultFetch })));
    expect(defaults.attempts.every(attempt => attempt.provider === 'gemini')).toBe(true);
    expect(defaultFetch.mock.calls.every(([url]) => String(url).includes('generativelanguage.googleapis.com'))).toBe(true);
    used = LIVE_TASK_LIMIT;
    const blockedFetch = vi.fn(standard.fetcher);
    const capped = await runLiveCheck(options({ fixture: false, taskLease, fetcher: blockedFetch }));
    expect(capped.budgetReached).toBe(true); expect(capped.sessions).toBe(0); expect(blockedFetch).not.toHaveBeenCalled();
  });

  it('appends each diagnostic report while preserving all earlier history', async () => {
    vi.useFakeTimers();
    const report = await settle(runLiveCheck(options({ diagnostic: 'baseline-1', directions: [{ provider: 'gemini', source: 'en', target: 'ar' }] })));
    vi.useRealTimers();
    const folder = mkdtempSync(join(tmpdir(), 'alo-history-test-')); const destination = join(folder, 'report.md');
    try {
      writeFileSync(destination, 'Earlier measured evidence\n');
      await appendCheckReport(report, destination);
      await appendCheckReport({ ...report, diagnostic: 'baseline-2' }, destination);
      const text = readFileSync(destination, 'utf8');
      expect(text.startsWith('Earlier measured evidence\n')).toBe(true);
      expect(text.indexOf('baseline-1')).toBeLessThan(text.indexOf('baseline-2'));
    } finally {
      const target = resolve(folder);
      if (!target.startsWith(resolve(tmpdir()) + sep) || !target.split(sep).at(-1)?.startsWith('alo-history-test-')) throw new Error('unsafe_temp_cleanup');
      rmSync(target, { recursive: true, force: true });
    }
  });

  it('changes only sample duration, trailing zeros, continuous zeros or wait in separate input experiments', async () => {
    vi.useFakeTimers();
    const evidence = async (experiment?: Experiment) => {
      const packets: { at: number; value: { setup?: unknown; realtimeInput?: { audio?: { data: string }; audioStreamEnd?: boolean } } }[] = [];
      const socketFactory: CheckOptions['socketFactory'] = () => {
        let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
        return { connect: async (_url, value) => { handlers = value; }, send: value => {
          const packet = value as (typeof packets)[number]['value']; packets.push({ at: Date.now(), value: packet });
          if (packet.setup) handlers?.message({ setupComplete: {} });
        }, close: () => { handlers = undefined; } };
      };
      const report = await settle(runLiveCheck(options({ diagnostic: experiment ?? 'baseline', experiment,
        directions: [{ provider: 'gemini', source: 'en', target: 'ar' }], socketFactory,
        timings: { setup: 100, drain: 12_000, pace: 100, quiet: 20 },
        longSpeech: () => ({ ...speech('en'), frame: { samples: new Float32Array(168000).fill(0.2), sampleRate: 24000 }, sample: { ...speech('en').sample, file: 'en-long.wav' } }),
      })));
      return { attempt: report.attempts[0], packets };
    };
    const baseline = await evidence();
    expect(baseline.attempt.inputPattern).toMatchObject({ speechSentMs: 200, silenceSentMs: 0, wireAudioSentMs: 1800, providerPaddingMs: 1600,
      endInputCalledAtMs: 200, endInputAtMs: 1800, endInput: 'sent', drainLimitMs: 12000, drainElapsedMs: 12000 });
    const long = await evidence('long-speech');
    expect(long.attempt.sample.file).toBe('en-long.wav');
    expect(long.attempt.inputPattern).toMatchObject({ speechSentMs: 7000, silenceSentMs: 0, endInput: 'sent', drainLimitMs: 12000 });
    const trailing = await evidence('trailing-silence');
    expect(trailing.attempt.inputPattern).toMatchObject({ speechSentMs: 200, silenceSentMs: 2000, wireAudioSentMs: 2200, providerPaddingMs: 0, endInput: 'sent', drainLimitMs: 12000 });
    expect(trailing.attempt.inputPattern.endInputAtMs! - trailing.attempt.inputPattern.speechEndedAtMs!).toBe(2000);
    const tailAudio = trailing.packets.filter(packet => packet.value.realtimeInput?.audio).slice(2);
    expect(tailAudio).toHaveLength(20);
    expect(tailAudio.every(packet => decodePcm16(packet.value.realtimeInput!.audio!.data,16000).samples.every(value => value === 0))).toBe(true);
    const continuous = await evidence('continuous-silence');
    expect(continuous.attempt.inputPattern).toMatchObject({ speechSentMs: 200, silenceSentMs: 12000, endInput: 'omitted', drainLimitMs: 12000, drainElapsedMs: 12000 });
    expect(continuous.packets.some(packet => packet.value.realtimeInput?.audioStreamEnd)).toBe(false);
    const silence = continuous.packets.filter(packet => packet.value.realtimeInput?.audio).slice(2);
    expect(silence).toHaveLength(120);
    expect(silence.slice(1).every((packet, index) => packet.at-silence[index].at === 100)).toBe(true);
    const longerWait = await evidence('wait-30');
    expect(longerWait.attempt.inputPattern).toMatchObject({ speechSentMs: 200, silenceSentMs: 0, endInput: 'sent', drainLimitMs: 30000, drainElapsedMs: 30000 });
    for (const { attempt } of [long,trailing,continuous,longerWait]) {
      expect(attempt.setupMessage).toEqual(baseline.attempt.setupMessage);
      expect(attempt.credentialRequest).toMatchObject({ bidiGenerateContentSetup: (baseline.attempt.setupMessage as { setup: unknown }).setup });
    }
  });

  it('aligns each single setup experiment across token constraints and socket setup', async () => {
    vi.useFakeTimers();
    type Setup = { model: string; generationConfig: { responseModalities: string[]; translationConfig: { targetLanguageCode: string; echoTargetLanguage: boolean }; inputAudioTranscription?: object; outputAudioTranscription?: object }; inputAudioTranscription?: object; outputAudioTranscription?: object; sessionResumption?: object; systemInstruction?: object };
    const run = async (experiment?: Experiment, target: Language = 'ar') => (await settle(runLiveCheck(options({ diagnostic: experiment ?? 'baseline', experiment, directions: [{ provider: 'gemini', source: 'en', target }] })))).attempts[0];
    const base = (await run()).setupMessage as { setup: Setup };
    for (const experiment of ['echo','no-resumption','guide-transcripts','guide-rest','target-control','unlocked-token'] as Experiment[]) {
      const result = await run(experiment, experiment === 'target-control' ? 'es' : 'ar');
      expect(result.inputPattern).toMatchObject({ speechSentMs: 200, silenceSentMs: 0, endInput: 'sent', drainLimitMs: 500 });
      const actual = (result.setupMessage as { setup: Setup }).setup;
      const expected: Setup = structuredClone(base.setup);
      if (experiment === 'echo') expected.generationConfig.translationConfig.echoTargetLanguage = true;
      if (experiment === 'no-resumption') delete expected.sessionResumption;
      if (experiment === 'target-control') {
        expected.generationConfig.translationConfig.targetLanguageCode = 'es';
        expected.systemInstruction = { parts: [{ text: geminiInstruction('es') }] };
      }
      if (experiment === 'guide-transcripts') {
        expected.generationConfig.inputAudioTranscription = {}; expected.generationConfig.outputAudioTranscription = {};
        delete expected.inputAudioTranscription; delete expected.outputAudioTranscription;
      }
      expect(actual).toEqual(expected);
      if (experiment === 'unlocked-token') {
        expect(Object.keys(result.credentialRequest as object)).toEqual(['uses','expireTime','newSessionExpireTime']);
        expect(result.credentialRequest).toMatchObject({ uses: 1 });
      } else if (experiment === 'guide-rest') {
        const { model, generationConfig, ...rest } = expected;
        expect(result.credentialRequest).toMatchObject({ liveConnectConstraints: { model, config: { ...generationConfig, ...rest } } });
        expect(result.credentialRequest).not.toHaveProperty('bidiGenerateContentSetup');
      } else expect(result.credentialRequest).toMatchObject({ bidiGenerateContentSetup: expected });
    }
    expect(parseArguments(['--diagnostic','control-fr','--source','en','--target','fr','--experiment','target-control'])).toMatchObject({ experiment: 'target-control', target: 'fr' });
    expect(() => parseArguments(['--experiment','echo'])).toThrow('invalid_arguments');
    expect(() => parseArguments(['--diagnostic','mixed','--source','en','--target','es','--experiment','echo'])).toThrow('invalid_arguments');
    await expect(runLiveCheck(options({ diagnostic: 'mixed', experiment: 'long-speech', directions: [{ provider: 'gemini', source: 'ar', target: 'en' }] }))).rejects.toThrow('invalid_experiment');
  });

  it('keeps continuous silence for the full wait even after an early successful output', async () => {
    vi.useFakeTimers();
    const report = await settle(runLiveCheck(options({ diagnostic: 'continuous-success', experiment: 'continuous-silence',
      directions: [{ provider: 'gemini', source: 'en', target: 'ar' }], timings: { setup: 100, drain: 12000, quiet: 20, pace: 100 } })));
    const attempt = report.attempts[0];
    expect(attempt.completion).toBe('turn_complete');
    expect(attempt.inputPattern).toMatchObject({ silenceSentMs: 12000, drainElapsedMs: 12000, endInput: 'omitted' });
    expect(attempt.firstAudioMs).toBe(0);
  });

  it.each(['speech-then-zero','continuous-speech','only-zero','low-noise'] as const)('measures %s without logging PCM and distinguishes filtered silence from completion', async mode => {
    vi.useFakeTimers();
    const socketFactory: CheckOptions['socketFactory'] = () => {
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      let interval: ReturnType<typeof setInterval> | undefined;
      let emitted = false;
      const sendAudio = (amplitude: number, captions = false) => handlers?.message({ serverContent: {
        ...(captions ? { inputTranscription: { text: 'PRIVATE_SOURCE', languageCode: 'en' }, outputTranscription: { text: 'PRIVATE_TRANSLATION', languageCode: 'ar' } } : {}),
        modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: encodePcm16(new Float32Array(240).fill(amplitude)) } }] },
      } });
      return { connect: async (_url, value) => { handlers = value; }, send: value => {
        if ((value as { setup?: unknown }).setup) { handlers?.message({ setupComplete: {} }); return; }
        if (!emitted) {
          emitted = true;
          sendAudio(mode === 'speech-then-zero' || mode === 'continuous-speech' ? 0.05 : mode === 'low-noise' ? 0.0005 : 0, true);
          interval = setInterval(() => sendAudio(mode === 'continuous-speech' ? 0.05 : mode === 'low-noise' ? 0.0005 : 0),250);
        }
      }, close: () => { clearInterval(interval); handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ diagnostic: 'audio-measurement', directions: [{ provider: 'gemini', source: 'en', target: 'ar' }],
      socketFactory, timings: { setup: 100, drain: 1000, quiet: 400, pace: 100 } })));
    const result = report.attempts[0];
    const frames = mode === 'speech-then-zero' ? 8 : 12;
    expect(result.firstAudioMs).toBe(0); expect(result.audioOutput.frameCount).toBe(frames); expect(result.audioOutput.durationMs).toBe(frames*10);
    expect(result.inputPattern).toMatchObject({ speechSentMs: 200, silenceSentMs: 0, providerPaddingMs: 1600, endInput: 'sent', drainElapsedMs: mode === 'speech-then-zero' ? 0 : 1000 });
    if (mode === 'speech-then-zero') {
      expect(result.completion).toBe('output_quiet'); expect(result.errors).toEqual([]); expect(checkFailed(report)).toBe(false);
      expect(result.audioOutput).toMatchObject({ nonSilentFrameCount: 1, exactZeroFrameCount: 7, deliveredFrameCount: 1, firstNonSilentAudioMs: 0, lastNonSilentAudioAtMs: 0, lastNonZeroAtMs: 0 });
      expect(result.audioOutput.peak).toBeGreaterThan(0.04); expect(result.audioOutput.maxRms).toBeGreaterThan(0.04);
    } else if (mode === 'continuous-speech') {
      expect(result.completion).toBe('output_observed_at_deadline'); expect(checkFailed(report)).toBe(false);
      expect(result.audioOutput).toMatchObject({ nonSilentFrameCount: 12, exactZeroFrameCount: 0, deliveredFrameCount: 12, lastNonZeroAtMs: 2750 });
    } else {
      expect(result.completion).toBe('drain_timeout'); expect(checkFailed(report)).toBe(true);
      expect(result.audioOutput.nonSilentFrameCount).toBe(0); expect(result.audioOutput.firstNonSilentAudioMs).toBeNull();
      expect(result.audioOutput.exactZeroFrameCount).toBe(mode === 'only-zero' ? 12 : 0);
      expect(result.audioOutput.deliveredFrameCount).toBe(mode === 'only-zero' ? 0 : 12);
      expect(result.audioOutput.lastNonZeroAtMs).toBe(mode === 'only-zero' ? null : 2750);
    }
    const text = renderReport(report);
    expect(text).toContain('full completion was not confirmed');
    expect(text).not.toContain('PRIVATE_SOURCE'); expect(text).not.toContain('PRIVATE_TRANSLATION');
    expect(text).not.toContain('AAAAAAAAAAAA');
  });

  it('saves a verified translated sample only through an explicit injected opt-in sink', async () => {
    vi.useFakeTimers();
    let savedFrameCount = 0;
    const save = vi.fn<NonNullable<CheckOptions['saveTranslatedSpeech']>>((language, frames, caption, provenance) => { savedFrameCount = frames.length; return {
      sample: { requestedLanguage: language, spokenLanguage: language, fallback: false, voice: 'fixture', sentence: caption, file: `${language}-live.wav`, provenance },
      durationSeconds: 0.1, file: `${language}-live.wav`,
    }; });
    const base: Partial<CheckOptions> = { diagnostic: 'capture-fixture', experiment: 'long-speech', directions: [{ provider: 'gemini', source: 'en', target: 'ar' }],
      longSpeech: () => ({ ...speech('en'), sample: { ...speech('en').sample, file: 'en-long.wav' } }), saveTranslatedSpeech: save };
    await settle(runLiveCheck(options(base)));
    expect(save).not.toHaveBeenCalled();
    const report = await settle(runLiveCheck(options({ ...base, saveSpeech: true })));
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0][0]).toBe('ar');
    expect(savedFrameCount).toBeGreaterThan(0);
    expect(save.mock.calls[0][2]).toBe('Fixture translation');
    expect(save.mock.calls[0][3]).toMatchObject({ engine: 'Gemini Live translation', model: 'gemini-3.5-live-translate-preview', sourceFixture: 'en-long.wav', returnedSourceCodes: ['en'], returnedTranslatedCodes: ['ar'] });
    expect(report.attempts[0].capture).toEqual({ status: 'saved', file: 'ar-live.wav', durationSeconds: 0.1, manifest: 'tests/fixtures/speech/manifest.json' });
    expect(checkFailed(report)).toBe(false);
    expect(renderReport(report)).not.toContain('Fixture translation');
    expect(renderReport(report)).toContain('Explicit sample saving was requested');
    const shortReport = await settle(runLiveCheck(options({ ...base, experiment: undefined, saveSpeech: true })));
    expect(shortReport.attempts[0].capture?.status).toBe('saved');
    expect(save.mock.calls.at(-1)?.[3].sourceFixture).toBe('en.wav');
    await expect(runLiveCheck(options({ ...base, saveSpeech: true, saveTranslatedSpeech: undefined }))).rejects.toThrow('invalid_capture');
    await expect(runLiveCheck(options({ ...base, saveSpeech: true, directions: [{ provider: 'gemini', source: 'ar', target: 'en' }] }))).rejects.toThrow();
    expect(parseArguments(['--diagnostic','capture-zh','--source','en','--target','zh','--experiment','long-speech','--save-speech'])).toMatchObject({ target: 'zh', saveSpeech: true });
    expect(() => parseArguments(['--fixture','--diagnostic','capture','--source','en','--target','ar','--experiment','long-speech','--save-speech'])).toThrow('invalid_arguments');
    expect(parseArguments(['--diagnostic','capture','--source','en','--target','ar','--save-speech'])).toMatchObject({ saveSpeech: true, source: 'en', target: 'ar' });
    expect(() => resolveFixtureMode(false,false,true)).toThrow('capture_requires_live_key');
    expect(() => resolveFixtureMode(true,true,true)).toThrow('capture_requires_live_key');
    expect(resolveFixtureMode(false,false,false)).toBe(true);
    expect(resolveFixtureMode(false,true,true)).toBe(false);
  });

  it.each(['long-caption','secret-caption','wrong-language','audio-limit','zero-only'] as const)('does not persist rejected capture: %s', async scenario => {
    vi.useFakeTimers();
    const save = vi.fn<NonNullable<CheckOptions['saveTranslatedSpeech']>>();
    const socketFactory: CheckOptions['socketFactory'] = () => {
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      let emitted = false;
      return { connect: async (_url, value) => { handlers = value; }, send: value => {
        if ((value as { setup?: unknown }).setup) { handlers?.message({ setupComplete: {} }); return; }
        if (emitted) return; emitted = true;
        const caption = scenario === 'long-caption' ? 'x'.repeat(401) : scenario === 'secret-caption' ? 'SECRET_GEMINI' : 'PRIVATE_SHORT_CAPTION';
        handlers?.message({ serverContent: { inputTranscription: { text: 'PRIVATE_SOURCE', languageCode: 'en' }, outputTranscription: { text: caption, languageCode: scenario === 'wrong-language' ? 'fr' : 'ar' } } });
        const pcm = encodePcm16(new Float32Array(scenario === 'audio-limit' ? 24000 : 240).fill(scenario === 'zero-only' ? 0 : 0.1));
        for (let count=0;count<(scenario === 'audio-limit' ? 31 : 1);count++) handlers?.message({ serverContent: { modelTurn: { parts: [{ inlineData: { data: pcm, mimeType: 'audio/pcm;rate=24000' } }] }, turnComplete: true } });
      }, close: () => { handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ diagnostic: 'capture-rejected', experiment: 'long-speech', saveSpeech: true, saveTranslatedSpeech: save,
      directions: [{ provider: 'gemini', source: 'en', target: 'ar' }], longSpeech: () => ({ ...speech('en'), sample: { ...speech('en').sample, file: 'en-long.wav' } }), socketFactory })));
    expect(save).not.toHaveBeenCalled(); expect(checkFailed(report)).toBe(true);
    const reasons = { 'long-caption': 'caption_limit', 'secret-caption': 'caption_rejected', 'wrong-language': 'returned_target_mismatch', 'audio-limit': 'audio_duration_limit', 'zero-only': 'translation_not_verified' };
    expect(report.attempts[0].capture).toEqual({ status: 'not_saved', reason: reasons[scenario] });
    const text = renderReport(report);
    for (const value of ['PRIVATE_SHORT_CAPTION','PRIVATE_SOURCE','SECRET_GEMINI','x'.repeat(401)]) expect(text).not.toContain(value);
  });

  it.each(['audio','end'] as const)('records only successful wire sends when %s send throws', async failure => {
    vi.useFakeTimers();
    const socketFactory: CheckOptions['socketFactory'] = () => {
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      return { connect: async (_url, value) => { handlers = value; }, send: value => {
        const event = value as { setup?: unknown; realtimeInput?: { audio?: unknown; audioStreamEnd?: boolean } };
        if (event.setup) { handlers?.message({ setupComplete: {} }); return; }
        if ((failure === 'audio' && event.realtimeInput?.audio) || (failure === 'end' && event.realtimeInput?.audioStreamEnd)) throw new Error('connection_lost');
      }, close: () => { handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ diagnostic: 'send-failure', directions: [{ provider: 'gemini', source: 'en', target: 'ar' }], socketFactory })));
    const input = report.attempts[0].inputPattern;
    expect(input.wireAudioSentMs).toBe(failure === 'audio' ? 0 : 1800);
    expect(input.providerPaddingMs).toBe(failure === 'audio' ? 0 : 1600);
    expect(input.endInput).toBe('omitted'); expect(input.endInputAtMs).toBeUndefined();
    expect(checkFailed(report)).toBe(true);
  });

  it('waits through a long interior zero pause and captures the resumed complete short sentence', async () => {
    vi.useFakeTimers();
    const save = vi.fn<NonNullable<CheckOptions['saveTranslatedSpeech']>>((language, frames, caption, provenance) => {
      expect(frames.length).toBeGreaterThanOrEqual(3);
      expect(frames.some(frame => frame.samples.every(sample => sample === 0))).toBe(true);
      expect(caption).toBe('المدخل قريب');
      return { file: `${language}-live.wav`, durationSeconds: 4.5,
        sample: { requestedLanguage: language, spokenLanguage: language, fallback: false, voice: 'fixture', sentence: caption, file: `${language}-live.wav`, provenance } };
    });
    const socketFactory: CheckOptions['socketFactory'] = () => {
      let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
      let emitted = false; let interval: ReturnType<typeof setInterval> | undefined; let resumed: ReturnType<typeof setTimeout> | undefined;
      const audio = (value: number, text?: string) => handlers?.message({ serverContent: {
        ...(text ? { inputTranscription: { text: 'PRIVATE_SOURCE', languageCode: 'en' }, outputTranscription: { text, languageCode: 'ar' } } : {}),
        modelTurn: { parts: [{ inlineData: { data: encodePcm16(new Float32Array(6000).fill(value)), mimeType: 'audio/pcm;rate=24000' } }] },
      } });
      return { connect: async (_url, value) => { handlers = value; }, send: value => {
        if ((value as { setup?: unknown }).setup) { handlers?.message({ setupComplete: {} }); return; }
        if (emitted) return; emitted = true;
        audio(0.1,'المدخل ');
        interval = setInterval(() => audio(0),250);
        resumed = setTimeout(() => audio(0.1,'قريب'),4000);
      }, close: () => { clearInterval(interval); clearTimeout(resumed); handlers = undefined; } };
    };
    const report = await settle(runLiveCheck(options({ diagnostic: 'complete-short', saveSpeech: true, saveTranslatedSpeech: save,
      directions: [{ provider: 'gemini', source: 'en', target: 'ar' }], socketFactory, timings: { setup: 100, drain: 12000, pace: 100 } })));
    const attempt = report.attempts[0];
    expect(attempt.audioOutput.nonSilentFrameCount).toBe(2); expect(attempt.audioOutput.lastNonSilentAudioAtMs).toBe(4000);
    expect(attempt.inputPattern.drainElapsedMs).toBeGreaterThanOrEqual(7800);
    expect(attempt.completion).toBe('output_quiet'); expect(attempt.capture?.status).toBe('saved'); expect(save).toHaveBeenCalledOnce();
    expect(renderReport(report)).not.toContain('المدخل قريب'); expect(checkFailed(report)).toBe(false);
  });
});
