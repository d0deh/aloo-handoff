/** Testing choices for when a turn ends. Each is saved and validated on its
 * own, so changing one never changes another. Defaults are the shipped values. */
export const TUNING_STORAGE_KEY = 'alo.tuning.v1';

export const tuningOptions = {
  tapQuietMs: [1000, 1500, 2000, 2500, 3000, 4000],
  tapUnfinishedMs: [0, 3000, 4000, 5000], // 0: no longer wait after "and…", "عشان…"
  autoQuietMs: [400, 600, 800, 1200],
  geminiTail: ['fixed', 'adaptive'],
  levelVolume: ['on', 'off'], // Off plays Gemini and Saudi replies without the leveller and soft clipper.
  gptVoice: ['gleam', 'marin'], // Marin also asks GPT Voice for warm, unhurried delivery.
} as const;
export const TIMING_KEYS = ['tapQuietMs', 'tapUnfinishedMs', 'autoQuietMs', 'geminiTail'] as const;
export const SOUND_KEYS = ['levelVolume', 'gptVoice'] as const;

export type Tuning = { [K in keyof typeof tuningOptions]: (typeof tuningOptions)[K][number] };
export const DEFAULT_TUNING: Tuning = { tapQuietMs: 2500, tapUnfinishedMs: 4000, autoQuietMs: 600, geminiTail: 'fixed', levelVolume: 'on', gptVoice: 'gleam' };

export function readTuning(raw: string | null): Tuning {
  let saved: Record<string, unknown> = {};
  try { const value: unknown = JSON.parse(raw ?? 'null'); if (value && typeof value === 'object' && !Array.isArray(value)) saved = value as Record<string, unknown>; }
  catch { /* Unreadable storage falls back to defaults. */ }
  const tuning = { ...DEFAULT_TUNING } as Record<keyof Tuning, unknown>;
  for (const key of Object.keys(tuningOptions) as (keyof Tuning)[])
    if ((tuningOptions[key] as readonly unknown[]).includes(saved[key])) tuning[key] = saved[key];
  return tuning as Tuning;
}

/** Changes exactly one choice; an unknown value leaves the tuning as it was. */
export function changeTuning<K extends keyof Tuning>(tuning: Tuning, key: K, value: Tuning[K]): Tuning {
  return (tuningOptions[key] as readonly unknown[]).includes(value) ? { ...tuning, [key]: value } : tuning;
}
