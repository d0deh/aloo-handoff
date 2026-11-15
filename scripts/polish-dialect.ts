import { readFileSync } from 'node:fs';
import type { ArabicRegister } from '../src/providers/gemini-instruction';
import { parsePcmWav } from './speech';

export const polishDialectSamples = ['where','want','price','now','what','price-cost','saudi','egyptian'] as const;
export type PolishDialectSample = typeof polishDialectSamples[number];
export const captionSamples = ['where','want','price','now','what','price-cost'] as const;
export const dialectMarkers = {
  egyptian: ['فين','عايز','عاوز','ازاي','دلوقتي','ايه','كام','بكام','ده'],
  strongEgyptian: ['عايز','عاوز','ازاي','دلوقتي','ايه','بكام','ده'],
  standard: ['أين','أريد','كم','الآن','ماذا','ما','هذا'],
  gulf: ['وين','أبغى','ابي','أبي','الحين','وش'],
} as const;

export function validPolishDialect(value: unknown): value is ArabicRegister {
  return typeof value === 'string' && ['baseline','msa','gulf'].includes(value);
}
export function validPolishDialectSample(value: unknown): value is PolishDialectSample {
  return typeof value === 'string' && polishDialectSamples.includes(value as PolishDialectSample);
}
export function permitsPolishCaption(sample: unknown): boolean {
  return typeof sample === 'string' && (captionSamples as readonly string[]).includes(sample);
}
export function readPolishDialectSpeech(sample: PolishDialectSample) {
  if (!validPolishDialectSample(sample)) throw new Error('sample_invalid');
  const language = permitsPolishCaption(sample) ? 'en' : 'ar';
  return { frame: parsePcmWav(readFileSync(new URL(`../test-results/polish-input/${sample}.wav`, import.meta.url))),
    sample: { requestedLanguage: language, spokenLanguage: language, fallback: false, file: `${sample}.wav` } };
}
export function safePolishCaption(text: string, secrets: string[]): string | undefined {
  const normalized = text.replace(/\s+/g,' ').trim();
  if (!normalized || normalized.length > 400 || secrets.some(secret => secret && normalized.includes(secret)) ||
    /sk-[\w-]+|AIza[\w-]+|auth_tokens\/|Bearer\s|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text) ||
    /[^\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\u200c\u200d\s0-9.,!?؟،؛:()\-]/u.test(normalized)) return undefined;
  return normalized;
}
export function inspectArabicMarkers(caption: string) {
  const normalize = (value: string) => value.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا');
  const words = new Set(normalize(caption).split(/[^\u0621-\u064a]+/u).filter(Boolean));
  return Object.fromEntries(Object.entries(dialectMarkers).map(([kind, markers]) => [kind, [...new Set(markers.filter(marker => words.has(normalize(marker))))]])) as Record<keyof typeof dialectMarkers, string[]>;
}
