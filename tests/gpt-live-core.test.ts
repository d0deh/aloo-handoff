import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveFragments, LiveGate } from '../src/core/gpt-live';

afterEach(() => vi.useRealTimers());
describe('GPT-Live fragments', () => {
  it('keeps an explicit language for later fragments until a new turn starts', () => {
    const turns = new LiveFragments('en', 'ar', vi.fn());
    const output = {type:'session.output_transcript.delta', start_ms:1, end_ms:20};
    turns.append({...output, delta:'في ', language:'ar-SA'});
    turns.append({...output, start_ms:20, end_ms:100, delta:'Heathrow Terminal Five'});
    expect(turns.current().side).toBe('a');
    turns.finish();
    turns.append({...output, start_ms:110, end_ms:140, delta:'Yes'});
    expect(turns.current().side).toBe('b');
  });
  it('groups fragments, attributes by language code or script, and rejects late fragments', () => {
    const complete = vi.fn(); const turns = new LiveFragments('en', 'ar', complete);
    turns.append({ type: 'session.input_transcript.delta', delta: 'Hello', start_ms: 10, end_ms: 100 });
    turns.append({ type: 'session.output_transcript.delta', delta: 'مرح', start_ms: 120, end_ms: 150, language: 'ar' });
    turns.append({ type: 'session.output_transcript.delta', delta: 'با', start_ms: 150, end_ms: 200 });
    turns.append({ type: 'session.input_transcript.delta', delta: 'Next', start_ms: 250, end_ms: 300 });
    expect(complete).toHaveBeenCalledWith({ source: 'Hello', translation: 'مرحبا', side: 'a', outputLanguage: 'ar' });
    turns.append({ type: 'session.output_transcript.delta', delta: 'late', start_ms: 120, end_ms: 180 });
    turns.append({ type: 'session.output_transcript.delta', delta: 'unknown', start_ms: 310, end_ms: 350 });
    turns.finish();
    expect(complete).toHaveBeenLastCalledWith({ source: 'Next', translation: 'unknown', side: 'b', outputLanguage: 'en' });
    turns.close(); turns.append({ type: 'session.input_transcript.delta', delta: 'ignored', start_ms: 400, end_ms: 500 }); turns.finish();
    expect(complete).toHaveBeenCalledTimes(2);
  });
});
describe('GPT-Live capture guard', () => {
  it('gates input until playback drains and the echo tail ends', () => {
    vi.useFakeTimers(); const capture = vi.fn(); const pause = vi.fn(); const gate = new LiveGate(capture, pause);
    gate.start(); gate.output(); expect(capture).toHaveBeenLastCalledWith(false);
    gate.drained(); vi.advanceTimersByTime(249); expect(capture).toHaveBeenLastCalledWith(false);
    gate.output(); vi.advanceTimersByTime(250); expect(capture).toHaveBeenLastCalledWith(false);
    gate.drained(); vi.advanceTimersByTime(250); expect(capture).toHaveBeenLastCalledWith(true);
    gate.close(); vi.advanceTimersByTime(600000); expect(pause).not.toHaveBeenCalled();
  });
  it('pauses after silence and at the session limit even when speech continues', () => {
    vi.useFakeTimers(); const pause = vi.fn(); let gate = new LiveGate(vi.fn(), pause);
    gate.start(); vi.advanceTimersByTime(60000); expect(pause).toHaveBeenCalledWith('idle');
    pause.mockClear(); gate = new LiveGate(vi.fn(), pause); gate.start();
    for (let i = 0; i < 9; i++) { vi.advanceTimersByTime(30000); gate.speech(); }
    vi.advanceTimersByTime(30000); expect(pause).toHaveBeenCalledWith('session_limit');
  });
});

import { LiveFragments as Fragments, languageByScript } from '../src/core/gpt-live';
describe('GPT-Live side attribution without provider language codes', () => {
  it('uses the translation script when the two languages differ in script', () => {
    expect(languageByScript('وين المدخل؟', 'en', 'ar')).toBe('ar');
    expect(languageByScript('Where is the entrance? 12', 'en', 'ar')).toBe('en');
    expect(languageByScript('入口在哪里', 'zh', 'en')).toBe('zh');
    expect(languageByScript('Où est l’entrée ?', 'en', 'fr')).toBeUndefined();
    expect(languageByScript('کہاں ہے', 'ar', 'ur')).toBeUndefined();
    expect(languageByScript('123 ?', 'en', 'ar')).toBeUndefined();
  });
  it('puts an English-to-Arabic turn on the English speaker side and the reverse on the Arabic side', () => {
    const done: {side: string | null}[] = [];
    const turns = new Fragments('en', 'ar', turn => done.push(turn));
    turns.append({type:'session.input_transcript.delta',delta:'Where is the entrance',start_ms:0,end_ms:900});
    turns.append({type:'session.output_transcript.delta',delta:'وين المدخل؟',start_ms:1000,end_ms:1800});
    expect(turns.current().side).toBe('a');
    turns.append({type:'session.input_transcript.delta',delta:'المدخل هناك',start_ms:3000,end_ms:3800});
    turns.append({type:'session.output_transcript.delta',delta:'The entrance is over there',start_ms:3900,end_ms:4600});
    expect(done[0].side).toBe('a'); expect(turns.current().side).toBe('b');
  });
});
