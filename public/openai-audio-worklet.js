/* global AudioWorkletProcessor, registerProcessor, sampleRate */

class TarjimakOpenAISource extends AudioWorkletProcessor {
  constructor() {
    super();
    this.queue = [];
    this.offset = 0;
    this.queuedSamples = 0;
    this.primeSamples = 0;
    this.port.onmessage = ({ data }) => {
      const input = data.samples;
      if (!(input instanceof Float32Array) || !input.length || !(data.sampleRate > 0)) return;
      const length = Math.max(1, Math.round(input.length * sampleRate / data.sampleRate));
      const output = new Float32Array(length);
      const step = data.sampleRate / sampleRate;
      for (let i = 0; i < length; i++) {
        const position = i * step;
        const left = Math.min(Math.floor(position), input.length - 1);
        const right = Math.min(left + 1, input.length - 1);
        const fraction = position - left;
        output[i] = input[left] + (input[right] - input[left]) * fraction;
      }
      if (this.queuedSamples + length > sampleRate * 2) {
        this.queue = [];
        this.offset = 0;
        this.queuedSamples = 0;
        this.port.postMessage({ error: 'audio_queue_overflow' });
        return;
      }
      if (!this.queue.length) this.primeSamples = Math.round(sampleRate * 0.06);
      this.queue.push(output);
      this.queuedSamples += length;
    };
  }

  process(_inputs, outputs) {
    const output = outputs[0][0];
    output.fill(0);
    let written = 0;
    if (this.primeSamples > 0) {
      written = Math.min(output.length, this.primeSamples);
      this.primeSamples -= written;
    }
    while (written < output.length && this.queue.length) {
      const current = this.queue[0];
      const count = Math.min(current.length - this.offset, output.length - written);
      output.set(current.subarray(this.offset, this.offset + count), written);
      written += count;
      this.offset += count;
      this.queuedSamples -= count;
      if (this.offset === current.length) {
        this.queue.shift();
        this.offset = 0;
      }
    }
    // An empty queue emits digital silence, preserving provider stream time.
    return true;
  }
}

class TarjimakOpenAICapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(Math.round(sampleRate * 0.02));
    this.offset = 0;
  }

  process(inputs, outputs) {
    // Never pass translated audio into the audible destination.
    for (const channel of outputs[0]) channel.fill(0);
    const input = inputs[0]?.[0];
    if (!input) return true;
    let read = 0;
    while (read < input.length) {
      const count = Math.min(input.length - read, this.buffer.length - this.offset);
      this.buffer.set(input.subarray(read, read + count), this.offset);
      this.offset += count;
      read += count;
      if (this.offset === this.buffer.length) {
        this.port.postMessage(this.buffer, [this.buffer.buffer]);
        this.buffer = new Float32Array(Math.round(sampleRate * 0.02));
        this.offset = 0;
      }
    }
    return true;
  }
}

registerProcessor('tarjimak-openai-source', TarjimakOpenAISource);
registerProcessor('tarjimak-openai-capture', TarjimakOpenAICapture);
