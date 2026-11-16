import type { AudioFrame } from './types';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Standard base64 using only JavaScript types; reusable in React Native. */
export function encodeBase64(bytes: Uint8Array): string {
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    result += alphabet[a >>> 2] + alphabet[((a & 3) << 4) | (b >>> 4)];
    result += i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >>> 6)] : '=';
    result += i + 2 < bytes.length ? alphabet[c & 63] : '=';
  }
  return result;
}

export function decodeBase64(value: string): Uint8Array {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 === 1) {
    throw new Error('invalid_audio');
  }
  const unpadded = value.replace(/=+$/, '');
  const result = new Uint8Array(Math.floor(unpadded.length * 6 / 8));
  let accumulator = 0;
  let bits = 0;
  let offset = 0;
  for (const char of unpadded) {
    accumulator = (accumulator << 6) | alphabet.indexOf(char);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      result[offset++] = (accumulator >>> bits) & 255;
    }
  }
  return result;
}

export function encodePcm16(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const sample = Number.isFinite(samples[i]) ? Math.max(-1, Math.min(1, samples[i])) : 0;
    view.setInt16(i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
  }
  return encodeBase64(bytes);
}

export function decodePcm16(base64: string, sampleRate = 24000): AudioFrame {
  return decodePcm16Bytes(decodeBase64(base64), sampleRate);
}

export function decodePcm16Bytes(bytes: Uint8Array, sampleRate = 24000): AudioFrame {
  if (bytes.byteLength % 2 !== 0) throw new Error('invalid_audio');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const samples = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 32768;
  return { samples, sampleRate };
}

/** Weighted averaging preserves fractional sample boundaries between audio frames. */
export class PcmResampler {
  private inputRate = 0;
  private weight = 0;
  private sum = 0;

  constructor(private readonly outputRate: number) {
    if (!Number.isFinite(outputRate) || outputRate <= 0) throw new Error('invalid_audio');
  }

  reset(): void {
    this.inputRate = 0;
    this.weight = 0;
    this.sum = 0;
  }

  process(frame: AudioFrame): Float32Array {
    if (!Number.isFinite(frame.sampleRate) || frame.sampleRate <= 0) throw new Error('invalid_audio');
    if (this.inputRate !== frame.sampleRate) {
      this.reset();
      this.inputRate = frame.sampleRate;
    }
    const ratio = frame.sampleRate / this.outputRate;
    const result: number[] = [];
    for (const rawSample of frame.samples) {
      const sample = Number.isFinite(rawSample) ? rawSample : 0;
      let remaining = 1;
      while (remaining > 1e-9) {
        const portion = Math.min(remaining, ratio - this.weight);
        this.sum += sample * portion;
        this.weight += portion;
        remaining -= portion;
        if (this.weight >= ratio - 1e-9) {
          result.push(this.sum / ratio);
          this.weight = 0;
          this.sum = 0;
        }
      }
    }
    return Float32Array.from(result);
  }
}

/**
 * Causal Blackman-windowed sinc playback conversion. Integer phase tracks
 * the output sample clock across packets. The filter delays audio by 64 input
 * samples and emits its remaining response through finish().
 */
const playbackRadius = 64;
const playbackTaps = playbackRadius * 2 + 1;
export class PcmPlaybackResampler {
  private inputRate = 0;
  private phase = 0;
  private readonly history = new Float32Array(playbackTaps - 1);
  private readonly kernels = new Map<number,Float64Array>();
  private active = false;

  constructor(private readonly outputRate: number) {
    if (!Number.isSafeInteger(outputRate) || outputRate <= 0) throw new Error('invalid_audio');
  }

  reset(): void {
    this.phase = 0;
    this.history.fill(0);
    this.active = false;
  }

  private kernel(phase:number) {
    let weights = this.kernels.get(phase);
    if (weights) return weights;
    // Leave a transition band below the smaller Nyquist frequency.
    const cutoff = .45 * Math.min(1, this.outputRate / this.inputRate);
    weights = Float64Array.from({length:playbackTaps}, (_,lag) => {
      const x = lag - playbackRadius + phase / this.outputRate;
      const window = .42 - .5 * Math.cos(Math.PI * lag / playbackRadius) + .08 * Math.cos(2 * Math.PI * lag / playbackRadius);
      return window * (x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x));
    });
    const total=weights.reduce((sum,value)=>sum+value,0);
    for(let i=0;i<weights.length;i++)weights[i]/=total;
    // Typical device rates use at most 147 phases. Bound arbitrary inputs.
    if(this.kernels.size<512)this.kernels.set(phase,weights);
    return weights;
  }

  process(frame: AudioFrame): Float32Array {
    if (!Number.isSafeInteger(frame.sampleRate) || frame.sampleRate <= 0) throw new Error('invalid_audio');
    if (this.inputRate !== frame.sampleRate) {
      this.reset();
      this.inputRate = frame.sampleRate;
      this.kernels.clear();
    }
    if (!frame.samples.length || frame.sampleRate === this.outputRate) return frame.samples;
    const input = new Float32Array(this.history.length + frame.samples.length);
    input.set(this.history);
    input.set(frame.samples,this.history.length);
    const end = frame.samples.length * this.outputRate;
    const result = new Float32Array(Math.max(0,Math.ceil((end-this.phase)/this.inputRate)));
    let phase = this.phase;
    for(let i=0;i<result.length;i++,phase+=this.inputRate){
      const at=this.history.length+Math.floor(phase/this.outputRate);
      const weights=this.kernel(phase%this.outputRate);
      let sample=0;
      for(let lag=0;lag<weights.length;lag++)sample+=input[at-lag]*weights[lag];
      result[i]=sample;
    }
    this.phase=phase-end;
    this.history.set(input.subarray(frame.samples.length));
    this.active=true;
    return result;
  }

  finish(): Float32Array|undefined {
    if(!this.active)return;
    const tail=this.process({samples:new Float32Array(this.history.length),sampleRate:this.inputRate});
    this.reset();
    return tail;
  }
}
