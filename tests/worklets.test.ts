import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

type Processor = { port: { onmessage: (event: { data: Record<string, unknown> }) => void; messages: Record<string, unknown>[] }; process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean };
function worklet(file: string, name: string) {
  const processors: Record<string, new () => Processor> = {};
  class Base { port = { messages: [] as unknown[], postMessage(value: unknown) { this.messages.push(value); } }; }
  runInNewContext(readFileSync(file, 'utf8'), { AudioWorkletProcessor: Base, sampleRate: 16000, Float32Array, registerProcessor: (name: string, implementation: new () => Processor) => { processors[name] = implementation; } });
  return new processors[name]();
}
it('flushes partial microphone samples before acknowledging the release tail', () => {
  const capture = worklet('public/capture-worklet.js', 'tarjimak-capture');
  capture.port.onmessage({ data: { enabled: true, generation: 1 } });
  const output = new Float32Array(1280);
  capture.process([[new Float32Array(1280).fill(0.25)]], [[output]]);
  expect(capture.port.messages).toHaveLength(0);
  capture.port.onmessage({ data: { flush: true, generation: 1 } });
  expect(capture.port.messages[0]).toMatchObject({ sampleRate: 16000, generation: 1 });
  expect((capture.port.messages[0].samples as Float32Array).length).toBe(1280);
  expect(capture.port.messages[1]).toEqual({ flushed: true, generation: 1 });
  expect(output.every(value => value === 0)).toBe(true);
});
it('primes outgoing WebRTC audio for sixty milliseconds and preserves every queued sample', () => {
  const source = worklet('public/openai-audio-worklet.js', 'tarjimak-openai-source');
  source.port.onmessage({ data: { samples: new Float32Array(1600).fill(0.5), sampleRate: 16000 } });
  const prefix = new Float32Array(960); source.process([], [[prefix]]);
  expect(prefix.every(value => value === 0)).toBe(true);
  const audio = new Float32Array(1600); source.process([], [[audio]]);
  expect(audio.every(value => value === 0.5)).toBe(true);
  const silence = new Float32Array(128); source.process([], [[silence]]);
  expect(silence.every(value => value === 0)).toBe(true);
});
