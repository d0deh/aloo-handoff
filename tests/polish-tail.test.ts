import { describe, expect, it, vi } from 'vitest';
import { applyPolishTailSetup, beginPolishTailInput, endPolishTailInput, parsePolishSample, parsePolishTail, polishSpeechFacts, polishTailValues, readPolishTailSpeech } from '../scripts/polish-tail';
import { decodePcm16 } from '../src/providers/pcm';

describe('isolated Gemini tail experiments', () => {
  it('accepts only exact requested modes and sample identities', () => {
    for (const mode of polishTailValues) expect(parsePolishTail(mode)).toBe(mode);
    for (const value of [2000, '200', '20e2', '-1', 'Infinity', {}, null, undefined]) expect(() => parsePolishTail(value)).toThrow('invalid_polish_tail');
    expect(parsePolishSample('short')).toBe('short'); expect(parsePolishSample('five')).toBe('five');
    for (const value of ['../.env.local', 'en', '', {}, null]) expect(() => parsePolishSample(value)).toThrow('invalid_polish_sample');
  });

  it('patches manual VAD without modifying the caller or unrelated locked settings', () => {
    const setup = { model: 'models/gemini-3.5-live-translate-preview', generationConfig: { responseModalities: ['AUDIO'] }, realtimeInputConfig: { activityHandling: 'NO_INTERRUPTION', automaticActivityDetection: { disabled: false, prefixPaddingMs: 200 } } };
    const patched = applyPolishTailSetup(setup, 'manual');
    expect(patched).toEqual({ ...setup, realtimeInputConfig: { activityHandling: 'NO_INTERRUPTION', automaticActivityDetection: { disabled: true, prefixPaddingMs: 200 } } });
    expect(setup.realtimeInputConfig.automaticActivityDetection.disabled).toBe(false);
    expect(applyPolishTailSetup(setup, '400')).toBe(setup);
    // Same input transformation is used by ephemeral constraints and client setup.
    expect(applyPolishTailSetup(structuredClone(setup), 'manual')).toEqual(patched);
  });

  it.each(['2000', '1600', '1500', '1000', '700', '400'] as const)('paces every %s ms candidate in 100 ms frames with exactly one final audioStreamEnd', async mode => {
    const events: unknown[] = [];
    const elapsed: number[] = [];
    let clock = 0;
    const send = (event: unknown) => { events.push(event); elapsed.push(clock); };
    beginPolishTailInput(mode, send);
    const result = await endPolishTailInput(mode, { send, wait: async ms => { clock += ms; }, isCancelled: () => false });
    expect(result).toEqual({ mode, syntheticAudioMs: Number(mode), endSignal: 'audioStreamEnd', ended: true });
    expect(events).toHaveLength(Number(mode) / 100 + 1);
    expect(elapsed[0]).toBe(100); expect(elapsed.at(-1)).toBe(Number(mode));
    expect(events.at(-1)).toEqual({ realtimeInput: { audioStreamEnd: true } });
    for (const event of events.slice(0, -1)) {
      const audio = (event as { realtimeInput: { audio: { data: string; mimeType: string } } }).realtimeInput.audio;
      expect(audio.mimeType).toBe('audio/pcm;rate=16000');
      const decoded = decodePcm16(audio.data, 16000);
      expect(decoded.samples).toHaveLength(1600); expect(decoded.samples.every(value => value === 0)).toBe(true);
    }
  });

  it('tests audioStreamEnd alone without introducing either padding or a hidden wait', async () => {
    const send = vi.fn(), wait = vi.fn(async () => {});
    beginPolishTailInput('0', send);
    const result = await endPolishTailInput('0', { send, wait, isCancelled: () => false });
    expect(send).toHaveBeenCalledExactlyOnceWith({ realtimeInput: { audioStreamEnd: true } });
    expect(wait).not.toHaveBeenCalled(); expect(result.syntheticAudioMs).toBe(0);
  });

  it('uses only activity signals for disabled VAD and sends start before source input', async () => {
    const events: unknown[] = [], send = (event: unknown) => { events.push(event); };
    const wait = vi.fn(async () => {});
    beginPolishTailInput('manual', send);
    send({ realtimeInput: { audio: { data: 'fixture-source' } } });
    const result = await endPolishTailInput('manual', { send, wait, isCancelled: () => false });
    expect(events).toEqual([{ realtimeInput: { activityStart: {} } }, { realtimeInput: { audio: { data: 'fixture-source' } } }, { realtimeInput: { activityEnd: {} } }]);
    expect(wait).not.toHaveBeenCalled(); expect(result).toMatchObject({ syntheticAudioMs: 0, endSignal: 'activityEnd', ended: true });
  });

  it('cancels during a wait without sending queued silence or an end event', async () => {
    const send = vi.fn(); let cancelled = false;
    const result = await endPolishTailInput('700', { send, wait: async () => { cancelled = true; }, isCancelled: () => cancelled });
    expect(send).not.toHaveBeenCalled(); expect(result).toMatchObject({ syntheticAudioMs: 0, ended: false });
  });

  it('counts only sent padding when synchronous receive/error cancels during a send', async () => {
    let calls = 0, cancelled = false;
    const result = await endPolishTailInput('1500', { send: () => { calls++; if (calls === 3) cancelled = true; }, wait: async () => {}, isCancelled: () => cancelled });
    expect(calls).toBe(3); expect(result).toMatchObject({ syntheticAudioMs: 300, ended: false });
  });

  it('propagates a transport error once without retries or finalization', async () => {
    const send = vi.fn(() => { throw new Error('connection_lost'); });
    await expect(endPolishTailInput('400', { send, wait: async () => {}, isCancelled: () => false })).rejects.toThrow('connection_lost');
    expect(send).toHaveBeenCalledOnce();
  });

  it('reads only the fixed harness fixture path, without touching keys or manifests', () => {
    const bytes = new Uint8Array(46), view = new DataView(bytes.buffer);
    const label = (offset: number, text: string) => { for (let i = 0; i < text.length; i++) bytes[offset + i] = text.charCodeAt(i); };
    label(0, 'RIFF'); view.setUint32(4, 38, true); label(8, 'WAVE'); label(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true); label(36, 'data'); view.setUint32(40, 2, true); view.setInt16(44, 1000, true);
    const reader = vi.fn((path: URL) => { void path; return bytes; });
    const sample = readPolishTailSpeech('short', reader);
    expect(reader).toHaveBeenCalledOnce(); expect(reader.mock.calls[0]).toHaveLength(1);
    expect(String(reader.mock.calls[0][0])).toMatch(/\/test-results\/polish-input\/short\.wav$/);
    expect(sample.sample).toEqual({ requestedLanguage: 'en', spokenLanguage: 'en', fallback: false, file: 'test-results/polish-input/short.wav' });
    expect(sample.frame.sampleRate).toBe(16000);
  });

  it('reports reproducible numeric speech boundaries and hashes without saving content', () => {
    const samples = new Float32Array(1600); samples.fill(.1, 320, 1120);
    const facts = polishSpeechFacts({ samples, sampleRate: 16000 });
    expect(facts).toMatchObject({ durationMs: 100, firstSpeechOffsetMs: 20, lastSpeechOffsetMs: 70, boundaryMethod: '10ms-rms-above-0.001' });
    expect(facts.pcmSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(polishSpeechFacts({ samples: samples.slice(), sampleRate: 16000 })).toEqual(facts);
    expect(polishSpeechFacts({ samples: new Float32Array(160), sampleRate: 16000 })).toMatchObject({ firstSpeechOffsetMs: null, lastSpeechOffsetMs: null });
  });
});
