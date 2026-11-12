/** Test-only render-thread accounting. No PCM or transcript is retained. */
export type CaptureBoundary = { firstFrame: number | null; endFrame: number | null; samples: number; sampleRate: number };

export function captureCoverage(boundary: CaptureBoundary, deliveredSamples: number) {
  const clockSamples = (boundary.endFrame ?? 0) - (boundary.firstFrame ?? 0);
  return {
    clockSeconds: clockSamples / boundary.sampleRate,
    samplesSeconds: deliveredSamples / boundary.sampleRate,
    capturedSamples: boundary.samples,
    deliveredSamples,
    missingRenderSamples: clockSamples - boundary.samples,
    uncoveredClockMs: Math.max(0, clockSamples - deliveredSamples) / boundary.sampleRate * 1000,
  };
}

export function instrumentCaptureWorklet(source: string) {
  const registration = "registerProcessor('alo-capture', AloCapture);";
  if (!source.includes(registration)) throw new Error('Capture fixture registration changed');
  return source.replace(registration, `
class MeasuredAloCapture extends AloCapture {
  constructor() {
    super();
    this.measurement = { firstFrame: null, endFrame: null, samples: 0, sampleRate };
    const receive = this.port.onmessage;
    this.port.onmessage = event => {
      if (event.data.enabled === true) this.measurement = { firstFrame: null, endFrame: null, samples: 0, sampleRate };
      receive(event);
    };
    const send = this.port.postMessage.bind(this.port);
    this.port.postMessage = (message, transfer) => {
      // The existing flush ACK is the boundary of the returned partial buffer.
      // Copy here: later rendering while its ACK is queued must not move it.
      if (message.flushed) message = { ...message, captureProbe: { ...this.measurement } };
      send(message, transfer);
    };
  }
  process(inputs, outputs) {
    if (this.enabled) {
      const samples = inputs[0]?.[0]?.length ?? 0;
      this.measurement.firstFrame ??= currentFrame;
      this.measurement.endFrame = currentFrame + (outputs[0]?.[0]?.length ?? samples);
      this.measurement.samples += samples;
    }
    return super.process(inputs, outputs);
  }
}
registerProcessor('alo-capture', MeasuredAloCapture);`);
}
