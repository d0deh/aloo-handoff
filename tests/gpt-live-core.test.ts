import { afterEach, describe, expect, it, vi } from 'vitest';
import { LiveFragments, LiveGate } from '../src/core/gpt-live';

afterEach(() => vi.useRealTimers());
describe('GPT-Live fragments', () => {
  it('groups fragments, attributes only explicit output languages, and rejects late fragments', () => {
    const complete = vi.fn(); const turns = new LiveFragments('en', 'ar', complete);
    turns.append({ type: 'session.input_transcript.delta', delta: 'Hello', start_ms: 10, end_ms: 100 });
    turns.append({ type: 'session.output_transcript.delta', delta: 'مرح', start_ms: 120, end_ms: 150, language: 'ar' });
    turns.append({ type: 'session.output_transcript.delta', delta: 'با', start_ms: 150, end_ms: 200 });
    turns.append({ type: 'session.input_transcript.delta', delta: 'Next', start_ms: 250, end_ms: 300 });
    expect(complete).toHaveBeenCalledWith({ source: 'Hello', translation: 'مرحبا', side: 'a', outputLanguage: 'ar' });
    turns.append({ type: 'session.output_transcript.delta', delta: 'late', start_ms: 120, end_ms: 180 });
    turns.append({ type: 'session.output_transcript.delta', delta: 'unknown', start_ms: 310, end_ms: 350 });
    turns.finish();
    expect(complete).toHaveBeenLastCalledWith({ source: 'Next', translation: 'unknown', side: null });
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
