import { appendFile, mkdir, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { mintCredentials } from '../src/server/session';
import { OpenAIProvider, OpenAIPcmTransport } from '../src/providers/openai';
import { GeminiProvider } from '../src/providers/gemini';
import { decodePcm16, encodePcm16 } from '../src/providers/pcm';
import type { AudioFrame, Language, ProviderId, SocketTransport, TranslationProvider } from '../src/providers/types';
import { NodeSocketTransport } from './node-socket';
import { parsePcmWav, readSpeechSample, saveTranslatedSpeech } from './speech';
import { acquireTaskLease, type TaskLease, type BudgetStatus } from './live-budget';
import { geminiArabicInstruction, type ArabicRegister } from '../src/providers/gemini-instruction';
import { inspectArabicMarkers, permitsPolishCaption, readPolishDialectSpeech, safePolishCaption, validPolishDialect, validPolishDialectSample, type PolishDialectSample } from './polish-dialect';
import { applyPolishTailSetup, beginPolishTailInput, endPolishTailInput, parsePolishTail, parsePolishSample, polishSpeechFacts, readPolishTailSpeech, type PolishTail } from './polish-tail';

type ObjectValue = Record<string, unknown>;
export type Direction = { provider: ProviderId; source: Language; target: Language; probe?: boolean };
export type SetupVariant = { token: 'production' | 'guide-rest'; socket: 'production' | 'guide-transcripts'; echoTargetLanguage?: boolean; omitSessionResumption?: boolean; omitTokenSetup?: boolean; polishDialect?: ArabicRegister; polishTail?: PolishTail };
export type Experiment = 'long-speech' | 'trailing-silence' | 'continuous-silence' | 'wait-30' | 'target-control' | 'echo' | 'no-resumption' | 'guide-transcripts' | 'guide-rest' | 'unlocked-token';
const experiments: Experiment[] = ['long-speech','trailing-silence','continuous-silence','wait-30','target-control','echo','no-resumption','guide-transcripts','guide-rest','unlocked-token'];
export type AttemptContext = Direction & { attempt: number; variant: SetupVariant };
export type Speech = { frame: AudioFrame; sample: { requestedLanguage: string; spokenLanguage: string; fallback: boolean; file: string } };
export type SafeError = { stage: string; code?: string | number; status?: string; fields: string[]; schemaRejection: boolean; message?: string };
export type MessageDiagnostic = { sequence: number; atMs: number; topLevelKeys: string[]; serverContentKeys: string[]; usageNumbers: Record<string, number> };
export type CloseDiagnostic = { sequence: number; atMs: number; code: number; reason: { categories: string[]; phrases: string[]; fields: string[]; freeText: '[omitted]' } };
export type AttemptResult = AttemptContext & {
  setupAccepted: boolean; credentialRequest?: unknown; setupMessage?: unknown;
  sourceTranscript: boolean; translatedTranscript: boolean; translatedAudio: boolean;
  sourceCodes: string[]; translatedCodes: string[]; configuredTarget: string;
  firstAudioMs: number | null; completion: string; errors: SafeError[];
  audioOutput: { frameCount: number; durationMs: number; deliveredFrameCount: number; deliveredDurationMs: number; nonSilentFrameCount: number; exactZeroFrameCount: number; firstNonSilentAudioMs: number | null; lastNonSilentAudioAtMs: number | null; lastNonZeroAtMs: number | null; maxRms: number; peak: number };
  sample: Omit<Speech['sample'], 'file'> & { file: string };
  taskSession?: number;
  capture?: { status: 'pending' | 'saved' | 'not_saved'; reason?: string; file?: string; durationSeconds?: number; manifest?: string };
  experiment: Experiment | 'baseline';
  inputPattern: { sampleDurationMs: number; speechSentMs: number; silenceSentMs: number; wireAudioSentMs: number; providerPaddingMs: number; speechStartedAtMs?: number; speechEndedAtMs?: number; endInputCalledAtMs?: number; endInputAtMs?: number; endInput: 'sent' | 'omitted'; drainLimitMs: number; drainElapsedMs: number; chunkMs: number; paceMs: number };
  diagnostics?: { messages: MessageDiagnostic[]; closes: CloseDiagnostic[]; clientClosedAtMs?: number };
  polish?: { dialect?: ArabicRegister; tail?: PolishTail; sample: string; codesMatch: boolean; firstNonSilentAfterSpeechMs: number | null; firstNonSilentAfterInputEndMs?: number; voicedInputEndedAtMs?: number; sampleFacts?: ReturnType<typeof polishSpeechFacts>; reverseMeaning?: { entrance: boolean; water: boolean; request: boolean }; captionStatus?: 'saved' | 'rejected' | 'not_authorized'; caption?: string; markers?: ReturnType<typeof inspectArabicMarkers> };
};
export type CheckReport = {
  mode: 'fixture' | 'live'; attempts: AttemptResult[]; skipped: ProviderId[];
  sessions: number; limit: number; budgetReached: boolean;
  startedAt: string; diagnostic?: string; taskBudget?: BudgetStatus;
};
export type CheckOptions = {
  keys: Partial<Record<ProviderId, string>>;
  fetcher: typeof fetch;
  socketFactory: (context: AttemptContext, diagnostics: { onClose: (event: { code: number; reason: string }) => void }) => SocketTransport;
  speech: (language: Language) => Speech;
  fixture?: boolean;
  directions?: Direction[];
  sessionLimit?: number;
  diagnostic?: string;
  experiment?: Experiment;
  longSpeech?: () => Speech;
  saveSpeech?: boolean;
  saveTranslatedSpeech?: typeof saveTranslatedSpeech;
  taskLease?: TaskLease;
  polishDialect?: ArabicRegister;
  polishTail?: PolishTail;
  polishSample?: string;
  polishSpeech?: () => Speech;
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

function structuralKey(key: string, secrets: string[]): string {
  return /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key) && !secrets.some(secret => secret && key.includes(secret)) ? key : '[omitted-key]';
}
/** Field names and numeric usage only: never descend into transcript/audio content. */
export function messageDiagnostic(event: ObjectValue, sequence: number, atMs: number, secrets: string[] = []): MessageDiagnostic {
  const usageNumbers: Record<string, number> = {};
  const usage = object(event.usageMetadata) ?? {};
  const keepNumber = (path: string, value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) usageNumbers[path] = value;
  };
  for (const key of ['promptTokenCount','cachedContentTokenCount','responseTokenCount','toolUsePromptTokenCount','thoughtsTokenCount','totalTokenCount']) keepNumber(key, usage[key]);
  for (const key of ['promptTokensDetails','cacheTokensDetails','responseTokensDetails','toolUsePromptTokensDetails']) {
    if (Array.isArray(usage[key])) usage[key].slice(0,32).forEach((item, index) => keepNumber(`${key}[${index}].tokenCount`, object(item)?.tokenCount));
  }
  return { sequence, atMs, topLevelKeys: Object.keys(event).map(key => structuralKey(key, secrets)),
    serverContentKeys: Object.keys(object(event.serverContent) ?? {}).map(key => structuralKey(key, secrets)), usageNumbers };
}
export function closeDiagnostic(code: number, reason: string, sequence: number, atMs: number, secrets: string[] = []): CloseDiagnostic {
  const categories: string[] = [];
  if (/quota|resource.exhausted|rate.limit|too.many.requests/i.test(reason)) categories.push('quota_or_rate_limit');
  if (/billing|payment|credit|balance/i.test(reason)) categories.push('billing');
  if (/permission|unauthenticated|unauthorized|forbidden|api.key/i.test(reason)) categories.push('authentication_or_permission');
  if (/internal|unavailable|overload/i.test(reason)) categories.push('service_error');
  const sanitized = sanitizeError({ error: { code, message: reason } }, 'close', secrets);
  if (sanitized.schemaRejection) categories.push('schema_rejection');
  if (!categories.length) categories.push(reason ? 'other_provider_reason' : 'empty_reason');
  const phrases = ['resource exhausted','quota exceeded','rate limit','billing','permission denied','invalid argument','internal error','service unavailable','normal closure','unknown field']
    .filter(phrase => reason.toLowerCase().includes(phrase) && !secrets.some(secret => secret && phrase.includes(secret.toLowerCase())));
  return { sequence, atMs, code: Number.isInteger(code) && code >= 1000 && code <= 4999 ? code : 1006,
    reason: { categories, phrases, fields: sanitized.fields, freeText: '[omitted]' } };
}

const schemaFields = ['generationConfig', 'inputAudioTranscription', 'outputAudioTranscription', 'translationConfig', 'bidiGenerateContentSetup', 'liveConnectConstraints', 'targetLanguageCode', 'sessionResumption', 'systemInstruction', 'realtimeInputConfig', 'activityStart', 'activityEnd'];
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

/** Explicit diagnostic transformations stay outside production; live calls never automatically retry. */
export function alternativeSetup(setup: ObjectValue, variant: SetupVariant): ObjectValue {
  let configured = setup;
  if (variant.polishDialect !== undefined) {
    const {systemInstruction: _discarded, ...rest} = configured; void _discarded;
    const instruction = geminiArabicInstruction(variant.polishDialect);
    configured = instruction ? {...rest,systemInstruction:{parts:[{text:instruction}]}} : rest;
  }
  if (variant.polishTail !== undefined) configured = applyPolishTailSetup(configured,variant.polishTail);
  if (variant.echoTargetLanguage !== undefined) configured = { ...configured, generationConfig: { ...object(configured.generationConfig),
    translationConfig: { ...object(object(configured.generationConfig)?.translationConfig), echoTargetLanguage: variant.echoTargetLanguage } } };
  if (variant.omitSessionResumption) {
    const { sessionResumption: _discarded, ...rest } = configured; void _discarded; configured = rest;
  }
  if (variant.socket !== 'guide-transcripts') return configured;
  const { inputAudioTranscription, outputAudioTranscription, ...rest } = configured;
  return { ...rest, generationConfig: { ...object(configured.generationConfig), inputAudioTranscription, outputAudioTranscription } };
}
export function alternativeToken(body: ObjectValue, variant: SetupVariant): ObjectValue {
  const setup = object(body.bidiGenerateContentSetup);
  if (!setup) return body;
  if (variant.omitTokenSetup) {
    const { bidiGenerateContentSetup: _discarded, ...rest } = body; void _discarded; return rest;
  }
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
  // Match the controller's Gemini fallback so an interior pause cannot truncate a sample.
  const timing = { setup: 15_000, drain: 12_000, quiet: context.provider === 'gemini' ? 6_000 : 1_000, pace: 100, sampleLimit: 20_000, ...options.timings };
  if (options.experiment === 'wait-30') timing.drain = 30_000;
  const result: AttemptResult = { ...context, setupAccepted: false, sourceTranscript: false, translatedTranscript: false, translatedAudio: false,
    sourceCodes: [], translatedCodes: [], configuredTarget: context.provider === 'gemini' && context.target === 'zh' ? 'zh-Hans' : context.target,
    firstAudioMs: null, completion: 'not_started', errors: [], sample: { requestedLanguage: context.source, spokenLanguage: 'unknown', fallback: true, file: '' }, experiment: options.experiment ?? 'baseline',
    audioOutput: { frameCount: 0, durationMs: 0, deliveredFrameCount: 0, deliveredDurationMs: 0, nonSilentFrameCount: 0, exactZeroFrameCount: 0, firstNonSilentAudioMs: null, lastNonSilentAudioAtMs: null, lastNonZeroAtMs: null, maxRms: 0, peak: 0 },
    inputPattern: { sampleDurationMs: 0, speechSentMs: 0, silenceSentMs: 0, wireAudioSentMs: 0, providerPaddingMs: 0, endInput: 'omitted', drainLimitMs: timing.drain, drainElapsedMs: 0, chunkMs: 100, paceMs: timing.pace },
    ...(options.diagnostic ? { diagnostics: { messages: [], closes: [] } } : {}) };
  if (options.saveSpeech) result.capture = { status: 'pending' };
  if (options.polishSample) result.polish = { sample: options.polishSample, dialect: options.polishDialect, tail: options.polishTail, codesMatch: false, firstNonSilentAfterSpeechMs: null };
  const startedAt = Date.now();
  let sequence = 0;
  const secrets = [key];
  let provider: TranslationProvider | undefined;
  let socket: SocketTransport | undefined;
  let failed = false;
  let inputStarted: number | undefined;
  let lastAudio = 0;
  let turnComplete = false;
  let harnessSending = false;
  const capturedFrames: AudioFrame[] = [];
  let capturedDurationMs = 0;
  let capturedCaption = '';
  let polishCaption = '';
  let polishCaptionRejected = false;
  const canSavePolishCaption = options.polishDialect !== undefined && permitsPolishCaption(options.polishSample);
  const checkReverseMeaning = options.polishDialect !== undefined && ['saudi','egyptian'].includes(options.polishSample ?? '');
  let reverseCaption = '';
  let captureRejected: string | undefined;
  const rejectCapture = (reason: string) => { captureRejected ??= reason; capturedFrames.length = 0; capturedCaption = ''; };
  const addError = (value: unknown, stage: string) => { result.errors.push(sanitizeError(value, stage, secrets)); failed = true; };
  const addCode = (target: string[], value: unknown) => {
    // BCP47 only; never copy arbitrary provider text into a report.
    if (typeof value === 'string' && /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8}){0,3}$/.test(value) && !secrets.includes(value) && !target.includes(value)) target.push(value);
  };
  const measureWireAudio = (frame: AudioFrame) => {
    if (inputStarted === undefined) return;
    const at = Date.now();
    result.translatedAudio = true;
    result.firstAudioMs ??= Math.max(0,at-inputStarted);
    const output = result.audioOutput;
    output.frameCount++; output.durationMs += frame.samples.length/frame.sampleRate*1000;
    let sumSquares = 0; let peak = 0;
    for (const sample of frame.samples) { sumSquares += sample*sample; peak = Math.max(peak,Math.abs(sample)); }
    const rms = frame.samples.length ? Math.sqrt(sumSquares/frame.samples.length) : 0;
    output.maxRms = Math.max(output.maxRms,rms); output.peak = Math.max(output.peak,peak);
    if (peak === 0) output.exactZeroFrameCount++;
    else output.lastNonZeroAtMs = at-startedAt;
    if (rms > 0.001) {
      output.nonSilentFrameCount++; output.firstNonSilentAudioMs ??= Math.max(0,at-inputStarted); output.lastNonSilentAudioAtMs = at-startedAt;
    }
  };
  try {
    const speech = options.polishSample ? options.polishSpeech?.() : options.experiment === 'long-speech' ? options.longSpeech?.() : options.speech(context.source);
    if (!speech) throw new Error('sample_missing');
    result.sample = { requestedLanguage: speech.sample.requestedLanguage, spokenLanguage: speech.sample.spokenLanguage, fallback: speech.sample.fallback, file: speech.sample.file };
    const frame = speech.frame;
    if (!frame.samples.length || !Number.isFinite(frame.sampleRate) || frame.sampleRate < 8000 || frame.sampleRate > 96000) throw new Error('sample_invalid');
    result.inputPattern.sampleDurationMs = frame.samples.length / frame.sampleRate * 1000;
    if (result.polish) result.polish.sampleFacts = polishSpeechFacts(frame);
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
    if (!options.fixture) result.taskSession = options.taskLease!.reserve(`${options.diagnostic ?? 'final-check'}/${context.provider}/${context.source}/${context.target}`);
    const [credential] = await mintCredentials(context.provider, [context.target], key, observingFetch);
    secrets.push(credential.token);
    socket = options.socketFactory(context, { onClose: event => {
      result.diagnostics?.closes.push(closeDiagnostic(event.code, event.reason, ++sequence, Date.now()-startedAt, secrets));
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
          result.diagnostics?.messages.push(messageDiagnostic(event, ++sequence, Date.now()-startedAt, secrets));
          if (event.error) addError(event, result.setupAccepted ? 'stream' : 'setup');
          if (event.type === 'session.created' || 'setupComplete' in event) result.setupAccepted = true;
          if (inputStarted !== undefined && context.provider === 'gemini') {
            const content = object(event.serverContent);
            addCode(result.sourceCodes, object(content?.inputTranscription)?.languageCode);
            addCode(result.translatedCodes, object(content?.outputTranscription)?.languageCode);
            const parts = object(content?.modelTurn)?.parts;
            if (Array.isArray(parts)) for (const part of parts) {
              const inline = object(object(part)?.inlineData);
              if (typeof inline?.data !== 'string') continue;
              const mime = typeof inline.mimeType === 'string' ? inline.mimeType : 'audio/pcm;rate=24000';
              if (!mime.startsWith('audio/pcm')) continue;
              try { measureWireAudio(decodePcm16(inline.data,Number(/rate=(\d+)/.exec(mime)?.[1] ?? 24000))); }
              catch { /* Production provider reports malformed audio through its normal error path. */ }
            }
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
        const realtimeInput = object(event?.realtimeInput);
        const audio = object(realtimeInput?.audio);
        if (audio && typeof audio.data === 'string' && typeof audio.mimeType === 'string') {
          const rate = Number(/rate=(\d+)/.exec(audio.mimeType)?.[1] ?? 16000);
          if (rate > 0) {
            const durationMs = Buffer.byteLength(audio.data,'base64') / 2 / rate * 1000;
            result.inputPattern.wireAudioSentMs += durationMs;
            if (!harnessSending) result.inputPattern.providerPaddingMs += durationMs;
          }
        }
        if (realtimeInput?.audioStreamEnd === true || realtimeInput?.activityEnd) {
          result.inputPattern.endInput = 'sent'; result.inputPattern.endInputAtMs = Date.now()-startedAt;
        }
      },
      close: () => socket!.close(),
    };
    provider = context.provider === 'openai' ? new OpenAIProvider(new OpenAIPcmTransport(observed)) : new GeminiProvider(observed, timing.setup);
    provider.onSourceText(() => { if (inputStarted !== undefined) result.sourceTranscript = true; });
    provider.onTranslatedText(event => {
      if (inputStarted === undefined) return;
      result.translatedTranscript = true;
      if (checkReverseMeaning) reverseCaption = (reverseCaption + event.text).slice(0,400);
      if (canSavePolishCaption && !polishCaptionRejected) {
        if (polishCaption.length + event.text.length > 400 || secrets.some(secret => secret && (polishCaption+event.text).includes(secret))) {
          polishCaption = ''; polishCaptionRejected = true;
        } else polishCaption += event.text;
      }
      if (options.saveSpeech && !captureRejected) {
        if (capturedCaption.length + event.text.length > 400) rejectCapture('caption_limit');
        else {
          capturedCaption += event.text;
          if (secrets.some(secret => secret && capturedCaption.includes(secret)) || /sk-[A-Za-z0-9_-]+|auth_tokens\/|AIza[A-Za-z0-9_-]+|Bearer\s|[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(capturedCaption)) rejectCapture('caption_rejected');
        }
      }
    });
    provider.onTranslatedAudio(frame => {
      if (inputStarted === undefined) return;
      lastAudio = Date.now();
      if (context.provider === 'openai') measureWireAudio(frame);
      result.audioOutput.deliveredFrameCount++; result.audioOutput.deliveredDurationMs += frame.samples.length/frame.sampleRate*1000;
      if (options.saveSpeech && !captureRejected) {
        const duration = frame.samples.length / frame.sampleRate * 1000;
        if (capturedDurationMs + duration > 30_000) rejectCapture('audio_duration_limit');
        else { capturedDurationMs += duration; capturedFrames.push({ sampleRate: frame.sampleRate, samples: frame.samples.slice() }); }
      }
    });
    provider.onTurnEnd(() => { if (inputStarted !== undefined) turnComplete = true; });
    provider.onError(code => addError(new Error(code), 'provider'));
    await bounded(provider.start(credential), timing.setup);
    const setupDeadline = Date.now() + timing.setup;
    while (!result.setupAccepted && !failed && Date.now() < setupDeadline) await pause(20);
    if (!result.setupAccepted) { if (!failed) addError(new Error('setup_timeout'), 'setup'); result.completion = 'setup_failed'; return result; }
    if (failed) { result.completion = 'setup_failed'; return result; }
    inputStarted = Date.now();
    result.inputPattern.speechStartedAtMs = inputStarted-startedAt;
    if (options.polishTail !== undefined) beginPolishTailInput(options.polishTail,value=>observed.send(value));
    const chunkSize = Math.round(frame.sampleRate / 10);
    const limit = Math.min(frame.samples.length, Math.round(frame.sampleRate * timing.sampleLimit / 1000));
    for (let offset = 0; offset < limit && !failed; offset += chunkSize) {
      const lastSpeechOffset = result.polish?.sampleFacts?.lastSpeechOffsetMs;
      if (result.polish && lastSpeechOffset !== null && lastSpeechOffset !== undefined) {
        const chunkStartMs = offset/frame.sampleRate*1000;
        const chunkEndMs = Math.min(offset+chunkSize,limit)/frame.sampleRate*1000;
        if (lastSpeechOffset>chunkStartMs && lastSpeechOffset<=chunkEndMs) result.polish.voicedInputEndedAtMs=Date.now()-startedAt+lastSpeechOffset-chunkStartMs;
      }
      harnessSending = true;
      try { provider.sendAudio({ sampleRate: frame.sampleRate, samples: frame.samples.subarray(offset, Math.min(offset + chunkSize, limit)) }); }
      finally { harnessSending = false; }
      result.inputPattern.speechSentMs += Math.min(chunkSize, limit-offset) / frame.sampleRate * 1000;
      await pause(timing.pace);
    }
    result.inputPattern.speechEndedAtMs = Date.now()-startedAt;
    const sendSilence = () => {
      harnessSending = true;
      try { provider!.sendAudio({ sampleRate: frame.sampleRate, samples: new Float32Array(chunkSize) }); }
      finally { harnessSending = false; }
      result.inputPattern.silenceSentMs += 100;
    };
    if (options.experiment === 'trailing-silence') {
      for (let index=0; index<20 && !failed; index++) { sendSilence(); await pause(timing.pace); }
    }
    if (options.experiment !== 'continuous-silence' && !failed) {
      result.inputPattern.endInputCalledAtMs = Date.now()-startedAt;
      if (options.polishTail !== undefined) await endPolishTailInput(options.polishTail,{send:value=>observed.send(value),wait:pause,isCancelled:()=>failed});
      else if (options.experiment === 'trailing-silence') observed.send({ realtimeInput: { audioStreamEnd: true } });
      else provider.endInput();
      if (context.provider === 'gemini') {
        const flushDeadline = Date.now()+3000;
        while (result.inputPattern.endInput !== 'sent' && !failed && Date.now()<flushDeadline) await pause(20);
        if (result.inputPattern.endInput !== 'sent' && !failed) addError(new Error('input_flush_timeout'),'input');
      }
    }
    const drainStarted = Date.now();
    const deadline = drainStarted + timing.drain;
    let observedCompletion: 'turn_complete' | 'output_quiet' | undefined;
    while (!failed && Date.now() < deadline) {
      if (result.sourceTranscript && result.translatedTranscript && result.audioOutput.nonSilentFrameCount > 0 && (turnComplete || Date.now() - lastAudio >= timing.quiet)) {
        observedCompletion = turnComplete ? 'turn_complete' : 'output_quiet';
        if (options.experiment !== 'continuous-silence') {
          result.completion = observedCompletion; result.inputPattern.drainElapsedMs = Date.now()-drainStarted; return result;
        }
      }
      if (options.experiment === 'continuous-silence') { sendSilence(); await pause(Math.min(timing.pace, Math.max(0, deadline-Date.now()))); }
      else await pause(20);
    }
    result.inputPattern.drainElapsedMs = Date.now()-drainStarted;
    if (!failed && observedCompletion) { result.completion = observedCompletion; return result; }
    if (!failed && result.sourceTranscript && result.translatedTranscript && result.audioOutput.nonSilentFrameCount > 0) {
      result.completion = 'output_observed_at_deadline'; return result;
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
    if (result.diagnostics) result.diagnostics.clientClosedAtMs = Date.now()-startedAt;
    if (result.polish) {
      const matches = (codes: string[],language: Language) => codes.length>0 && codes.every(code=>code.toLowerCase().split('-')[0]===language);
      result.polish.codesMatch = matches(result.sourceCodes,context.source) && matches(result.translatedCodes,context.target);
      const firstAudio = result.audioOutput.firstNonSilentAudioMs;
      if (firstAudio !== null && result.inputPattern.speechStartedAtMs !== undefined && result.inputPattern.speechEndedAtMs !== undefined) {
        const firstAt = result.inputPattern.speechStartedAtMs+firstAudio;
        result.polish.firstNonSilentAfterInputEndMs = firstAt-result.inputPattern.speechEndedAtMs;
        if (result.polish.voicedInputEndedAtMs !== undefined) result.polish.firstNonSilentAfterSpeechMs=firstAt-result.polish.voicedInputEndedAtMs;
      }
      if (checkReverseMeaning) result.polish.reverseMeaning={entrance:/\b(?:entrance|entry|gate)\b/i.test(reverseCaption),water:/\bwater\b/i.test(reverseCaption),request:/\b(?:want|need|would like|like some)\b/i.test(reverseCaption)};
      reverseCaption='';
      if (canSavePolishCaption) {
        const caption = polishCaptionRejected ? undefined : safePolishCaption(polishCaption,secrets);
        result.polish.captionStatus = caption ? 'saved' : 'rejected';
        if (caption) { result.polish.caption=caption; result.polish.markers=inspectArabicMarkers(caption); }
      } else result.polish.captionStatus = 'not_authorized';
      polishCaption = '';
    }
    if (options.saveSpeech) {
      const language = context.target as 'ar' | 'zh';
      const targetMatches = result.translatedCodes.length > 0 && result.translatedCodes.every(code => language === 'ar' ? /^ar(?:-|$)/i.test(code) : /^zh(?:-|$)/i.test(code));
      if (captureRejected) result.capture = { status: 'not_saved', reason: captureRejected };
      else if (!targetMatches) result.capture = { status: 'not_saved', reason: 'returned_target_mismatch' };
      else if (result.errors.length || !result.sourceTranscript || !result.translatedTranscript || !capturedCaption.trim() || result.audioOutput.nonSilentFrameCount === 0 || !['turn_complete','output_quiet','output_observed_at_deadline'].includes(result.completion)) {
        result.capture = { status: 'not_saved', reason: 'translation_not_verified' };
      } else {
        try {
          if (!options.saveTranslatedSpeech || !['en.wav','en-long.wav'].includes(result.sample.file)) throw new Error('capture_sink_unavailable');
          const saved = options.saveTranslatedSpeech(language, capturedFrames, capturedCaption.replace(/\s+/g,' ').trim(), {
            engine: 'Gemini Live translation', model: 'gemini-3.5-live-translate-preview', date: new Date().toISOString(), taskSession: result.taskSession ?? 0,
            sourceFixture: result.sample.file as 'en.wav' | 'en-long.wav', returnedSourceCodes: [...result.sourceCodes], returnedTranslatedCodes: [...result.translatedCodes],
          });
          result.capture = { status: 'saved', file: saved.file, durationSeconds: saved.durationSeconds, manifest: 'tests/fixtures/speech/manifest.json' };
        } catch { result.capture = { status: 'not_saved', reason: 'sample_persistence_failed' }; }
      }
      capturedFrames.length = 0; capturedCaption = '';
    }
    if (result.taskSession !== undefined) options.taskLease!.finish(result.taskSession, result.errors.length || result.capture?.status === 'not_saved' ? 'failed' : 'finished');
  }
  return result;
}

export async function runLiveCheck(options: CheckOptions): Promise<CheckReport> {
  validatePolishOptions({...options,source:options.directions?.[0]?.source,target:options.directions?.[0]?.target});
  if (!options.fixture && !options.taskLease) throw new Error('task_budget_required');
  if (!options.fixture && options.directions?.some(direction => direction.provider !== 'gemini')) throw new Error('task_provider_not_authorized');
  if (options.diagnostic && (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(options.diagnostic) || options.directions?.length !== 1 || options.directions[0].provider !== 'gemini')) throw new Error('invalid_diagnostic');
  if (options.experiment) {
    const direction = options.directions?.[0];
    if (!options.diagnostic || !experiments.includes(options.experiment) || direction?.source !== 'en' ||
      (options.experiment === 'target-control' ? direction.target !== 'es' && direction.target !== 'fr' : options.experiment === 'long-speech' ? direction.target !== 'ar' && direction.target !== 'zh' : direction.target !== 'ar')) throw new Error('invalid_experiment');
  }
  if (options.saveSpeech && (!options.diagnostic || (options.experiment && options.experiment !== 'long-speech') || options.directions?.[0]?.source !== 'en' || !['ar','zh'].includes(options.directions[0].target) || !options.saveTranslatedSpeech)) throw new Error('invalid_capture');
  const limit = options.diagnostic ? 1 : options.sessionLimit ?? 12;
  if (!Number.isInteger(limit) || limit < 1 || limit > 12) throw new Error('session_limit');
  const report: CheckReport = { mode: options.fixture ? 'fixture' : 'live', attempts: [], skipped: [], sessions: 0, limit, budgetReached: false,
    startedAt: new Date().toISOString(), ...(options.diagnostic ? { diagnostic: options.diagnostic } : {}) };
  for (const direction of options.directions ?? (options.fixture ? directions : directions.filter(direction => direction.provider === 'gemini'))) {
    const key = options.keys[direction.provider];
    if (!key) { if (!report.skipped.includes(direction.provider)) report.skipped.push(direction.provider); continue; }
    let variant: SetupVariant = { token: 'production', socket: 'production' };
    if (options.polishDialect !== undefined) variant.polishDialect = options.polishDialect;
    if (options.polishTail !== undefined) variant.polishTail = options.polishTail;
    if (options.experiment === 'echo') variant.echoTargetLanguage = true;
    if (options.experiment === 'no-resumption') variant.omitSessionResumption = true;
    if (options.experiment === 'guide-transcripts') variant.socket = 'guide-transcripts';
    if (options.experiment === 'guide-rest') variant.token = 'guide-rest';
    if (options.experiment === 'unlocked-token') variant.omitTokenSetup = true;
    while (true) {
      if (!options.fixture && options.taskLease!.status().remaining === 0) { report.budgetReached = true; break; }
      if (report.sessions >= limit) { report.budgetReached = true; break; }
      const result = await runAttempt({ ...direction, variant: { ...variant }, attempt: ++report.sessions }, key, options);
      report.attempts.push(result);
      // The authorized task is one-at-a-time observation. Live calls never auto-retry.
      if (!options.fixture || options.diagnostic) break;
      const rejected = result.errors.find(error => error.schemaRejection);
      if (direction.provider !== 'gemini' || !rejected || result.setupAccepted) break;
      if (rejected.stage === 'credential' && variant.socket === 'production' && rejected.fields.some(field => field === 'inputAudioTranscription' || field === 'outputAudioTranscription')) variant = { ...variant, socket: 'guide-transcripts' };
      else if (rejected.stage === 'credential' && variant.token === 'production') variant = { ...variant, token: 'guide-rest' };
      else if (rejected.stage === 'setup' && variant.socket === 'production') variant = { ...variant, socket: 'guide-transcripts' };
      else break;
    }
  }
  if (!options.fixture) report.taskBudget = options.taskLease!.status();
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
  const lines = [`# Live check — ${report.diagnostic ?? 'standard'} — ${report.startedAt}`, '', `Mode: **${report.mode}**. Sessions attempted: ${report.sessions}/${report.limit}.`, '',
    report.mode === 'fixture' ? 'No live provider call was made by this fixture invocation. These are protocol fixture results, not model quality, latency, setup acceptance, or Mandarin detection evidence. The earlier unintended test invocation is documented separately in [the incident record](live-check-incident.md).' : 'Only observations from this invocation are listed. Successful setup is not a translation-quality assessment.', '',
    report.mode === 'fixture' ? 'Both live providers were skipped. Fixture credentials are synthetic; no environment file or real key was used by the explicit --fixture command.' : `Skipped for missing key: ${report.skipped.join(', ') || 'none'}.`,
    `Budget reached: ${report.budgetReached ? 'yes' : 'no'}.`, '',
    ...(report.taskBudget ? [`Task budget: ${report.taskBudget.used}/${report.taskBudget.limit} consumed; ${report.taskBudget.remaining} remain. No automatic live retry.`, ''] : []),
    'The exact outbound configuration is recorded below. OpenAI config is carried in the credential request; there is no separate socket setup packet. Returned language codes are read only from wire fields, never inferred from the configured target.', '',
    'Input is paced in 100 ms speech chunks (accelerated in fixtures). Results include a bounded drain after input; the application Stop path discards any later output. Output quiet is an observation, not an OpenAI utterance-complete event.', '',
    'Audio metrics contain numbers only. Frame/zero/RMS counts measure wire PCM; delivered counts measure provider callbacks after filtering. Non-silent frames have RMS above 0.001; first non-silent latency is measured from sample input and last non-silent time from attempt start. output_observed_at_deadline means source/translated captions and non-silent output arrived, but full completion was not confirmed before the bound. Input reports distinguish harness speech/silence from provider padding and record the actual wire end event; the drain begins after that event.', '',
    'Arabic/Mandarin samples made with a fallback English voice do not establish Arabic/Mandarin input recognition. When the actual fallback speech is English and the target is English, no output may be intentional (same-as-target suppression); that direction is inconclusive. An English→Mandarin probe may establish an observed output code only. Empty returned-code arrays mean the provider did not supply a code.', '',
    '## Attempts', '', '| # | Provider / direction | Variant | Setup | Source / translated text | Audio / first ms | Returned source / translated codes | Result |', '|---|---|---|---|---|---|---|---|'];
  for (const attempt of report.attempts) lines.push(`| ${attempt.attempt} | ${attempt.provider} ${attempt.source}→${attempt.target}${attempt.probe ? ' probe' : ''} | ${attempt.experiment}; ${attempt.variant.token} / ${attempt.variant.socket} | ${attempt.setupAccepted} | ${attempt.sourceTranscript} / ${attempt.translatedTranscript} | ${attempt.translatedAudio} / ${attempt.firstAudioMs ?? '—'} | ${attempt.sourceCodes.join(',') || '—'} / ${attempt.translatedCodes.join(',') || '—'} | ${attempt.completion} |`);
  lines.push('', '## Configuration and sanitized errors', '', 'Provider free-text errors are omitted because they may echo credentials or speech; safe codes, known schema field names and the rejection classification are retained.', '',
    report.attempts.some(attempt => attempt.polish?.captionStatus === 'saved') ? 'Only bounded Arabic captions for authorized fixed English dialect probes are retained. No audio, source captions, Arabic-input captions or ordinary conversations are saved. Marker counts are lexical evidence, not proof of accent.' : report.attempts.some(attempt => attempt.capture) ? 'Explicit sample saving was requested. Only a verified, bounded translated WAV and its short caption/provenance in the speech manifest may be saved; each capture outcome and artifact path is recorded below. No audio or caption content appears in this report.' : 'No audio or transcripts are saved.', '',
    ...(report.attempts.some(attempt=>attempt.polish) ? ['Polish timing is signed first non-silent wire audio minus the scheduled last voiced input boundary (10 ms RMS threshold), with full-file input-end timing also retained. Negative means output arrived before speech finished. This is neither acoustic playback nor physical-phone latency. Saudi/Egyptian samples test synthetic wording, not native accents; only in-memory English meaning checks survive as booleans.', ''] : []));
  for (const attempt of report.attempts) {
    lines.push(`### Attempt ${attempt.attempt}`, '', '```json', JSON.stringify({ sample: attempt.sample, configuredTarget: attempt.configuredTarget,
      taskSession: attempt.taskSession, experiment: attempt.experiment, polish: attempt.polish, inputPattern: attempt.inputPattern, audioOutput: attempt.audioOutput, capture: attempt.capture, credentialRequest: attempt.credentialRequest ?? null, setupMessage: attempt.setupMessage ?? null, errors: attempt.errors,
      ...(attempt.diagnostics ? { diagnostics: attempt.diagnostics } : {}) }, null, 2), '```', '');
  }
  lines.push('## Still needs live evidence', '', report.mode === 'fixture'
    ? '- Gemini production setup versus the guide alternatives remains unverified. No production protocol was changed on fixture evidence.\n- Actual returned Mandarin codes, native Arabic/Mandarin source recognition, model access, and real translation latency remain pending.'
    : '- Inspect the observations above; any failed, skipped or fallback-language direction remains unverified. Only change the production setup after a reproducible live schema rejection and a passing provider regression test.', '',
    'The diagnostic alternatives follow the [Google translation guide](https://aistudio.google.com/docs/live-api/live-translate); the production shape follows the [Live schema](https://aistudio.google.com/api-reference/live). The runner uses the [OpenAI translation protocol](https://developers.openai.com/api/docs/guides/realtime-translation).', '');
  return lines.join('\n');
}

export async function appendCheckReport(report: CheckReport, destination: string | URL): Promise<void> {
  let exists = false;
  try { exists = (await stat(destination)).size > 0; }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  await appendFile(destination, `${exists ? '\n\n---\n\n' : ''}${renderReport(report)}`);
}

export function checkFailed(report: CheckReport): boolean {
  const finalDirections = new Map<string, AttemptResult>();
  for (const attempt of report.attempts) finalDirections.set(`${attempt.provider}/${attempt.source}/${attempt.target}/${!!attempt.probe}`, attempt);
  return report.budgetReached || [...finalDirections.values()].some(attempt => !attempt.setupAccepted || attempt.errors.length > 0 || attempt.capture?.status === 'not_saved' || (attempt.polish && !attempt.polish.codesMatch) ||
    (attempt.completion !== 'inconclusive_same_language_fallback' && (!attempt.sourceTranscript || !attempt.translatedTranscript || attempt.audioOutput.nonSilentFrameCount === 0)));
}

export function resolveFixtureMode(explicitFixture: boolean, hasGeminiKey: boolean, saveSpeech: boolean): boolean {
  const useFixtures = explicitFixture || !hasGeminiKey;
  if (saveSpeech && useFixtures) throw new Error('capture_requires_live_key');
  return useFixtures;
}

function validatePolishOptions(options: {diagnostic?: string; source?: string; target?: string; experiment?: string; saveSpeech?: boolean; polishDialect?: string; polishSample?: string; polishTail?: string}): void {
  if (options.polishDialect === undefined && options.polishTail === undefined && options.polishSample === undefined) return;
  if (!options.diagnostic || options.experiment || options.saveSpeech || !options.polishSample || (options.polishDialect !== undefined) === (options.polishTail !== undefined)) throw new Error('invalid_polish');
  if (options.polishDialect !== undefined) {
    if (!validPolishDialect(options.polishDialect) || !validPolishDialectSample(options.polishSample)) throw new Error('invalid_polish');
    const reverse = !permitsPolishCaption(options.polishSample);
    if (reverse ? options.source !== 'ar' || options.target !== 'en' || options.polishDialect !== 'baseline' : options.source !== 'en' || options.target !== 'ar') throw new Error('invalid_polish');
  } else {
    parsePolishTail(options.polishTail); parsePolishSample(options.polishSample);
    if (options.source !== 'en' || options.target !== 'ar') throw new Error('invalid_polish');
  }
}

export async function main({ fixture, reportPath, diagnostic, source, target, experiment, saveSpeech, polishDialect, polishSample, polishTail }: { fixture: boolean; reportPath?: string; diagnostic?: string; source?: string; target?: string; experiment?: string; saveSpeech?: boolean; polishDialect?: string; polishSample?: string; polishTail?: string }): Promise<void> {
  let lease: TaskLease | undefined;
  try {
    validatePolishOptions({diagnostic,source,target,experiment,saveSpeech,polishDialect,polishSample,polishTail});
    const languages = new Set(['ar','en','zh','ur','hi','id','tr','fr','es','bn']);
    if (diagnostic && (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(diagnostic) || !source || !target || !languages.has(source) || !languages.has(target) || source === target)) throw new Error('invalid_diagnostic');
    if (experiment && (!diagnostic || !experiments.includes(experiment as Experiment) || source !== 'en' || (experiment === 'target-control' ? target !== 'es' && target !== 'fr' : experiment === 'long-speech' ? target !== 'ar' && target !== 'zh' : target !== 'ar'))) throw new Error('invalid_experiment');
    if (saveSpeech && (fixture || !diagnostic || (experiment && experiment !== 'long-speech') || source !== 'en' || !target || !['ar','zh'].includes(target))) throw new Error('invalid_capture');
    let keys: Partial<Record<ProviderId, string>> = {};
    if (!fixture) {
      lease = acquireTaskLease();
      try { loadEnvFile(new URL('../.env.local', import.meta.url)); }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error('env_file_unreadable'); }
      // This task authorizes Gemini only; do not inspect an unrelated provider key.
      keys = { gemini: process.env.GEMINI_API_KEY };
    }
    const useFixtures = resolveFixtureMode(fixture, !!keys.gemini, !!saveSpeech);
    console.log('OpenAI: skipped live check (this task authorizes Gemini only).');
    if (!keys.gemini) console.log('Gemini: skipped live check (no key supplied to this run).');
    const dependencies = useFixtures ? fixtureDependencies() : { fetcher: fetch, socketFactory: (_context: AttemptContext, diagnostics: { onClose: (event: { code: number; reason: string }) => void }) => new NodeSocketTransport({ onClose: diagnostics.onClose }) };
    const report = await runLiveCheck({ ...dependencies, keys: useFixtures ? { openai: 'fixture-key', gemini: 'fixture-key' } : keys,
      speech: readSpeechSample, fixture: useFixtures, taskLease: useFixtures ? undefined : lease,
      ...(experiment ? { experiment: experiment as Experiment } : {}),
      ...(saveSpeech ? { saveSpeech: true, saveTranslatedSpeech } : {}),
      ...(polishDialect ? {polishDialect:polishDialect as ArabicRegister,polishSample,polishSpeech:()=>readPolishDialectSpeech(polishSample as PolishDialectSample)} : {}),
      ...(polishTail !== undefined ? {polishTail:parsePolishTail(polishTail),polishSample,polishSpeech:()=>readPolishTailSpeech(parsePolishSample(polishSample))} : {}),
      longSpeech: () => ({ frame: parsePcmWav(readFileSync(new URL('../tests/fixtures/speech/en-long.wav', import.meta.url))),
        sample: JSON.parse(readFileSync(new URL('../tests/fixtures/speech/en-long.json', import.meta.url),'utf8')) as Speech['sample'] }),
      ...(diagnostic ? { diagnostic, directions: [{ provider: 'gemini' as const, source: source as Language, target: target as Language }] } : {}),
      ...(useFixtures ? { timings: { pace: 20, quiet: 20, drain: 1000, sampleLimit: 400 } } : {}) });
    const reportsDirectory = new URL('../.live-results/reports/', import.meta.url);
    if (!reportPath) await mkdir(reportsDirectory, { recursive: true });
    const reportName = polishDialect ? 'polish-dialect.md' : polishTail !== undefined ? 'polish-tail.md' : 'live-check.md';
    await appendCheckReport(report, reportPath ?? new URL(reportName, reportsDirectory));
    console.log(`${useFixtures ? 'Fixture' : 'Live'} check: ${report.sessions}/${report.limit} sessions; sanitized report written.`);
    if (checkFailed(report)) process.exitCode = 1;
  } catch {
    console.error('Live-check failed before a safe report could be completed. Check speech fixtures and local configuration. No provider error text was printed.');
    process.exitCode = 1;
  } finally {
    lease?.release();
  }
}
