import { describe, expect, it } from 'vitest';
import replay from './fixtures/turn-replay/scenarios.json';
import { TapSpeech } from '../src/core/tap';

type Scenario = (typeof replay.scenarios)[number];
const PRESS = 300; // The tap lands 300 ms before speech starts.

/** Runs one recorded turn through the Tap policy. Provider words arrive `lag` ms after they are spoken. */
function releaseTime(scenario: Scenario, lag: number) {
  const tap = new TapSpeech(PRESS);
  let text = '', next = 0;
  for (let index = 0; index < scenario.rms.length; index++) {
    const now = (index + 1) * replay.frameMs;
    if (now < PRESS) continue;
    while (next < scenario.words.length && scenario.words[next].ms + lag <= now) {
      text = text ? `${text} ${scenario.words[next].text}` : scenario.words[next].text;
      tap.words(scenario.words[next].ms + lag, text);
      next++;
    }
    tap.energy(scenario.rms[index], now);
    if (tap.releaseAt(now)) return now;
  }
  return null;
}

function measure(lag: number) {
  const pauses: {name: string; cut: boolean}[] = [], waits: number[] = [];
  for (const scenario of replay.scenarios) {
    const at = releaseTime(scenario, lag);
    expect(at, scenario.name).not.toBeNull();
    const pause = scenario.labels.find(label => label.kind === 'incomplete');
    const gap = scenario.labels.find(label => label.kind === 'sentence-gap');
    const cut = !!pause && at! >= pause.start && at! < pause.end + 100;
    if (pause) pauses.push({name: `${scenario.name}/${scenario.condition}`, cut});
    // A split at a finished sentence is a turn boundary, not a lost word.
    if (!cut && !(gap && at! < gap.end + 100)) {
      expect(at!, scenario.name).toBeGreaterThanOrEqual(scenario.speechEnd);
      waits.push(at! - scenario.speechEnd);
    }
  }
  waits.sort((a, b) => a - b);
  return {cuts: pauses.filter(pause => pause.cut).map(pause => pause.name), cutRate: pauses.filter(pause => pause.cut).length / pauses.length,
    p50: waits[Math.floor(waits.length / 2)], p95: waits[Math.min(waits.length - 1, Math.floor(waits.length * .95))]};
}

describe('tapped turn replay (66 turns × clean, 20 dB and 10 dB babble)', () => {
  it('keeps every mid-sentence pause up to 3.5 s with typical transcript lag', () => {
    const result = measure(600);
    expect(result.cuts).toEqual([]);
    expect(result.p50).toBeLessThanOrEqual(2900);
    expect(result.p95).toBeLessThanOrEqual(5500);
  });

  it.each([300, 1200])('stays within bounds when provider words lag %i ms', lag => {
    const result = measure(lag);
    expect(result.cutRate).toBeLessThanOrEqual(.1);
    expect(result.p50).toBeLessThanOrEqual(3500);
  });
});
