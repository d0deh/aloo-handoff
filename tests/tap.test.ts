import { describe, expect, it } from 'vitest';
import { TapSpeech, tapTiming } from '../src/core/tap';

describe('tap turn evidence', () => {
  it.each([800, 1200, 1400])('preserves a %i ms thinking pause', pause => {
    const tap = new TapSpeech(0);
    tap.energy(.1, 500);
    tap.words(600);
    expect(tap.releaseAt(600 + pause)).toBeNull();
    tap.words(700 + pause);
    expect(tap.releaseAt(699 + tapTiming.quietMs + pause)).toBeNull();
    expect(tap.releaseAt(700 + tapTiming.quietMs + pause)).toBe('speech');
  });

  it('learns steady loud noise as the floor and ends after the last short sentence', () => {
    const tap = new TapSpeech(0);
    for (let time=0; time<=1600; time+=100) tap.energy(.19,time);
    expect(tap.energy(.19,1700)).toBe(false);
    tap.words(1800);
    for (let time=1900; time<=4200; time+=100) tap.energy(.19,time);
    expect(tap.releaseAt(1799 + tapTiming.quietMs)).toBeNull();
    expect(tap.releaseAt(1800 + tapTiming.quietMs)).toBe('speech');
  });

  it('caps noisy bursts with no new words, even if above-floor energy continues', () => {
    const tap = new TapSpeech(0);
    tap.words(500);
    for (let time=500; time<=4400; time+=100) tap.energy(time%300===200?.2:.02,time);
    expect(tap.releaseAt(4499)).toBeNull();
    expect(tap.releaseAt(4500)).toBe('speech');
  });

  it('waits for a voice at five seconds and a cough alone cannot hold the mic for 30 seconds', () => {
    const late = new TapSpeech(0);
    expect(late.releaseAt(4999)).toBeNull();
    late.energy(.004,5000);
    late.words(5100);
    expect(late.releaseAt(5099 + tapTiming.quietMs)).toBeNull();
    expect(late.releaseAt(5100 + tapTiming.quietMs)).toBe('speech');
    const cough = new TapSpeech(0);
    cough.energy(.36,150);
    cough.energy(.36,250);
    cough.energy(0,350);
    expect(cough.releaseAt(2750)).toBe('speech');
  });

  it('reports nothing heard at seven seconds and caps even growing transcripts at thirty', () => {
    const silent = new TapSpeech(0);
    expect(silent.releaseAt(tapTiming.noSpeechMs-1)).toBeNull();
    expect(silent.releaseAt(tapTiming.noSpeechMs)).toBe('silent');
    const speech = new TapSpeech(0);
    for(let time=0;time<30000;time+=1000) speech.words(time);
    expect(speech.releaseAt(29999)).toBeNull();
    expect(speech.releaseAt(30000)).toBe('speech');
  });
});
