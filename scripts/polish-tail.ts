import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { encodePcm16 } from '../src/providers/pcm';
import type { AudioFrame } from '../src/providers/types';
import { parsePcmWav } from './speech';

// Harness-only variants. No production provider configuration is changed here.
export const polishTailValues = ['2000', '1600', '1500', '1000', '700', '400', '0', 'manual'] as const;
export type PolishTail = typeof polishTailValues[number];
export type PolishSample = 'short' | 'five';
type Setup = Record<string, unknown>;
type Send = (value: unknown) => void;

export function parsePolishTail(value: unknown): PolishTail {
  if (typeof value !== 'string' || !polishTailValues.includes(value as PolishTail)) throw new Error('invalid_polish_tail');
  return value as PolishTail;
}

export function parsePolishSample(value: unknown): PolishSample {
  if (value !== 'short' && value !== 'five') throw new Error('invalid_polish_sample');
  return value;
}

function object(value: unknown): Setup {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Setup : {};
}

/** Apply identically to token constraints and socket setup, before connecting. */
export function applyPolishTailSetup(setup: Setup, value: PolishTail): Setup {
  const mode = parsePolishTail(value);
  if (mode !== 'manual') return setup;
  const realtime = object(setup.realtimeInputConfig);
  return {
    ...setup,
    realtimeInputConfig: {
      ...realtime,
      automaticActivityDetection: { ...object(realtime.automaticActivityDetection), disabled: true },
    },
  };
}

/** Manual activity must start before its first audio packet, never after it. */
export function beginPolishTailInput(value: PolishTail, send: Send, isCancelled: () => boolean = () => false): void {
  const mode = parsePolishTail(value);
  if (mode === 'manual' && !isCancelled()) send({ realtimeInput: { activityStart: {} } });
}

export type PolishTailResult = {
  mode: PolishTail;
  syntheticAudioMs: number;
  endSignal: 'activityEnd' | 'audioStreamEnd';
  ended: boolean;
};

/**
 * Run instead of provider.endInput(). Source audio still uses the actual provider.
 * Send through the harness observer so padding and the actual end event are counted.
 * A 100 ms wait precedes each 100 ms zero packet, matching production tail pacing.
 * Manual VAD never sends audioStreamEnd; default VAD never sends activityEnd.
 * Docs: https://aistudio.google.com/docs/live-api/capabilities#disable-automatic-vad
 * Translation-specific support remains an experimental observation, not assumed.
 */
export async function endPolishTailInput(value: PolishTail, options: {
  send: Send;
  wait: (milliseconds: number) => Promise<void>;
  isCancelled: () => boolean;
}): Promise<PolishTailResult> {
  const mode = parsePolishTail(value);
  const result: PolishTailResult = { mode, syntheticAudioMs: 0, endSignal: mode === 'manual' ? 'activityEnd' : 'audioStreamEnd', ended: false };
  if (options.isCancelled()) return result;
  const frameCount = mode === 'manual' ? 0 : Number(mode) / 100;
  const pcm = encodePcm16(new Float32Array(1600));
  for (let index = 0; index < frameCount; index++) {
    await options.wait(100);
    if (options.isCancelled()) return result;
    options.send({ realtimeInput: { audio: { data: pcm, mimeType: 'audio/pcm;rate=16000' } } });
    result.syntheticAudioMs += 100;
    if (options.isCancelled()) return result;
  }
  if (options.isCancelled()) return result;
  options.send({ realtimeInput: mode === 'manual' ? { activityEnd: {} } : { audioStreamEnd: true } });
  result.ended = true;
  return result;
}

export function readPolishTailSpeech(value: PolishSample, reader: (path: URL) => Uint8Array = path => readFileSync(path)) {
  const sample = parsePolishSample(value);
  const bytes = reader(new URL(`../test-results/polish-input/${sample}.wav`, import.meta.url));
  return {
    frame: parsePcmWav(bytes),
    sample: { requestedLanguage: 'en', spokenLanguage: 'en', fallback: false, file: `test-results/polish-input/${sample}.wav` },
  };
}

/** Numeric fixture identity/boundaries only; never stores audio or decoded words. */
export function polishSpeechFacts(frame: AudioFrame) {
  if (!Number.isFinite(frame.sampleRate) || frame.sampleRate <= 0 || !frame.samples.length) throw new Error('invalid_polish_sample');
  if (frame.samples.some(sample => !Number.isFinite(sample))) throw new Error('invalid_polish_sample');
  const window = Math.max(1, Math.round(frame.sampleRate / 100));
  let first = -1;
  let last = -1;
  for (let offset = 0; offset < frame.samples.length; offset += window) {
    const end = Math.min(frame.samples.length, offset + window);
    let energy = 0;
    for (let index = offset; index < end; index++) energy += frame.samples[index] ** 2;
    if (Math.sqrt(energy / (end - offset)) > 0.001) {
      if (first === -1) first = offset;
      last = end;
    }
  }
  const digest = createHash('sha256');
  digest.update(`${frame.sampleRate}:`);
  // PCM16 canonical representation makes the hash independent of host float byte order.
  digest.update(encodePcm16(frame.samples));
  return {
    pcmSha256: digest.digest('hex'),
    durationMs: frame.samples.length / frame.sampleRate * 1000,
    firstSpeechOffsetMs: first < 0 ? null : first / frame.sampleRate * 1000,
    lastSpeechOffsetMs: last < 0 ? null : last / frame.sampleRate * 1000,
    boundaryMethod: '10ms-rms-above-0.001' as const,
  };
}
