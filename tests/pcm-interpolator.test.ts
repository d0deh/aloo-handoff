import { expect, it } from 'vitest';
import { PcmInterpolator } from '../src/providers/pcm';

// A 440 Hz tone at half amplitude never moves more than this between output samples.
const tone = (from: number, count: number) => Float32Array.from({length: count}, (_, i) => .5 * Math.sin(2 * Math.PI * 440 * (from + i) / 24000));

it.each([44100, 48000, 16000])('joins 24 kHz packets at %i Hz without a discontinuity or drift', rate => {
  const interpolator = new PcmInterpolator(rate), limit = .5 * 2 * Math.PI * 440 / rate * 1.05;
  let previous: number | undefined, total = 0, worst = 0, from = 0;
  for (const size of [480, 961, 1, 2400, 333, 960, 7]) {
    for (const sample of interpolator.process({samples: tone(from, size), sampleRate: 24000})) {
      if (previous !== undefined) worst = Math.max(worst, Math.abs(sample - previous));
      previous = sample; total++;
    }
    from += size;
  }
  expect(worst).toBeLessThanOrEqual(limit);
  expect(Math.abs(total - from * rate / 24000)).toBeLessThanOrEqual(2);
});

it('passes same-rate audio through and restarts cleanly after reset', () => {
  const interpolator = new PcmInterpolator(24000), samples = tone(0, 240);
  expect(interpolator.process({samples, sampleRate: 24000})).toBe(samples);
  const up = new PcmInterpolator(48000);
  up.process({samples: tone(0, 100), sampleRate: 24000}); up.reset();
  expect(up.process({samples: new Float32Array([.25, .25]), sampleRate: 24000})[0]).toBe(.25);
});
