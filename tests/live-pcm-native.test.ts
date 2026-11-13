import {expect,it} from 'vitest';
import {chromium} from '@playwright/test';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {prepareMicrophone,readSpeechFixture} from '../scripts/live-browser-input.mjs';
import {PcmResampler} from '../src/providers/pcm';
import {compareFirst300ms,compareFirstWord,compareSourceEnvelope} from './live/pcm-evidence';
import {installLayoutCapture} from './live/layout-evidence';

it('distinguishes 100 ms early and late native gates under production processing',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'alo-native-onset-')),wav=join(directory,'input.wav');
 prepareMicrophone('tests/fixtures/speech/en.wav',wav,1);
 const fixture=readSpeechFixture('tests/fixtures/speech/en.wav'),reference=Array.from(new PcmResampler(16000).process({samples:Float32Array.from(fixture.samples),sampleRate:fixture.rate}));
 const results=[];
 try{for(const gateDelayMs of [900,1200]){
   const browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${wav}%noloop`,'--autoplay-policy=no-user-gesture-required']});
   try{
     const context=await browser.newContext({permissions:['microphone']});
     await context.route('**/*',route=>route.request().url()==='https://fixture.invalid/'?route.fulfill({contentType:'text/html',body:'<title>Local fixed speech</title>'}):route.abort());
     const page=await context.newPage();await page.goto('https://fixture.invalid/');
     await page.evaluate(()=>{class Socket extends EventTarget{send(){}}Object.defineProperty(window,'WebSocket',{value:Socket,writable:true});});
     await page.addScriptTag({content:`window.__aloCompareFirst300ms=(${compareFirst300ms.toString()});window.__aloCompareFirstWord=(${compareFirstWord.toString()});window.__aloCompareSourceEnvelope=(${compareSourceEnvelope.toString()});window.__aloPcmResampler=(${PcmResampler.toString()});`});
     await page.evaluate(installLayoutCapture);
     const result=await page.evaluate(async({worklet,reference,gateDelayMs})=>{
       const audio=new AudioContext();await audio.resume();const workletUrl=URL.createObjectURL(new Blob([worklet],{type:'application/javascript'}));await audio.audioWorklet.addModule(workletUrl);URL.revokeObjectURL(workletUrl);
       const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
       stream.getAudioTracks().forEach(track=>track.enabled=false);
       const input=audio.createMediaStreamSource(stream),node=new AudioWorkletNode(audio,'alo-capture'),resampler=new window.__aloPcmResampler(16000),socket=new WebSocket('wss://blocked.invalid');
       socket.send(JSON.stringify({setup:{generationConfig:{translationConfig:{targetLanguageCode:'ar'}}}}));
       node.port.onmessage=event=>{
         if(!event.data.samples)return;const samples=resampler.process({samples:event.data.samples,sampleRate:event.data.sampleRate});let raw='';
         for(const value of samples){const clipped=Math.max(-1,Math.min(1,value));let sample=Math.round(clipped*(clipped<0?32768:32767));if(sample<0)sample+=65536;raw+=String.fromCharCode(sample&255,sample>>8);}
         socket.send(JSON.stringify({realtimeInput:{audio:{data:btoa(raw),mimeType:'audio/pcm;rate=16000'}}}));
       };
       input.connect(node);node.connect(audio.destination);
       await new Promise(resolve=>setTimeout(resolve,gateDelayMs));stream.getAudioTracks().forEach(track=>track.enabled=true);node.port.postMessage({enabled:true,generation:1});
       await new Promise(resolve=>setTimeout(resolve,3500-gateDelayMs));
       const summary=window.__aloLayout.summarize(reference,'en','ar');window.__aloLayout.clear();const cleanup=window.__aloLayout.referenceCleanup();
       stream.getTracks().forEach(track=>track.stop());await audio.close();return {summary,cleanup};
     },{worklet:readFileSync('public/capture-worklet.js','utf8'),reference,gateDelayMs});
     results.push({gateDelayMs,...result});
   }finally{await browser.close();}
 }}finally{if(!resolve(directory).startsWith(resolve(tmpdir())))throw Error('fixture_cleanup_scope');rmSync(directory,{recursive:true});}
 expect(results[0]).toMatchObject({summary:{processedReference:{status:'not_clipped'}},cleanup:{tracks:1,ended:1}});
 expect(results[1]).toMatchObject({summary:{processedReference:{status:'clipped'}},cleanup:{tracks:1,ended:1}});
},15000);
