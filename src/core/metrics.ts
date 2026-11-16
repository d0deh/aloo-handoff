import type { Language, Mode, ProviderId } from '../providers/types';
import { isSpeechFailureReason, type SpeechFailureReason } from './speech-failure';

export type UtteranceMetric = {
  id: string;
  startedAt: string;
  provider: ProviderId;
  languageA: Language;
  languageB: Language;
  sourceLanguage: Language | null;
  targetLanguage: Language | null;
  mode: Mode;
  playbackVoice?: 'live'|'saudi';
  speechFailure?: SpeechFailureReason;
  firstTranslatedCaptionMs: number | null;
  firstSourceCaptionMs: number | null;
  firstAudioReceivedMs: number | null;
  playbackOnsetMs: number | null;
  endToAudioMs: number | null;
  audioSecondsSent: number;
  muted: boolean;
  outcome: 'completed' | 'cancelled' | 'no_output' | 'ambiguous' | 'error';
};

export const METRICS_STORAGE_KEY = 'alo.metrics.v1';
export const MAX_METRICS = 1000;

export function percentile(values: readonly number[], percentileValue: number): number | null {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  if (percentileValue === 50) {
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  }
  return sorted[Math.max(0, Math.min(sorted.length - 1, Math.ceil(percentileValue / 100 * sorted.length) - 1))];
}

export type MetricSummary = {
  provider: ProviderId;
  languageA: Language;
  languageB: Language;
  mode: Mode;
  playbackVoice?: UtteranceMetric['playbackVoice'];
  count: number;
  captionSamples: number;
  audioSamples: number;
  firstCaptionMedian: number | null;
  firstCaptionP95: number | null;
  endToAudioMedian: number | null;
  endToAudioP95: number | null;
  sourceMedian: number | null;
  sourceP95: number | null;
  receivedMedian: number | null;
  receivedP95: number | null;
  playbackMedian: number | null;
  playbackP95: number | null;
};

export function summarizeMetrics(rows: readonly UtteranceMetric[]): MetricSummary[] {
  const groups = new Map<string, UtteranceMetric[]>();
  for (const row of rows) {
    const key = `${row.provider}:${row.languageA}:${row.languageB}:${row.mode}:${row.playbackVoice??''}`;
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return [...groups.values()].map(group => {
    const valid = group.filter(row => row.outcome === 'completed');
    const caption = valid.flatMap(row => row.firstTranslatedCaptionMs === null ? [] : [row.firstTranslatedCaptionMs]);
    const audio = valid.flatMap(row => row.endToAudioMs === null || row.muted ? [] : [row.endToAudioMs]);
    const samples = (key: 'firstSourceCaptionMs'|'firstAudioReceivedMs'|'playbackOnsetMs') => valid.flatMap(row => row[key] === null || (key === 'playbackOnsetMs' && row.muted) ? [] : [row[key]]);
    return {
      provider: group[0].provider, languageA: group[0].languageA, languageB: group[0].languageB,
      mode: group[0].mode, playbackVoice:group[0].playbackVoice, count: group.length, captionSamples: caption.length, audioSamples: audio.length,
      firstCaptionMedian: percentile(caption, 50), firstCaptionP95: percentile(caption, 95),
      endToAudioMedian: percentile(audio, 50), endToAudioP95: percentile(audio, 95),
      sourceMedian: percentile(samples('firstSourceCaptionMs'), 50), sourceP95: percentile(samples('firstSourceCaptionMs'), 95),
      receivedMedian: percentile(samples('firstAudioReceivedMs'), 50), receivedP95: percentile(samples('firstAudioReceivedMs'), 95),
      playbackMedian: percentile(samples('playbackOnsetMs'), 50), playbackP95: percentile(samples('playbackOnsetMs'), 95),
    };
  });
}

const metricColumns: (keyof UtteranceMetric)[] = ['id', 'startedAt', 'provider', 'languageA', 'languageB', 'sourceLanguage', 'targetLanguage', 'mode', 'firstSourceCaptionMs', 'firstTranslatedCaptionMs', 'firstAudioReceivedMs', 'playbackOnsetMs', 'endToAudioMs', 'audioSecondsSent', 'muted', 'outcome', 'playbackVoice', 'speechFailure'];
export function metricsToCsv(rows: readonly UtteranceMetric[]): string {
  const cell = (value: unknown) => {
    const valueString = value === null || value === undefined ? '' : String(value);
    return `"${valueString.replaceAll('"', '""')}"`;
  };
  return [metricColumns.join(','), ...rows.map(row => metricColumns.map(column => cell(row[column])).join(','))].join('\r\n');
}

/** Validate persisted values without ever accepting transcript/audio fields. */
export function parseMetrics(raw: string | null): UtteranceMetric[] {
  if (!raw) return [];
  try {
    const rows: unknown = JSON.parse(raw);
    if (!Array.isArray(rows)) return [];
    // Legacy ambiguous caption timings cannot be assigned to either caption
    // kind. Preserve the record while leaving the new observations missing.
    return rows.map(row => row && typeof row === 'object' ? { firstSourceCaptionMs:null, firstTranslatedCaptionMs:null, firstAudioReceivedMs:null, playbackOnsetMs:null, ...row } : row).filter((row): row is UtteranceMetric => {
      if (!row || typeof row !== 'object') return false;
      const item = row as Record<string, unknown>;
      const timing = (value: unknown) => value === null || typeof value === 'number' && Number.isFinite(value) && value >= 0;
      return typeof item.id === 'string' && typeof item.startedAt === 'string' &&
        ['openai','gemini'].includes(String(item.provider)) && ['hold','auto'].includes(String(item.mode)) &&
        typeof item.languageA === 'string' && typeof item.languageB === 'string' &&
        timing(item.firstSourceCaptionMs) && timing(item.firstTranslatedCaptionMs) && timing(item.firstAudioReceivedMs) && timing(item.playbackOnsetMs) && timing(item.endToAudioMs) &&
        typeof item.audioSecondsSent === 'number' && Number.isFinite(item.audioSecondsSent) && item.audioSecondsSent >= 0 &&
        typeof item.muted === 'boolean' && ['completed','cancelled','no_output','ambiguous','error'].includes(String(item.outcome));
    }).slice(-MAX_METRICS).map(row => Object.fromEntries(metricColumns
      .filter(key=>key!=='playbackVoice'||row.playbackVoice==='live'||row.playbackVoice==='saudi')
      .filter(key=>key!=='speechFailure'||row.targetLanguage==='ar'&&isSpeechFailureReason(row.speechFailure))
      .map(key => [key, row[key]])) as UtteranceMetric);
  } catch { return []; }
}
