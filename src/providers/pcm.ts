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
 * Continuous linear interpolation for playback. State carries across frames so
 * that consecutive provider packets join without a discontinuity.
 */
export class PcmInterpolator {
  private inputRate = 0;
  private previous = 0;
  private position = 0;

  constructor(private readonly outputRate: number) {
    if (!Number.isFinite(outputRate) || outputRate <= 0) throw new Error('invalid_audio');
  }

  reset(): void {
    this.inputRate = 0;
    this.previous = 0;
    this.position = 0;
  }

  process(frame: AudioFrame): Float32Array {
    if (!Number.isFinite(frame.sampleRate) || frame.sampleRate <= 0) throw new Error('invalid_audio');
    if (this.inputRate !== frame.sampleRate) {
      this.reset();
      this.inputRate = frame.sampleRate;
    }
    const input = frame.samples, last = input.length - 1;
    if (last < 0) return new Float32Array(0);
    if (frame.sampleRate === this.outputRate) return input;
    const step = frame.sampleRate / this.outputRate;
    const result = new Float32Array(Math.max(0, Math.floor((last - this.position) / step + 1e-9) + 1));
    let position = this.position;
    for (let index = 0; index < result.length; index++, position += step) {
      const whole = Math.floor(position), part = position - whole;
      const before = whole < 0 ? this.previous : input[Math.min(whole, last)];
      result[index] = part ? before + (input[Math.min(whole + 1, last)] - before) * part : before;
    }
    this.position = position - input.length;
    this.previous = input[last];
    return result;
  }
}
