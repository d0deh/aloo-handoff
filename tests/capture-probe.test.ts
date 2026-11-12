import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { captureCoverage, instrumentCaptureWorklet, type CaptureBoundary } from './capture-probe';

it('measures returned capture at flush, excluding delayed acknowledgement time while still detecting a lost packet', () => {
  type Message = { samples?: Float32Array; captureProbe?: CaptureBoundary };
  type Processor = { port: { onmessage(event: {data: object}): void }; process(inputs: Float32Array[][], outputs: Float32Array[][]): void };
  let Processor!: new () => Processor;
  const messages: Message[] = [];
  class Base { port = { postMessage(message: Message) { messages.push(message); } }; }
  const context = { AudioWorkletProcessor: Base, currentFrame: 0, sampleRate: 48000, Float32Array, registerProcessor: (_name: string, implementation: typeof Processor) => { Processor = implementation; } };
  runInNewContext(instrumentCaptureWorklet(readFileSync('public/capture-worklet.js', 'utf8')), context);
  const processor = new Processor();
  processor.port.onmessage({ data: { enabled: true, generation: 1 } });
  const quantum = () => { processor.process([[new Float32Array(128)]], [[new Float32Array(128)]]); context.currentFrame += 128; };
  for (let index = 0; index < 100; index++) quantum();
  processor.port.onmessage({ data: { flush: true, generation: 1 } });
  const boundary = messages.at(-1)!.captureProbe!;
  const packets = messages.flatMap(message => message.samples ? [message.samples.length] : []);
  // Model 40 ms before the main thread handles this ACK and sends disable.
  for (let index = 0; index < 15; index++) quantum();
  processor.port.onmessage({ data: { enabled: false, generation: 2 } });
  const delivered = packets.reduce((sum, samples) => sum + samples, 0);
  expect((context.currentFrame - delivered) / 48000 * 1000).toBe(40);
  expect(captureCoverage(boundary, delivered)).toMatchObject({ capturedSamples: 12800, deliveredSamples: 12800, missingRenderSamples: 0, uncoveredClockMs: 0 });
  expect(captureCoverage(boundary, delivered - packets[0]).uncoveredClockMs).toBe(100);
  processor.port.onmessage({ data: { enabled: true, generation: 3 } });
  quantum();
  context.currentFrame += 128; // A genuinely skipped render quantum.
  quantum();
  processor.port.onmessage({ data: { flush: true, generation: 3 } });
  expect(captureCoverage(messages.at(-1)!.captureProbe!, 256).missingRenderSamples).toBe(128);
  processor.port.onmessage({ data: { enabled: true, generation: 4 } });
  processor.process([], [[new Float32Array(128)]]); // Enabled, but no microphone input.
  processor.port.onmessage({ data: { flush: true, generation: 4 } });
  expect(captureCoverage(messages.at(-1)!.captureProbe!, 0).missingRenderSamples).toBe(128);
});
