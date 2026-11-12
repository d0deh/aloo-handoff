class TarjimakCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.enabled = false;
    this.buffer = new Float32Array(Math.round(sampleRate / 10));
    this.offset = 0;
    this.generation = 0;
    this.port.onmessage = event => {
      if (event.data.flush && event.data.generation === this.generation) {
        if (this.offset) {
          const packet = this.buffer.slice(0, this.offset);
          this.port.postMessage({ samples: packet, sampleRate, generation: this.generation }, [packet.buffer]);
          this.offset = 0;
        }
        this.port.postMessage({ flushed: true, generation: this.generation });
        return;
      }
      this.enabled = event.data.enabled === true;
      this.generation = event.data.generation;
      this.offset = 0;
    };
  }
  process(inputs, outputs) {
    // Output is always silent. The graph runs without monitoring the microphone.
    for (const output of outputs) for (const channel of output) channel.fill(0);
    const source = inputs[0]?.[0];
    if (!this.enabled || !source) return true;
    for (let i = 0; i < source.length; i++) {
      this.buffer[this.offset++] = source[i];
      if (this.offset === this.buffer.length) {
        const packet = this.buffer;
        this.port.postMessage({ samples: packet, sampleRate, generation: this.generation }, [packet.buffer]);
        this.buffer = new Float32Array(Math.round(sampleRate / 10));
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('tarjimak-capture', TarjimakCapture);
