import {readFileSync} from 'node:fs';
import type {AudioFrame} from '../src/providers/types';

export type SpeechSample={requestedLanguage:string;spokenLanguage:string;fallback:boolean;voice:string;sentence:string;file:string};
export function parsePcmWav(bytes:Uint8Array):AudioFrame {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const label=(offset:number)=>String.fromCharCode(...bytes.subarray(offset,offset+4));
  if(bytes.length<44||label(0)!=='RIFF'||label(8)!=='WAVE'||view.getUint32(4,true)+8!==bytes.length)throw new Error('invalid_wav');
  let rate=0,pcm:Uint8Array|undefined;
  for(let offset=12;offset+8<=bytes.length;){
    const size=view.getUint32(offset+4,true),start=offset+8;
    if(start+size>bytes.length)throw new Error('invalid_wav');
    if(label(offset)==='fmt '){
      if(size<16||view.getUint16(start,true)!==1||view.getUint16(start+2,true)!==1||view.getUint16(start+14,true)!==16)throw new Error('unsupported_wav');
      rate=view.getUint32(start+4,true);
      if(![16000,24000,44100,48000].includes(rate)||view.getUint16(start+12,true)!==2||view.getUint32(start+8,true)!==rate*2)throw new Error('unsupported_wav');
    }
    if(label(offset)==='data')pcm=bytes.subarray(start,start+size);
    offset=start+size+(size%2);
  }
  if(!rate||!pcm?.length||pcm.length%2||pcm.length>rate*2*15)throw new Error('invalid_wav');
  const input=new DataView(pcm.buffer,pcm.byteOffset,pcm.byteLength),samples=new Float32Array(pcm.length/2);
  for(let i=0;i<samples.length;i++)samples[i]=input.getInt16(i*2,true)/32768;
  return {samples,sampleRate:rate};
}
export function readSpeechSample(language:string):{frame:AudioFrame;sample:SpeechSample}{
  const directory=new URL('../tests/fixtures/speech/',import.meta.url);
  const manifest=JSON.parse(readFileSync(new URL('manifest.json',directory),'utf8')) as {samples:SpeechSample[]};
  const sample=manifest.samples.find(value=>value.requestedLanguage===language);
  if(!sample||!['en.wav','ar.wav','zh.wav'].includes(sample.file))throw new Error('missing_speech_sample');
  return {frame:parsePcmWav(readFileSync(new URL(sample.file,directory))),sample};
}
