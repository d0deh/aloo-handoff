import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {PcmResampler} from '../src/providers/pcm';
import type {AudioFrame} from '../src/providers/types';

export type SpeechProvenance={engine:'Gemini Live translation';model:'gemini-3.5-live-translate-preview';date:string;taskSession:number;sourceFixture:'en.wav'|'en-long.wav';returnedSourceCodes:string[];returnedTranslatedCodes:string[]};
export type SpeechSample={requestedLanguage:string;spokenLanguage:string;fallback:boolean;voice:string;sentence:string;file:string;provenance?:SpeechProvenance};
const defaultDirectory=new URL('../tests/fixtures/speech/',import.meta.url);
const directoryPath=(directory:string|URL)=>directory instanceof URL?fileURLToPath(directory):directory;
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
export function readSpeechSample(language:string,directory:string|URL=defaultDirectory):{frame:AudioFrame;sample:SpeechSample}{
  const path=directoryPath(directory);
  const manifest=JSON.parse(readFileSync(join(path,'manifest.json'),'utf8')) as {samples:SpeechSample[]};
  const sample=manifest.samples.find(value=>value.requestedLanguage===language);
  if(!sample||!['en.wav','ar.wav','zh.wav','ar-live.wav','zh-live.wav'].includes(sample.file))throw new Error('missing_speech_sample');
  return {frame:parsePcmWav(readFileSync(join(path,sample.file))),sample};
}

/** Caller must also reject known key/token substrings before passing a short sample caption. */
export function saveTranslatedSpeech(language:'ar'|'zh',frames:readonly AudioFrame[],shortCaption:string,provenance:SpeechProvenance,directory:string|URL=defaultDirectory):{sample:SpeechSample;durationSeconds:number;file:string}{
  if(!['ar','zh'].includes(language)||!shortCaption.trim()||shortCaption.length>400||/[\u0000-\u001f\u007f]|sk-[a-zA-Z0-9_-]+|AIza[a-zA-Z0-9_-]+|auth_tokens\/|Bearer\s|(?:api[_-]?key|access[_-]?token)\s*[=:]/i.test(shortCaption))throw new Error('invalid_speech_caption');
  const validCodes=(codes:string[])=>Array.isArray(codes)&&codes.length<=16&&codes.every(code=>typeof code==='string'&&/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8}){0,3}$/.test(code));
  if(provenance.engine!=='Gemini Live translation'||provenance.model!=='gemini-3.5-live-translate-preview'||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(provenance.date)||!Number.isFinite(Date.parse(provenance.date))||
    !Number.isInteger(provenance.taskSession)||provenance.taskSession<1||provenance.taskSession>40||!['en.wav','en-long.wav'].includes(provenance.sourceFixture)||
    !validCodes(provenance.returnedSourceCodes)||!validCodes(provenance.returnedTranslatedCodes))throw new Error('invalid_speech_provenance');
  if(!frames.length||frames.length>4096)throw new Error('invalid_speech_audio');
  let inputSeconds=0;
  for(const frame of frames){
    if(!(frame.samples instanceof Float32Array)||!frame.samples.length||![16000,24000,44100,48000].includes(frame.sampleRate))throw new Error('invalid_speech_audio');
    inputSeconds+=frame.samples.length/frame.sampleRate;
    if(inputSeconds>30+1e-9)throw new Error('speech_input_too_long');
    if(frame.samples.some(value=>!Number.isFinite(value)||Math.abs(value)>1))throw new Error('invalid_speech_audio');
  }
  const resampler=new PcmResampler(24000);
  const chunks=frames.map(frame=>resampler.process(frame));
  const samples=new Float32Array(chunks.reduce((length,chunk)=>length+chunk.length,0));
  let offset=0;
  for(const chunk of chunks){samples.set(chunk,offset);offset+=chunk.length;}
  let first=0,last=samples.length-1;
  while(first<samples.length&&samples[first]===0)first++;
  while(last>=first&&samples[last]===0)last--;
  if(first>last)throw new Error('empty_speech_audio');
  // Keep 150 ms of existing edge silence. Never remove quiet samples or interior pauses.
  const start=Math.max(0,first-3600),end=Math.min(samples.length,last+1+3600);
  const trimmed=samples.subarray(start,end);
  if(trimmed.length>24000*15)throw new Error('speech_output_too_long');
  const bytes=Buffer.alloc(44+trimmed.length*2);
  bytes.write('RIFF',0);bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);
  bytes.writeUInt32LE(24000,24);bytes.writeUInt32LE(48000,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);
  bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40);
  let hasPcm=false;
  for(let index=0;index<trimmed.length;index++){
    const value=Math.max(-32768,Math.min(32767,Math.round(trimmed[index]*32768)));
    bytes.writeInt16LE(value,44+index*2);hasPcm ||= value!==0;
  }
  if(!hasPcm)throw new Error('empty_speech_audio');
  parsePcmWav(bytes);
  const path=directoryPath(directory),manifestPath=join(path,'manifest.json');
  const manifest=JSON.parse(readFileSync(manifestPath,'utf8')) as {engine:string;samples:SpeechSample[]};
  if(!Array.isArray(manifest.samples)||manifest.samples.filter(sample=>sample.requestedLanguage===language).length!==1)throw new Error('invalid_speech_manifest');
  const file=`${language}-live.wav`;
  const sample:SpeechSample={requestedLanguage:language,spokenLanguage:language,fallback:false,voice:'Unspecified Gemini Live voice',sentence:shortCaption,file,
    provenance:{engine:provenance.engine,model:provenance.model,date:provenance.date,taskSession:provenance.taskSession,sourceFixture:provenance.sourceFixture,
      returnedSourceCodes:[...provenance.returnedSourceCodes],returnedTranslatedCodes:[...provenance.returnedTranslatedCodes]}};
  manifest.engine='Windows System.Speech and Gemini Live translation';
  manifest.samples=manifest.samples.map(existing=>existing.requestedLanguage===language?sample:existing);
  writeFileSync(join(path,file),bytes);
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
  return {sample,durationSeconds:trimmed.length/24000,file};
}
