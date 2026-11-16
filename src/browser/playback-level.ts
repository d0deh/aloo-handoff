import type { AudioFrame } from '../providers/types';

const targetRms = 10 ** (-18 / 20);
const minimumActiveEnergy = 1e-5;
const maximumGain = 10 ** (6 / 20);
const peakCeiling = 10 ** (-3 / 20) - 1e-7;
const knee = .5;
const kneeWidth = peakCeiling - knee;

const gainFor = (energy:number) => Math.min(maximumGain,targetRms/Math.sqrt(energy));

/** Build the gain from speech energy. Digital silence holds the previous
 * estimate. Prepare each frame once so replay reuses the original gain. */
export class ReplyLevel {
  private gain=1;
  private target=1;
  private energy=0;
  private blockEnergy=0;
  private count=0;
  private rate=0;

  reset() {
    this.gain=this.target=1;
    this.energy=this.blockEnergy=this.count=this.rate=0;
  }

  prepare(frame:AudioFrame):AudioFrame {
    const {sampleRate,samples}=frame;
    const window = Math.max(1,Math.round(sampleRate*.02));
    if(this.rate!==sampleRate){
      this.reset();
      this.rate=sampleRate;
      // Seed from samples already in the first packet. The audio clock need
      // not wait for an estimate when a packet is shorter than a window.
      if(samples.length>=window){
        let sum=0;
        for(let i=0;i<window;i++)sum+=samples[i]**2;
        if(sum/window>=minimumActiveEnergy){
          this.energy=sum/window;
          this.gain=this.target=gainFor(this.energy);
        }
      }
    }
    const smoothing=Math.exp(-1/(sampleRate*.18));
    const prepared=new Float32Array(samples.length);
    for(let i=0;i<samples.length;i++){
      const value=samples[i];
      this.gain=this.target+(this.gain-this.target)*smoothing;
      prepared[i]=value*this.gain;
      this.blockEnergy+=value**2;
      if(++this.count===window){
        const energy=this.blockEnergy/window;
        if(energy>=minimumActiveEnergy){
          this.energy=this.energy?this.energy*.94+energy*.06:energy;
          this.target=gainFor(this.energy);
        }
        this.count=this.blockEnergy=0;
      }
    }
    return {...frame,samples:prepared};
  }
}

/** Limit after device-rate conversion, where filter overshoot can occur.
 * The continuous knee leaves ordinary samples untouched. */
export function limitPlayback(input:Float32Array, output:Float32Array) {
  for(let i=0;i<input.length;i++){
    const value=input[i], magnitude=Math.abs(value);
    output[i]=magnitude<=knee?value:Math.sign(value)*(knee+kneeWidth*Math.tanh((magnitude-knee)/kneeWidth));
  }
}
