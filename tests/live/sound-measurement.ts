import type { AudioFrame } from '../../src/providers/types';

/** Runs only in the measurement browser. The caller receives numeric summaries. */
export function installSoundMeasurement() {
  type Player = { play(frame: AudioFrame): void; nodes: Map<unknown, {start:number;end:number}> };
  type PlayerConstructor = new () => Player;
  const scope = window as Window & {
    __aloSoundFrame?: (player:Player, frame:AudioFrame) => void;
    __aloSoundReset?: () => void;
    __aloSoundResult?: () => Promise<unknown>;
  };
  let frames:AudioFrame[] = [], samples = 0;
  let playerType:PlayerConstructor|undefined, collecting = false;

  function spectrum(signal:Float32Array, rate:number) {
    const size=2048, half=size/2;
    const real=new Float64Array(size), imag=new Float64Array(size), power=new Float64Array(half+1);
    const hann=Float64Array.from({length:size},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(size-1)));
    for(let offset=0; offset<signal.length; offset+=half) {
      imag.fill(0);
      for(let i=0,j=0;i<size;i++){
        real[j]=(signal[i+offset]??0)*hann[i];
        let bit=size>>1;
        while(j&bit){j^=bit;bit>>=1;}
        j^=bit;
      }
      for(let width=2;width<=size;width*=2){
        const stride=width/2;
        for(let base=0;base<size;base+=width)for(let k=0;k<stride;k++){
          const angle=-2*Math.PI*k/width, c=Math.cos(angle), s=Math.sin(angle);
          const a=base+k,b=a+stride, r=c*real[b]-s*imag[b], q=s*real[b]+c*imag[b];
          real[b]=real[a]-r;imag[b]=imag[a]-q;real[a]+=r;imag[a]+=q;
        }
      }
      for(let k=0;k<=half;k++) power[k]+=(real[k]**2+imag[k]**2)*(k===0||k===half?1:2);
    }
    const total=power.reduce((a,b)=>a+b,0);
    let cumulative=0, cutoff=0, high=0;
    for(let k=0;k<=half;k++){
      const hz=k*rate/size;
      cumulative+=power[k];
      if(!cutoff&&total&&cumulative>=total*.999)cutoff=hz;
      if(hz>12000)high+=power[k];
    }
    return {cutoffHz:Math.round(cutoff),above12kDb:total&&high?Math.round(100*Math.log10(high/total))/10:null};
  }

  const db=(level:number)=>level>0?Math.round(200*Math.log10(level))/10:null;
  function measure(signal:Float32Array,rate:number,joins:number[]){
    let peak=0, energy=0, activeEnergy=0, activeCount=0;
    const block=Math.round(rate*.02);
    for(let offset=0;offset<signal.length;offset+=block){
      let sum=0;const end=Math.min(offset+block,signal.length);
      for(let i=offset;i<end;i++){peak=Math.max(peak,Math.abs(signal[i]));sum+=signal[i]**2;}
      energy+=sum;
      if(sum/(end-offset)>1e-5){activeEnergy+=sum;activeCount+=end-offset;}
    }
    let joinStep=0;
    for(const i of joins)if(i>0&&i<signal.length)joinStep=Math.max(joinStep,Math.abs(signal[i]-signal[i-1]));
    return {rate,peakDb:db(peak),rmsDb:db(Math.sqrt(energy/signal.length)),
      activeRmsDb:db(Math.sqrt(activeEnergy/activeCount)),maxJoinStep:Math.round(joinStep*100000)/100000,...spectrum(signal,rate)};
  }

  async function render(turn:AudioFrame[],duration:number,rate:number,useNative:boolean){
    const context=new OfflineAudioContext(1,Math.ceil((duration+.4)*rate),rate);
    let start=.18;const joins:number[]=[];
    if(useNative){
      for(const frame of turn){
        const buffer=context.createBuffer(1,frame.samples.length,frame.sampleRate);
        buffer.getChannelData(0).set(frame.samples);
        const node=context.createBufferSource();
        node.buffer=buffer;node.connect(context.destination);node.start(start);
        joins.push(Math.round(start*rate));start+=buffer.duration;
      }
    }else{
      const Native=window.AudioContext;
      let player:Player;
      try {
        Object.defineProperty(window,'AudioContext',{configurable:true,writable:true,value:function(){return context;}});
        player=new playerType!();
      } finally {window.AudioContext=Native;}
      for(const frame of turn)player.play(frame);
      for(const node of player.nodes.values()){joins.push(Math.round(node.start*rate));start=node.end;}
    }
    const result=await context.startRendering();
    const first=joins.shift()??0;
    return measure(result.getChannelData(0).subarray(first,Math.round(start*rate)),rate,joins.map(i=>i-first));
  }

  scope.__aloSoundFrame=(player,frame)=>{
    if(!collecting||!frame.samples.length)return;
    if(samples+frame.samples.length>3_000_000)throw new Error('sound_probe_limit');
    playerType=player.constructor as PlayerConstructor;
    samples+=frame.samples.length;
    frames.push({sampleRate:frame.sampleRate,samples:frame.samples.slice()});
  };
  scope.__aloSoundReset=()=>{frames=[];samples=0;collecting=true;};
  scope.__aloSoundResult=async()=>{
    collecting=false;
    const turn=frames;frames=[];
    if(!turn.length)return null;
    const rate=turn[0].sampleRate;
    if(turn.some(frame=>frame.sampleRate!==rate))return {mixedRates:true,packets:turn.length};
    const pcm=new Float32Array(samples),joins:number[]=[];
    let offset=0;
    for(const frame of turn){if(offset)joins.push(offset);pcm.set(frame.samples,offset);offset+=frame.samples.length;}
    const duration=pcm.length/rate;
    return {packets:turn.length,ms:Math.round(duration*1000),raw:measure(pcm,rate,joins),
      current48:await render(turn,duration,48000,false),current44:await render(turn,duration,44100,false),
      native48:await render(turn,duration,48000,true),native44:await render(turn,duration,44100,true)};
  };
}
