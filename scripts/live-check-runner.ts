import { writeFile } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';
import { mintCredentials } from '../src/server/session';
import { OpenAIProvider, OpenAIPcmTransport } from '../src/providers/openai';
import { GeminiProvider } from '../src/providers/gemini';
import { encodePcm16 } from '../src/providers/pcm';
import type { AudioFrame, Language, ProviderId, SocketTransport, TranslationProvider } from '../src/providers/types';
import { NodeSocketTransport } from './node-socket';
import { readSpeechSample } from './speech';

type ObjectValue = Record<string, unknown>;
export type Direction = { provider: ProviderId; source: Language; target: Language; probe?: boolean };
export type SetupVariant = { token: 'production' | 'guide-rest'; socket: 'production' | 'guide-transcripts' };
export type AttemptContext = Direction & { attempt: number; variant: SetupVariant };
export type Speech = { frame: AudioFrame; sample: { requestedLanguage: string; spokenLanguage: string; fallback: boolean; file: string } };
export type SafeError = { stage: string; code?: string | number; status?: string; fields: string[]; schemaRejection: boolean; message?: string };
export type AttemptResult = AttemptContext & {
  setupAccepted: boolean; credentialRequest?: unknown; setupMessage?: unknown;
  sourceTranscript: boolean; translatedTranscript: boolean; translatedAudio: boolean;
  sourceCodes: string[]; translatedCodes: string[]; configuredTarget: string;
  firstAudioMs: number | null; completion: string; errors: SafeError[];
  sample: Omit<Speech['sample'], 'file'> & { file: string };
};
export type CheckReport = {
  mode: 'fixture' | 'live'; attempts: AttemptResult[]; skipped: ProviderId[];
  sessions: number; limit: number; budgetReached: boolean;
};
export type CheckOptions = {
  keys: Partial<Record<ProviderId, string>>;
  fetcher: typeof fetch;
  socketFactory: (context: AttemptContext, diagnostics: { onClose: (event: { code: number; reason: string }) => void }) => SocketTransport;
  speech: (language: Language) => Speech;
  fixture?: boolean;
  directions?: Direction[];
  sessionLimit?: number;
  timings?: Partial<{ setup: number; drain: number; quiet: number; pace: number; sampleLimit: number }>;
};

const directions: Direction[] = [
  { provider: 'openai', source: 'en', target: 'zh' },
  { provider: 'openai', source: 'zh', target: 'en' },
  { provider: 'gemini', source: 'en', target: 'ar' },
  { provider: 'gemini', source: 'ar', target: 'en' },
  // The requested Arabic pair cannot establish Gemini's Mandarin return codes.
  { provider: 'gemini', source: 'en', target: 'zh', probe: true },
  { provider: 'gemini', source: 'zh', target: 'en', probe: true },
];
const pause = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
function object(value: unknown): ObjectValue | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as ObjectValue : undefined;
}
function parse(value: unknown): ObjectValue | undefined {
  if (typeof value === 'string') { try { return object(JSON.parse(value)); } catch { return undefined; } }
  return object(value);
}

const schemaFields = ['generationConfig', 'inputAudioTranscription', 'outputAudioTranscription', 'translationConfig', 'bidiGenerateContentSetup', 'liveConnectConstraints', 'targetLanguageCode', 'sessionResumption'];
const safeCodes = new Set(['INVALID_ARGUMENT', 'UNAUTHENTICATED', 'PERMISSION_DENIED', 'RESOURCE_EXHAUSTED', 'UNAVAILABLE', 'INTERNAL', 'invalid_request_error', 'invalid_argument', 'invalid_api_key', 'permission_denied', 'rate_limit_exceeded', 'provider_error', 'provider_access_denied', 'provider_busy', 'provider_unavailable', 'connection_timeout', 'connection_lost', 'connection_closed', 'connection_failed', 'invalid_response', 'output_backpressure', 'invalid_request', 'session_stopped', 'invalid_audio', 'setup_timeout', 'drain_timeout', 'sample_invalid', 'sample_missing', 'session_limit', 'invalid_message', 'http_error', 'unknown_error']);

/** Only structural codes and known field names survive; arbitrary text may contain speech or secrets. */
export function sanitizeError(value: unknown, stage: string, secrets: string[] = []): SafeError {
  const envelope = object(value) ?? {};
  const payload = object(envelope.error) ?? envelope;
  const text = JSON.stringify(value) ?? '';
  const fields = schemaFields.filter(field => text.includes(field) && !secrets.some(secret => secret && field.includes(secret)));
  const rawCode = payload.code ?? (value instanceof Error ? value.message : undefined);
  const code = typeof rawCode === 'number' && rawCode >= 100 && rawCode <= 4999 ? rawCode
    : typeof rawCode === 'string' && safeCodes.has(rawCode) && !secrets.includes(rawCode) ? rawCode : undefined;
  const rawStatus = payload.status;
  const status = typeof rawStatus === 'string' && safeCodes.has(rawStatus) && !secrets.includes(rawStatus) ? rawStatus : undefined;
  const schemaRejection = fields.length > 0 && /unknown (?:name|field)|unrecognized (?:name|field)|unexpected (?:name|field)|invalid json payload|cannot find field|not (?:a )?(?:valid|supported) field/i.test(text);
  return { stage, ...(code !== undefined ? { code } : {}), ...(status ? { status } : {}), fields, schemaRejection,
    ...(typeof payload.message === 'string' ? { message: '[omitted: provider free text]' } : {}) };
}

/** Diagnostic transformations live outside production. They are attempted only after schema rejection. */
export function alternativeSetup(setup: ObjectValue, variant: SetupVariant): ObjectValue {
  if (variant.socket !== 'guide-transcripts') return setup;
  const { inputAudioTranscription, outputAudioTranscription, ...rest } = setup;
  return { ...rest, generationConfig: { ...object(setup.generationConfig), inputAudioTranscription, outputAudioTranscription } };
}
export function alternativeToken(body: ObjectValue, variant: SetupVariant): ObjectValue {
  const setup = object(body.bidiGenerateContentSetup);
  if (!setup) return body;
  const transformed = alternativeSetup(setup, variant);
  if (variant.token === 'production') return { ...body, bidiGenerateContentSetup: transformed };
  const { bidiGenerateContentSetup: _discarded, ...rest } = body;
  void _discarded;
  const { model, generationConfig, ...config } = transformed;
  return { ...rest, liveConnectConstraints: { model, config: { ...object(generationConfig), ...config } } };
}

async function bounded<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([promise, new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('setup_timeout')), ms); })]); }
  finally { clearTimeout(timer); }
}

async function runAttempt(context: AttemptContext, key: string, options: CheckOptions): Promise<AttemptResult> {
  const timing = { setup: 15_000, drain: 12_000, quiet: 1_000, pace: 100, sampleLimit: 20_000, ...options.timings };
  const result: AttemptResult = { ...context, setupAccepted: false, sourceTranscript: false, translatedTranscript: false, translatedAudio: false,
    sourceCodes: [], translatedCodes: [], configuredTarget: context.provider === 'gemini' && context.target === 'zh' ? 'zh-Hans' : context.target,
    firstAudioMs: null, completion: 'not_started', errors: [], sample: { requestedLanguage: context.source, spokenLanguage: 'unknown', fallback: true, file: '' } };
  const secrets = [key];
  let provider: TranslationProvider | undefined;
  let socket: SocketTransport | undefined;
  let failed = false;
  let inputStarted: number | undefined;
  let lastAudio = 0;
  let turnComplete = false;
  const addError = (value: unknown, stage: string) => { result.errors.push(sanitizeError(value, stage, secrets)); failed = true; };
  const addCode = (target: string[], value: unknown) => {
    // BCP47 only; never copy arbitrary provider text into a report.
    if (typeof value === 'string' && /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8}){0,3}$/.test(value) && !secrets.includes(value) && !target.includes(value)) target.push(value);
  };
  try {
    const speech = options.speech(context.source);
    result.sample = { requestedLanguage: speech.sample.requestedLanguage, spokenLanguage: speech.sample.spokenLanguage, fallback: speech.sample.fallback, file: speech.sample.file };
    const frame = speech.frame;
    if (!frame.samples.length || !Number.isFinite(frame.sampleRate) || frame.sampleRate < 8000 || frame.sampleRate > 96000) throw new Error('sample_invalid');
    const observingFetch: typeof fetch = async (url, init) => {
      const original = JSON.parse(String(init?.body)) as ObjectValue;
      const body = context.provider === 'gemini' ? alternativeToken(original, context.variant) : original;
      result.credentialRequest = body; // These exact allowlisted requests contain configuration only.
      const response = await options.fetcher(url, { ...init, body: JSON.stringify(body) });
      if (!response.ok) {
        let error: unknown = { code: response.status };
        try { error = await response.clone().json(); } catch { /* Do not copy non-JSON error pages. */ }
        addError(error, 'credential');
      }
      return response;
    };
    const [credential] = await mintCredentials(context.provider, [context.target], key, observingFetch);
    secrets.push(credential.token);
    socket = options.socketFactory(context, { onClose: event => {
      const error = sanitizeError({ error: { code: event.code, message: event.reason } }, result.setupAccepted ? 'stream' : 'setup', secrets);
      if (result.setupAccepted || (event.code !== 1007 && event.code !== 1008)) error.schemaRejection = false;
      result.errors.push(error); failed = true;
    } });
    const observed: SocketTransport = {
      connect: (url, handlers, transportOptions) => socket!.connect(url, {
        error: code => { addError(new Error(code), 'socket'); handlers.error(code); },
        message: value => {
          const event = parse(value);
          if (!event) { addError(new Error('invalid_message'), 'socket'); return; }
          if (event.error) addError(event, result.setupAccepted ? 'stream' : 'setup');
          if (event.type === 'session.created' || 'setupComplete' in event) result.setupAccepted = true;
          if (inputStarted !== undefined && context.provider === 'gemini') {
            const content = object(event.serverContent);
            addCode(result.sourceCodes, object(content?.inputTranscription)?.languageCode);
            addCode(result.translatedCodes, object(content?.outputTranscription)?.languageCode);
          } else if (inputStarted !== undefined) {
            // OpenAI's callback target is configured, not detected. Only wire fields count here.
            if (event.type === 'session.input_transcript.delta') addCode(result.sourceCodes, event.languageCode ?? event.language);
            if (event.type === 'session.output_transcript.delta') addCode(result.translatedCodes, event.languageCode ?? event.language);
          }
          handlers.message(event);
        },
      }, transportOptions),
      send: value => {
        const event = object(value);
        const setup = object(event?.setup);
        if (setup) {
          const outgoing = { setup: alternativeSetup(setup, context.variant) };
          result.setupMessage = outgoing;
          socket!.send(outgoing);
        } else socket!.send(value);
      },
      close: () => socket!.close(),
    };
    provider = context.provider === 'openai' ? new OpenAIProvider(new OpenAIPcmTransport(observed)) : new GeminiProvider(observed, timing.setup);
    provider.onSourceText(() => { if (inputStarted !== undefined) result.sourceTranscript = true; });
    provider.onTranslatedText(() => { if (inputStarted !== undefined) result.translatedTranscript = true; });
    provider.onTranslatedAudio(() => {
      if (inputStarted === undefined) return;
      result.translatedAudio = true; lastAudio = Date.now();
      if (result.firstAudioMs === null) result.firstAudioMs = Math.max(0, lastAudio - inputStarted);
    });
    provider.onTurnEnd(() => { if (inputStarted !== undefined) turnComplete = true; });
    provider.onError(code => addError(new Error(code), 'provider'));
    await bounded(provider.start(credential), timing.setup);
    const setupDeadline = Date.now() + timing.setup;
    while (!result.setupAccepted && !failed && Date.now() < setupDeadline) await pause(20);
    if (!result.setupAccepted) { if (!failed) addError(new Error('setup_timeout'), 'setup'); result.completion = 'setup_failed'; return result; }
    if (failed) { result.completion = 'setup_failed'; return result; }
    inputStarted = Date.now();
    const chunkSize = Math.round(frame.sampleRate / 10);
    const limit = Math.min(frame.samples.length, Math.round(frame.sampleRate * timing.sampleLimit / 1000));
    for (let offset = 0; offset < limit && !failed; offset += chunkSize) {
      provider.sendAudio({ sampleRate: frame.sampleRate, samples: frame.samples.subarray(offset, Math.min(offset + chunkSize, limit)) });
      await pause(timing.pace);
    }
    provider.endInput();
    const deadline = Date.now() + timing.drain;
    while (!failed && Date.now() < deadline) {
      if (result.sourceTranscript && result.translatedTranscript && result.translatedAudio && (turnComplete || Date.now() - lastAudio >= timing.quiet)) {
        result.completion = turnComplete ? 'turn_complete' : 'output_quiet';
        return result;
      }
      await pause(20);
    }
    const sameLanguageFallback = speech.sample.fallback && speech.sample.spokenLanguage === context.target;
    result.completion = failed ? 'stream_failed' : sameLanguageFallback ? 'inconclusive_same_language_fallback' : 'drain_timeout';
    if (!failed && !sameLanguageFallback) addError(new Error('drain_timeout'), 'stream');
  } catch (error) {
    if (!result.errors.length) addError(error, result.credentialRequest ? 'setup' : 'sample');
    result.completion = 'failed';
  } finally {
    // The bounded drain above captures sample output. App Stop intentionally
    // discards later output; the final close does not establish sample completion.
    provider?.stop();
    socket?.close();
  }
  return result;
}

export async function runLiveCheck(options: CheckOptions): Promise<CheckReport> {
  const limit = options.sessionLimit ?? 12;
  if (!Number.isInteger(limit) || limit < 1 || limit > 12) throw new Error('session_limit');
  const report: CheckReport = { mode: options.fixture ? 'fixture' : 'live', attempts: [], skipped: [], sessions: 0, limit, budgetReached: false };
  for (const direction of options.directions ?? directions) {
    const key = options.keys[direction.provider];
    if (!key) { if (!report.skipped.includes(direction.provider)) report.skipped.push(direction.provider); continue; }
    let variant: SetupVariant = { token: 'production', socket: 'production' };
    while (true) {
      if (report.sessions >= limit) { report.budgetReached = true; break; }
      const result = await runAttempt({ ...direction, variant: { ...variant }, attempt: ++report.sessions }, key, options);
      report.attempts.push(result);
      const rejected = result.errors.find(error => error.schemaRejection);
      if (direction.provider !== 'gemini' || !rejected || result.setupAccepted) break;
      if (rejected.stage === 'credential' && variant.socket === 'production' && rejected.fields.some(field => field === 'inputAudioTranscription' || field === 'outputAudioTranscription')) variant = { ...variant, socket: 'guide-transcripts' };
      else if (rejected.stage === 'credential' && variant.token === 'production') variant = { ...variant, token: 'guide-rest' };
      else if (rejected.stage === 'setup' && variant.socket === 'production') variant = { ...variant, socket: 'guide-transcripts' };
      else break;
    }
  }
  return report;
}

/** Fixture envelopes mirror tests/openai-pcm.test.ts and tests/gemini.test.ts. No network is reachable. */
export function fixtureDependencies() {
  const fetcher: typeof fetch = async url => new Response(JSON.stringify(String(url).includes('openai')
    ? { value: 'fixture-ephemeral', expires_at: Math.floor(Date.now() / 1000) + 60 }
    : { name: 'auth_tokens/fixture-token' }), { status: 200 });
  const socketFactory = (context: AttemptContext): SocketTransport => {
    let handlers: Parameters<SocketTransport['connect']>[1] | undefined;
    let emitted = false;
    return {
      async connect(_url, value) {
        handlers = value;
        if (context.provider === 'openai') queueMicrotask(() => handlers?.message({ type: 'session.created' }));
      },
      send(value) {
        const event = object(value);
        if (event?.setup) { queueMicrotask(() => handlers?.message({ setupComplete: {} })); return; }
        if (event?.type === 'session.close') { handlers?.message({ type: 'session.closed' }); return; }
        if (emitted || !(event?.type === 'session.input_audio_buffer.append' || object(event?.realtimeInput)?.audio)) return;
        emitted = true;
        const audio = encodePcm16(new Float32Array([0.25, -0.25]));
        if (context.provider === 'openai') {
          handlers?.message({ type: 'session.input_transcript.delta', delta: 'Fixture source' });
          handlers?.message({ type: 'session.output_transcript.delta', delta: 'Fixture translation' });
          handlers?.message({ type: 'session.output_audio.delta', delta: audio, sample_rate: 24000, channels: 1, format: 'pcm16' });
        } else handlers?.message({ serverContent: {
          inputTranscription: { text: 'Fixture source', languageCode: context.source === 'zh' ? 'zh-CN' : context.source },
          outputTranscription: { text: 'Fixture translation', languageCode: context.target === 'zh' ? 'zh-Hans' : context.target },
          modelTurn: { parts: [{ inlineData: { data: audio, mimeType: 'audio/pcm;rate=24000' } }] }, turnComplete: true,
        } });
      },
      close() { handlers = undefined; },
    };
  };
  return { fetcher, socketFactory };
}

export function renderReport(report: CheckReport): string {
  const lines = ['# Live check', '', `Mode: **${report.mode}**. Sessions attempted: ${report.sessions}/${report.limit}.`, '',
    report.mode === 'fixture' ? 'No live provider call was made by this fixture invocation. These are protocol fixture results, not model quality, latency, setup acceptance, or Mandarin detection evidence. The earlier unintended test invocation is documented separately in [the incident record](live-check-incident.md).' : 'Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.', '',
    report.mode === 'fixture' ? 'Both live providers were skipped. Fixture credentials are synthetic; no environment file or real key was used by the explicit --fixture command.' : `Skipped for missing key: ${report.skipped.join(', ') || 'none'}.`,
    `Budget reached: ${report.budgetReached ? 'yes' : 'no'}.`, '',
    'The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.', '',
    'Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.', '',
    'Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.', '',
    '## Attempts', '', '| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |', '|---|---|---|---|---|---|---|---|'];
  for (const attempt of report.attempts) lines.push(`| ${attempt.attempt} | ${attempt.provider} ${attempt.source}→${attempt.target}${attempt.probe ? ' probe' : ''} | ${attempt.variant.token} / ${attempt.variant.socket} | ${attempt.setupAccepted} | ${attempt.sourceTranscript} / ${attempt.translatedTranscript} | ${attempt.translatedAudio} / ${attempt.firstAudioMs ?? '—'} | ${attempt.sourceCodes.join(',') || '—'} / ${attempt.translatedCodes.join(',') || '—'} | ${attempt.completion} |`);
  lines.push('', '## Configuration and sanitized errors', '', 'Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained. No audio or transcripts are saved.', '');
  for (const attempt of report.attempts) {
    lines.push(`### Attempt ${attempt.attempt}`, '', '```json', JSON.stringify({ sample: attempt.sample, configuredTarget: attempt.configuredTarget,
      credentialRequest: attempt.credentialRequest ?? null, setupMessage: attempt.setupMessage ?? null, errors: attempt.errors }, null, 2), '```', '');
  }
  lines.push('## Still needs live evidence', '', report.mode === 'fixture'
    ? '- Gemini production setup versus the guide alternatives remains unverified. No production protocol was changed on fixture evidence.\n- Actual returned Mandarin codes, native Arabic/Mandarin source recognition, model access, and real translation latency remain pending.'
    : '- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.', '',
    'The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).', '');
  return lines.join('\n');
}

export function checkFailed(report: CheckReport): boolean {
  const finalDirections = new Map<string, AttemptResult>();
  for (const attempt of report.attempts) finalDirections.set(`${attempt.provider}/${attempt.source}/${attempt.target}/${!!attempt.probe}`, attempt);
  return report.budgetReached || [...finalDirections.values()].some(attempt => !attempt.setupAccepted || attempt.errors.length > 0 ||
    (attempt.completion !== 'inconclusive_same_language_fallback' && (!attempt.sourceTranscript || !attempt.translatedTranscript || !attempt.translatedAudio)));
}

export async function main({ fixture, reportPath }: { fixture: boolean; reportPath?: string }): Promise<void> {
  try {
    let keys: Partial<Record<ProviderId, string>> = {};
    if (!fixture) {
      try { loadEnvFile(new URL('../.env.local', import.meta.url)); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error('env_file_unreadable'); }
      keys = { openai: process.env.OPENAI_API_KEY, gemini: process.env.GEMINI_API_KEY };
    }
    const useFixtures = fixture || (!keys.openai && !keys.gemini);
    if (!keys.openai) console.log('OpenAI: skipped live check (no key supplied to this run).');
    if (!keys.gemini) console.log('Gemini: skipped live check (no key supplied to this run).');
    const dependencies = useFixtures ? fixtureDependencies() : { fetcher: fetch, socketFactory: (_context: AttemptContext, diagnostics: { onClose: (event: { code: number; reason: string }) => void }) => new NodeSocketTransport({ onClose: diagnostics.onClose }) };
    const report = await runLiveCheck({ ...dependencies, keys: useFixtures ? { openai: 'fixture-key', gemini: 'fixture-key' } : keys,
      speech: readSpeechSample, fixture: useFixtures,
      ...(useFixtures ? { timings: { pace: 20, quiet: 20, drain: 1000, sampleLimit: 400 } } : {}) });
    await writeFile(reportPath ?? new URL('../docs/live-check.md', import.meta.url), renderReport(report));
    console.log(`${useFixtures ? 'Fixture' : 'Live'} check: ${report.sessions}/${report.limit} sessions; sanitized report written.`);
    if (checkFailed(report)) process.exitCode = 1;
  } catch {
    console.error('Live-check failed before a safe report could be completed. Check speech fixtures and local configuration. No provider error text was printed.');
    process.exitCode = 1;
  }
}
