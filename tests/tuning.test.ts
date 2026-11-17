import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING, changeTuning, readTuning, tuningOptions, type Tuning } from '../src/core/tuning';
import { TapSpeech, tapTiming } from '../src/core/tap';

describe('tuning choices', () => {
  it('defaults to the shipped timing', () => {
    expect(readTuning(null)).toEqual(DEFAULT_TUNING);
    expect(DEFAULT_TUNING.tapQuietMs).toBe(tapTiming.quietMs);
    expect(DEFAULT_TUNING.tapUnfinishedMs).toBe(tapTiming.unfinishedQuietMs);
  });

  it('rejects each unknown value on its own and keeps the valid ones', () => {
    const saved = JSON.stringify({ tapQuietMs: 1500, tapUnfinishedMs: 9999, autoQuietMs: '800', geminiTail: 'adaptive', provider: 'openai' });
    expect(readTuning(saved)).toEqual({ ...DEFAULT_TUNING, tapQuietMs: 1500, geminiTail: 'adaptive' });
    for (const raw of ['{', '[]', '"x"', '5', 'null']) expect(readTuning(raw)).toEqual(DEFAULT_TUNING);
  });

  it('changing any one choice leaves every other choice as it was', () => {
    const keys = Object.keys(tuningOptions) as (keyof Tuning)[];
    for (const key of keys) for (const value of tuningOptions[key]) {
      const start: Tuning = { tapQuietMs: 1000, tapUnfinishedMs: 5000, autoQuietMs: 1200, geminiTail: 'adaptive', levelVolume: 'off', gptVoice: 'marin' };
      const next = changeTuning(start, key, value as never);
      for (const other of keys) if (other !== key) expect(next[other]).toBe(start[other]);
      expect(next[key]).toBe(value);
      expect(readTuning(JSON.stringify(next))).toEqual(next);
    }
    expect(changeTuning(DEFAULT_TUNING, 'tapQuietMs', 7 as never)).toBe(DEFAULT_TUNING);
  });

  it('applies a chosen tap wait, and Off removes the longer unfinished wait', () => {
    const quick = new TapSpeech(0, { quietMs: 1000, unfinishedQuietMs: 0 });
    quick.energy(.1, 500); quick.words(600, 'I need to go to the gate and');
    expect(quick.releaseAt(1599)).toBeNull();
    expect(quick.releaseAt(1600)).toBe('speech');
    const slow = new TapSpeech(0, { quietMs: 3000, unfinishedQuietMs: 5000 });
    slow.energy(.1, 500); slow.words(600, 'The price is');
    expect(slow.releaseAt(5599)).toBeNull();
    expect(slow.releaseAt(5600)).toBe('speech');
    // A shorter unfinished wait than the plain wait never ends a turn sooner.
    const mixed = new TapSpeech(0, { quietMs: 4000, unfinishedQuietMs: 3000 });
    mixed.energy(.1, 500); mixed.words(600, 'and');
    expect(mixed.releaseAt(4599)).toBeNull();
  });
});
