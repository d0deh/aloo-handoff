/** Test-only render-thread accounting. No PCM or transcript is retained. */
export type CaptureBoundary = { firstFrame: number | null; endFrame: number | null; samples: number; sampleRate: number; firstInputFrame?:number|null; lastInputEnd?:number|null; leadingEmptySamples?:number; pendingEmptySamples?:number; interiorEmptySamples?:number; skippedRenderSamples?:number };

export function captureCoverage(boundary: CaptureBoundary, deliveredSamples: number) {
  const clockSamples = (boundary.endFrame ?? 0) - (boundary.firstFrame ?? 0);
  const inputClockSamples=boundary.firstInputFrame===null?0:(boundary.lastInputEnd??boundary.endFrame??0)-(boundary.firstInputFrame??boundary.firstFrame??0);
  return {
    clockSeconds: clockSamples / boundary.sampleRate,
    samplesSeconds: deliveredSamples / boundary.sampleRate,
    capturedSamples: boundary.samples,
    deliveredSamples,
    missingRenderSamples: clockSamples - boundary.samples,
    missingInputSamples:inputClockSamples-boundary.samples,
    uncoveredClockMs: Math.max(0, clockSamples - deliveredSamples) / boundary.sampleRate * 1000,
    leadingEmptySamples:boundary.leadingEmptySamples??0,
    trailingEmptySamples:boundary.pendingEmptySamples??0,
    interiorEmptySamples:boundary.interiorEmptySamples??0,
    skippedRenderSamples:boundary.skippedRenderSamples??0,
  };
}

export function instrumentCaptureWorklet(source: string) {
  const registration = "registerProcessor('alo-capture', AloCapture);";
  if (!source.includes(registration)) throw new Error('Capture fixture registration changed');
  return source.replace(registration, `
class MeasuredAloCapture extends AloCapture {
  constructor() {
    super();
    const empty = () => ({ firstFrame:null, endFrame:null, samples:0, sampleRate, firstInputFrame:null, lastInputEnd:null, leadingEmptySamples:0, pendingEmptySamples:0, interiorEmptySamples:0, skippedRenderSamples:0 });
    this.measurement = empty();
    const receive = this.port.onmessage;
    this.port.onmessage = event => {
      if (event.data.enabled === true) this.measurement = empty();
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
      const renderSamples = outputs[0]?.[0]?.length ?? samples;
      if(this.measurement.endFrame!==null)this.measurement.skippedRenderSamples+=Math.max(0,currentFrame-this.measurement.endFrame);
      this.measurement.firstFrame ??= currentFrame;
      this.measurement.endFrame = currentFrame + renderSamples;
      if(samples){
        this.measurement.firstInputFrame ??= currentFrame;
        this.measurement.lastInputEnd = currentFrame + samples;
        this.measurement.interiorEmptySamples += this.measurement.pendingEmptySamples;
        this.measurement.pendingEmptySamples = 0;
      }else if(this.measurement.firstInputFrame===null)this.measurement.leadingEmptySamples+=renderSamples;
      else this.measurement.pendingEmptySamples+=renderSamples;
      this.measurement.samples += samples;
    }
    return super.process(inputs, outputs);
  }
}
registerProcessor('alo-capture', MeasuredAloCapture);`);
}
