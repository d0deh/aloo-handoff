import type {compareFirst300ms,compareFirstWord,compareSourceEnvelope} from './pcm-evidence';
import type {PcmResampler} from '../../src/providers/pcm';

type Capture={samples:number[];voiced:boolean;source:string;packets:number;target:string;socketId:number;firstVoicedAt?:number;firstVoicedSampleAt?:number;firstVoicedPacketMs?:number};
declare global {interface Window {
  __aloCompareFirst300ms:typeof compareFirst300ms;__aloCompareFirstWord:typeof compareFirstWord;
  __aloCompareSourceEnvelope:typeof compareSourceEnvelope;
  __aloPcmResampler:typeof PcmResampler;
  __aloLayout:{reset:()=>void;seal:(id:number)=>void;markPress:()=>void;activePlaybackNodes:()=>number;summarize:(reference:number[],language:'en'|'ar',target:string,id?:number)=>unknown;clear:()=>void;referenceCleanup:()=>{tracks:number;ended:number};microphoneStartedAt:()=>number;timing:()=>{pressedAt:number;referenceSpeechAt:number;referenceSpeechObservedAt:number;referencePacketMs:number};interruption:()=>{acceptedMs:number|null;stopMs:number|null;queueEmptyBeforeCapture:boolean|null}};
}}

/** Runs before app JS; raw PCM and captions never leave this page's memory. */
export function installLayoutCapture(){
  let captures:Record<string,Capture>={};
  let reference:Capture={samples:[],voiced:false,source:'',packets:0,target:'reference',socketId:0};
  const archived=new Map<number,{captures:Record<string,Capture>;reference:Capture}>();let socketCount=0;
  let microphoneAt=0;
  const referenceTracks:MediaStreamTrack[]=[],referenceNodes:AudioNode[]=[],streams:MediaStream[]=[];
  const microphone=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia=async constraints=>{
    const stream=await microphone(constraints),clone=stream.clone();microphoneAt=performance.now();
    clone.getAudioTracks().forEach(track=>{track.enabled=true;referenceTracks.push(track);});streams.push(clone);return stream;
  };
  const retain=(value:Capture,packet:readonly number[])=>{
    let power=0;for(const sample of packet)power+=sample*sample;value.packets++;
    if(Math.sqrt(power/Math.max(1,packet.length))>0.0005){
      value.voiced=true;
      if(!value.firstVoicedAt){
        value.firstVoicedAt=performance.now();value.firstVoicedPacketMs=packet.length/16;
        // The callback follows a buffered packet. Remove its duration and add
        // the first voiced sample offset; IPC and threshold uncertainty remain.
        const first=packet.findIndex(sample=>Math.abs(sample)>0.0005);
        value.firstVoicedSampleAt=value.firstVoicedAt-packet.length/16+Math.max(0,first)/16;
      }
    }
    if(value.samples.length<16000*6)value.samples.push(...packet);
    if(!value.voiced&&value.samples.length>16000)value.samples.splice(0,value.samples.length-16000);
  };
  let pressAt=0,captureAt=0,stopAt=0,queueAtCapture:number|null=null;
  const activeNodes=new Set<AudioBufferSourceNode>();
  const capture=(target:string,socketId:number)=>captures[target+':'+socketId]??=( {samples:[],voiced:false,source:'',packets:0,target,socketId} );
  const NativeSocket=window.WebSocket;
  window.WebSocket=class extends NativeSocket {
    constructor(url:string|URL,protocols?:string|string[]){
      super(url,protocols);let target='unknown';const socketId=++socketCount,send=this.send.bind(this);
      this.send=data=>{
        try{
          const message=typeof data==='string'?JSON.parse(data):null;
          const selected=message?.setup?.generationConfig?.translationConfig?.targetLanguageCode;
          if(selected==='en'||selected==='ar')target=selected;
          const audio=message?.realtimeInput?.audio;
          if(typeof audio?.data==='string'&&audio.mimeType==='audio/pcm;rate=16000'){
            const value=capture(target,socketId),raw=atob(audio.data);const packet:number[]=[];
            for(let index=0;index+1<raw.length;index+=2){let sample=raw.charCodeAt(index)|(raw.charCodeAt(index+1)<<8);if(sample>=32768)sample-=65536;packet.push(sample/32768);}
            retain(value,packet);
          }
        }catch{/* Evidence cannot prevent a native send or expose its payload. */}
        send(data);
      };
      this.addEventListener('message',async event=>{
        try{
          const raw=typeof event.data==='string'?event.data:event.data instanceof ArrayBuffer?new TextDecoder().decode(event.data):await event.data.text();
          const text=JSON.parse(raw)?.serverContent?.inputTranscription?.text;
          if(typeof text==='string')capture(target,socketId).source=(capture(target,socketId).source+text).slice(0,4000);
        }catch{/* No raw diagnostics. */}
      });
    }
  };
  const NativeWorklet=window.AudioWorkletNode;
  window.AudioWorkletNode=class extends NativeWorklet {
    constructor(context:BaseAudioContext,name:string,options?:AudioWorkletNodeOptions){
      super(context,name,options);if(name!=='alo-capture'||options?.processorOptions?.evidenceReference)return;
      const stream=streams.at(-1);
      if(stream&&window.__aloPcmResampler){
        const source=(context as AudioContext).createMediaStreamSource(stream);
        const node=new NativeWorklet(context,name,{...options,processorOptions:{evidenceReference:true}}),resampler=new window.__aloPcmResampler(16000);
        node.port.onmessage=event=>{if(event.data.samples)retain(reference,Array.from(resampler.process({samples:event.data.samples,sampleRate:event.data.sampleRate})));};
        node.port.postMessage({enabled:true,generation:1});source.connect(node);node.connect(context.destination);referenceNodes.push(source,node);
      }
      const post=this.port.postMessage.bind(this.port);
      this.port.postMessage=(message:unknown,transfer?:Transferable[]|StructuredSerializeOptions)=>{
        if((message as {enabled?:boolean})?.enabled===true&&pressAt&&!captureAt){captureAt=performance.now();queueAtCapture=activeNodes.size;}
        if(Array.isArray(transfer))post(message,transfer);else post(message,transfer);
      };
    }
  };
  const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.start=function(...args:Parameters<AudioBufferSourceNode['start']>){
    if(this.buffer&&this.buffer.length>1&&!window.__aloEvidenceInputNodes?.has(this)){activeNodes.add(this);this.addEventListener('ended',()=>activeNodes.delete(this));}
    return start.apply(this,args);
  };
  AudioBufferSourceNode.prototype.stop=function(...args:Parameters<AudioBufferSourceNode['stop']>){
    if(activeNodes.has(this)){if(pressAt&&!stopAt)stopAt=performance.now();activeNodes.delete(this);}
    return stop.apply(this,args);
  };
  const reset=()=>{captures={};reference={samples:[],voiced:false,source:'',packets:0,target:'reference',socketId:0};pressAt=0;captureAt=0;stopAt=0;queueAtCapture=null;};
  window.__aloLayout={reset,seal:id=>{if(archived.size>=12)throw Error('fixture_archive_limit');archived.set(id,{captures,reference});},activePlaybackNodes:()=>activeNodes.size,
    clear:()=>{reset();archived.clear();referenceTracks.forEach(track=>track.stop());referenceNodes.forEach(node=>node.disconnect());},markPress:()=>{pressAt=performance.now();captureAt=0;stopAt=0;queueAtCapture=null;},
    referenceCleanup:()=>({tracks:referenceTracks.length,ended:referenceTracks.filter(track=>track.readyState==='ended').length}),microphoneStartedAt:()=>microphoneAt,
    timing:()=>({pressedAt:pressAt,referenceSpeechAt:reference.firstVoicedSampleAt??0,referenceSpeechObservedAt:reference.firstVoicedAt??0,referencePacketMs:reference.firstVoicedPacketMs??0}),
    interruption:()=>({acceptedMs:captureAt?Math.round((captureAt-pressAt)*10)/10:null,stopMs:stopAt?Math.round((stopAt-pressAt)*10)/10:null,queueEmptyBeforeCapture:queueAtCapture===null?null:queueAtCapture===0}),
    summarize:(source,language,target,id)=>{
      const saved=id===undefined?{captures,reference}:archived.get(id);if(!saved)throw Error('fixture_missing_archive');
      const values=Object.values(saved.captures),selected=values.filter(value=>value.target===target&&value.packets>0).sort((a,b)=>b.packets-a.packets);
      const value=selected[0]??{samples:[],packets:0,source:'',socketId:null};
      return {inputPackets:value.packets,referencePackets:saved.reference.packets,firstSentVoicedAt:'firstVoicedAt' in value?value.firstVoicedAt:null,
        referenceSpeechAt:saved.reference.firstVoicedSampleAt??null,referenceSpeechObservedAt:saved.reference.firstVoicedAt??null,referencePacketMs:saved.reference.firstVoicedPacketMs??null,
        inputSocketIds:selected.map(value=>value.socketId),sourceSocketIds:values.filter(value=>value.target===target&&!!value.source).map(value=>value.socketId),
        foreignCaptionSocketIds:values.filter(value=>!!value.source&&!value.packets).map(value=>value.socketId),
        waveform:window.__aloCompareFirst300ms(source,value.samples),sourceEnvelope:window.__aloCompareSourceEnvelope?.(source,saved.reference.samples),processedReference:window.__aloCompareFirst300ms(saved.reference.samples,value.samples),sourceFirstWord:window.__aloCompareFirstWord(value.source,language)};
    },
  };
}
