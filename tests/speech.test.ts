import {copyFileSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {expect,it} from 'vitest';
import {parsePcmWav,readSpeechSample,saveTranslatedSpeech,type SpeechProvenance} from '../scripts/speech';
import type {AudioFrame} from '../src/providers/types';
it('decodes each committed speech sample and records actual spoken language honestly',()=>{
 for(const language of ['en','ar','zh']){
  const {frame,sample}=readSpeechSample(language);expect(sample.requestedLanguage).toBe(language);
  expect(frame.sampleRate).toBe(24000);expect(frame.samples.length/frame.sampleRate).toBeGreaterThan(1);expect(frame.samples.length/frame.sampleRate).toBeLessThan(15);
  expect(frame.samples.some(value=>Math.abs(value)>0.01)).toBe(true);
  expect(sample.fallback).toBe(sample.spokenLanguage!==language);expect(sample.sentence.length).toBeLessThanOrEqual(400);
 }
});
it('rejects malformed, stereo/compressed, truncated and oversized audio before opening a session',()=>{
 const valid=readFileSync('tests/fixtures/speech/en.wav');
 expect(()=>parsePcmWav(new Uint8Array())).toThrow('invalid_wav');
 expect(()=>parsePcmWav(valid.subarray(0,valid.length-1))).toThrow('invalid_wav');
 const stereo=Buffer.from(valid);stereo.writeUInt16LE(2,22);expect(()=>parsePcmWav(stereo)).toThrow('unsupported_wav');
 const compressed=Buffer.from(valid);compressed.writeUInt16LE(3,20);expect(()=>parsePcmWav(compressed)).toThrow('unsupported_wav');
 const oversized=Buffer.alloc(44+24000*2*16);oversized.write('RIFF',0);oversized.writeUInt32LE(oversized.length-8,4);oversized.write('WAVEfmt ',8);oversized.writeUInt32LE(16,16);oversized.writeUInt16LE(1,20);oversized.writeUInt16LE(1,22);oversized.writeUInt32LE(24000,24);oversized.writeUInt32LE(48000,28);oversized.writeUInt16LE(2,32);oversized.writeUInt16LE(16,34);oversized.write('data',36);oversized.writeUInt32LE(oversized.length-44,40);expect(()=>parsePcmWav(oversized)).toThrow('invalid_wav');
 expect(()=>readSpeechSample('fr')).toThrow('missing_speech_sample');
});

const provenance:SpeechProvenance={engine:'Gemini Live translation',model:'gemini-3.5-live-translate-preview',date:'2026-11-12T12:00:00.000Z',taskSession:7,sourceFixture:'en-long.wav',returnedSourceCodes:['en-US'],returnedTranslatedCodes:['ar']};
function temporaryFixtures(run:(directory:string)=>void){
 const directory=mkdtempSync(join(tmpdir(),'tarjimak-speech-test-'));
 try{
  for(const file of ['manifest.json','en.wav','ar.wav','zh.wav'])copyFileSync(join('tests/fixtures/speech',file),join(directory,file));
  run(directory);
 }finally{
  const target=resolve(directory);
  if(!target.startsWith(resolve(tmpdir())+sep)||!target.split(sep).at(-1)?.startsWith('tarjimak-speech-test-'))throw new Error('unsafe_temp_cleanup');
  rmSync(target,{recursive:true,force:true});
 }
}
const audio=(seconds:number,value=0.125,sampleRate=24000):AudioFrame=>({samples:new Float32Array(seconds*sampleRate).fill(value),sampleRate});

it('round-trips translated PCM with quiet tails, interior silence, bounded edge padding and literal provenance',()=>temporaryFixtures(directory=>{
 const originalManifest=JSON.parse(readFileSync(join(directory,'manifest.json'),'utf8'));
 const originals=['ar.wav','zh.wav'].map(file=>readFileSync(join(directory,file)));
 const samples=new Float32Array(96000);
 samples.fill(0.25,12000,36000); // One second of sound after half a second of silence.
 samples.fill(-1/32768,60000,72000); // A very quiet half-second after an interior one-second pause.
 const frames=[samples.subarray(0,24000),samples.subarray(24000,57000),samples.subarray(57000)].map(samples=>({samples,sampleRate:24000}));
 const saved=saveTranslatedSpeech('ar',frames,'المدخل قريب من هنا.',provenance,directory);
 expect(saved).toMatchObject({file:'ar-live.wav',durationSeconds:2.8});
 const loaded=readSpeechSample('ar',directory);
 expect(loaded.frame.sampleRate).toBe(24000);
 expect(loaded.frame.samples).toEqual(samples.slice(8400,75600));
 expect(loaded.sample).toEqual(saved.sample);
 expect(loaded.sample).toMatchObject({requestedLanguage:'ar',spokenLanguage:'ar',fallback:false,provenance});
 const manifest=JSON.parse(readFileSync(join(directory,'manifest.json'),'utf8'));
 expect(manifest.samples.find((sample:{requestedLanguage:string})=>sample.requestedLanguage==='en')).toEqual(originalManifest.samples.find((sample:{requestedLanguage:string})=>sample.requestedLanguage==='en'));
 for(const [index,file] of ['ar.wav','zh.wav'].entries())expect(readFileSync(join(directory,file))).toEqual(originals[index]);
 expect(parsePcmWav(readFileSync(join(directory,'ar-live.wav'))).samples.length).toBe(67200);
}));

it('resamples a real PCM WAV back to 24 kHz and supports both explicit live filenames',()=>temporaryFixtures(directory=>{
 const first=audio(0.5,0.125,16000),second=audio(0.5,-0.125,16000);
 saveTranslatedSpeech('zh',[first,second],'入口在前面。',{...provenance,returnedTranslatedCodes:['zh-CN']},directory);
 const loaded=readSpeechSample('zh',directory);
 expect(loaded.sample).toMatchObject({file:'zh-live.wav',spokenLanguage:'zh',fallback:false,provenance:{returnedTranslatedCodes:['zh-CN']}});
 expect(loaded.frame.samples).toEqual(Float32Array.from([...new Float32Array(12000).fill(0.125),...new Float32Array(12000).fill(-0.125)]));
 expect(loaded.frame.sampleRate).toBe(24000);
 const manifest=JSON.parse(readFileSync(join(directory,'manifest.json'),'utf8'));
 manifest.samples.find((sample:{requestedLanguage:string})=>sample.requestedLanguage==='zh').file='../outside.wav';
 writeFileSync(join(directory,'manifest.json'),JSON.stringify(manifest));
 expect(()=>readSpeechSample('zh',directory)).toThrow('missing_speech_sample');
}));

it('bounds input before trimming and rejects oversized, empty or invalid output without changing fixtures',()=>temporaryFixtures(directory=>{
 const original=readFileSync(join(directory,'manifest.json'));
 const save=(frames:AudioFrame[])=>saveTranslatedSpeech('ar',frames,'المدخل هنا.',provenance,directory);
 expect(()=>save([audio(30.001,0)])).toThrow('speech_input_too_long');
 expect(()=>save([audio(15.001)])).toThrow('speech_output_too_long');
 expect(()=>save([])).toThrow('invalid_speech_audio');
 expect(()=>save([audio(1,0)])).toThrow('empty_speech_audio');
 expect(()=>save([audio(1,1e-10)])).toThrow('empty_speech_audio');
 for(const value of [Number.NaN,Number.POSITIVE_INFINITY,1.1])expect(()=>save([{samples:Float32Array.of(value),sampleRate:24000}])).toThrow('invalid_speech_audio');
 expect(()=>save([{samples:new Float32Array(0),sampleRate:24000}])).toThrow('invalid_speech_audio');
 expect(()=>save([{samples:Float32Array.of(0.1),sampleRate:1}])).toThrow('invalid_speech_audio');
 expect(readFileSync(join(directory,'manifest.json'))).toEqual(original);
 expect(readdirSync(directory).sort()).toEqual(['ar.wav','en.wav','manifest.json','zh.wav']);
 const edges=audio(30,0);edges.samples.fill(0.125,24000*14,24000*15);
 expect(save([edges]).durationSeconds).toBe(1.3);
 expect(save([audio(15)]).durationSeconds).toBe(15);
}));

it('accepts only bounded captions and allowlisted provenance fields before writing',()=>temporaryFixtures(directory=>{
 const original=readFileSync(join(directory,'manifest.json'));
 for(const caption of ['', ' '.repeat(20), 'a'.repeat(401), 'sk-proj-SECRET', 'AIzaPRIVATE', 'auth_tokens/private', 'Bearer private', 'access_token=private', 'private\ntext']){
  expect(()=>saveTranslatedSpeech('ar',[audio(1)],caption,provenance,directory)).toThrow('invalid_speech_caption');
 }
 for(const extra of [{taskSession:0},{taskSession:41},{date:'invalid'},{sourceFixture:'../private'}, {returnedTranslatedCodes:['private words']},{model:'other'}]){
  expect(()=>saveTranslatedSpeech('ar',[audio(1)],'المدخل هنا.',{...provenance,...extra} as SpeechProvenance,directory)).toThrow('invalid_speech_provenance');
 }
 expect(readFileSync(join(directory,'manifest.json'))).toEqual(original);
 expect(readdirSync(directory).sort()).toEqual(['ar.wav','en.wav','manifest.json','zh.wav']);
 const result=saveTranslatedSpeech('ar',[audio(1)],'ا'.repeat(400),{...provenance,unexpected:'SECRET'} as SpeechProvenance,directory);
 expect(result.sample.sentence).toHaveLength(400);
 expect(readFileSync(join(directory,'manifest.json'),'utf8')).not.toContain('SECRET');
}));
