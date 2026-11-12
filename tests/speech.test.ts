import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {parsePcmWav,readSpeechSample} from '../scripts/speech';
it('decodes each committed OS speech sample and records missing-language fallback honestly',()=>{
 for(const language of ['en','ar','zh']){
  const {frame,sample}=readSpeechSample(language);expect(sample.requestedLanguage).toBe(language);
  expect(frame.sampleRate).toBe(24000);expect(frame.samples.length/frame.sampleRate).toBeGreaterThan(1);expect(frame.samples.length/frame.sampleRate).toBeLessThan(15);
  expect(frame.samples.some(value=>Math.abs(value)>0.01)).toBe(true);
  expect(sample.fallback).toBe(sample.spokenLanguage!==language);expect(sample.sentence.length).toBeLessThan(100);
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
