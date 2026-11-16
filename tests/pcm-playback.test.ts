import { expect, it } from 'vitest';
import { PcmPlaybackResampler } from '../src/providers/pcm';

// A 440 Hz tone at half amplitude never moves more than this between output samples.
const tone = (from: number, count: number) => Float32Array.from({length: count}, (_, i) => .5 * Math.sin(2 * Math.PI * 440 * (from + i) / 24000));

it.each([44100, 48000, 16000])('joins 24 kHz packets at %i Hz without a discontinuity or drift', rate => {
  const interpolator = new PcmPlaybackResampler(rate), limit = .5 * 2 * Math.PI * 440 / rate * 1.05;
  let previous: number | undefined, worst = 0, from = 0;
  const output:number[]=[];
  for (const size of [480, 961, 1, 2400, 333, 960, 7]) {
    const chunk=interpolator.process({samples:tone(from,size),sampleRate:24000});
    if(chunk.length){
      if(previous!==undefined)worst=Math.max(worst,Math.abs(chunk[0]-previous));
      previous=chunk.at(-1);
      output.push(...chunk);
    }
    from += size;
  }
  expect(worst).toBeLessThanOrEqual(limit);
  expect(output).toHaveLength(Math.ceil(from * rate / 24000));
  expect(output).toEqual(Array.from(new PcmPlaybackResampler(rate).process({samples:tone(0,from),sampleRate:24000})));
  expect(interpolator.finish()).toBeDefined();
  expect(interpolator.finish()).toBeUndefined();
});

it('passes same-rate audio through and restarts cleanly after reset', () => {
  const interpolator = new PcmPlaybackResampler(24000), samples = tone(0, 240);
  expect(interpolator.process({samples, sampleRate: 24000})).toBe(samples);
  expect(interpolator.finish()).toBeUndefined();
  const up = new PcmPlaybackResampler(48000);
  up.process({samples: tone(0, 100), sampleRate: 24000}); up.reset();
  const fresh=new Float32Array(200).fill(.25);
  expect(up.process({samples:fresh,sampleRate:24000})).toEqual(new PcmPlaybackResampler(48000).process({samples:fresh,sampleRate:24000}));
});

function magnitude(samples:Float32Array,rate:number,hz:number) {
  let real=0,imag=0;
  for(let i=0;i<samples.length;i++){
    const phase=2*Math.PI*hz*i/rate;
    real+=samples[i]*Math.cos(phase);
    imag+=samples[i]*Math.sin(phase);
  }
  return 2*Math.hypot(real,imag)/samples.length;
}

it.each([44100,48000])('rejects the 14.75 kHz image of a 9.25 kHz tone at %i Hz',rate=>{
  const samples=Float32Array.from({length:26400},(_,i)=>.3*Math.sin(2*Math.PI*9250*i/24000));
  const out=new PcmPlaybackResampler(rate).process({samples,sampleRate:24000}).subarray(rate/20,rate*1.05);
  const signal=magnitude(out,rate,9250),image=magnitude(out,rate,14750);
  expect(signal).toBeGreaterThan(.29);
  expect(20*Math.log10(image/signal)).toBeLessThan(-60);
});

it('rejects aliasing at 16 kHz and carries the final sample through the filter tail',()=>{
  const samples=Float32Array.from({length:26400},(_,i)=>.5*Math.sin(2*Math.PI*10000*i/24000));
  const down=new PcmPlaybackResampler(16000);
  const out=down.process({samples,sampleRate:24000}).subarray(800,16800);
  expect(magnitude(out,16000,6000)).toBeLessThan(.0005);
  const up=new PcmPlaybackResampler(48000);
  up.process({samples:new Float32Array([1]),sampleRate:24000});
  const tail=up.finish()!;
  expect(tail.length).toBe(256);
  expect(tail.reduce((peak,value)=>Math.max(peak,Math.abs(value)),0)).toBeGreaterThan(.8);
});
