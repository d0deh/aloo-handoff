import {expect,it} from 'vitest';
import {ReplyLevel,limitPlayback} from '../src/browser/playback-level';

const toDb=(level:number)=>20*Math.log10(level);
function prepare(input:Float32Array[]){
  const output=new ReplyLevel();
  return input.map(samples=>output.prepare({samples,sampleRate:24000}).samples);
}

it('normalizes three stationary speech-band fixture levels within 2 dB',()=>{
  const levels=[-24,-18,-10].map(db=>{
    const amplitude=Math.SQRT2*10**(db/20);
    const packets=Array.from({length:22},(_,p)=>Float32Array.from({length:1801},(_,i)=>amplitude*Math.sin(2*Math.PI*443*(p*1801+i)/24000)));
    const output=prepare(packets);
    const sum=output.reduce((energy,samples)=>samples.reduce((s,value)=>s+value*value,energy),0);
    return toDb(Math.sqrt(sum/(packets.length*1801)));
  });
  expect(Math.max(...levels)-Math.min(...levels)).toBeLessThan(2);
  for(const level of levels)expect(Math.abs(level+18)).toBeLessThan(1.25);
});

it('keeps the peak ceiling on a positive and negative overshoot',()=>{
  const input=new Float32Array([-2,-.7,-.3,0,.3,.7,2]),out=new Float32Array(input.length);
  limitPlayback(input,out);
  expect(Math.max(...out.map(Math.abs))).toBeLessThan(10**(-3/20));
  expect(out[2]).toBe(input[2]);
  expect(out[4]).toBe(input[4]);
  expect(out[0]).toBe(-out[6]);
});

it('bounds the gain on quiet input and preserves silence',()=>{
  const silent=new Float32Array(2000),quiet=new Float32Array(4800).fill(.01);
  const [zero,output]=prepare([silent,quiet]);
  expect(zero.every(value=>value===0)).toBe(true);
  expect(Math.max(...output)).toBeLessThanOrEqual(.02);
});
