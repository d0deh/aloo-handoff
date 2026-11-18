import {expect,it} from 'vitest';
import {chromium} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {readSpeechFixture} from '../scripts/live-browser-input.mjs';
import {PcmResampler} from '../src/providers/pcm';
import {compareFirst300ms,compareFirstWord,compareSourceEnvelope} from './live/pcm-evidence';
import {installControlledInput} from './live/controlled-input';
import {installLiveProbe} from './live/browser-evidence';
import {installLayoutCapture} from './live/layout-evidence';

it('runs non-looping controlled speech through the real worklet without treating input as output',async()=>{
 const browser=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
 try{
   const context=await browser.newContext();
   await context.route('**/*',route=>route.request().url()==='https://fixture.invalid/'?route.fulfill({contentType:'text/html',body:'<title>Controlled input fixture</title>'}):route.abort());
   const page=await context.newPage();await page.goto('https://fixture.invalid/');
   await page.evaluate(()=>{
     class Socket extends EventTarget{static CLOSED=3;readyState=1;send(){}close(){this.readyState=3;}}
     Object.defineProperty(window,'WebSocket',{value:Socket,writable:true});
   });
   const fixtures={en:readSpeechFixture('tests/fixtures/speech/en.wav'),ar:readSpeechFixture('tests/fixtures/speech/ar-live.wav')};
   await page.evaluate(installControlledInput,fixtures);
   await page.addScriptTag({content:`window.__aloCompareFirst300ms=(${compareFirst300ms.toString()});window.__aloCompareFirstWord=(${compareFirstWord.toString()});window.__aloCompareSourceEnvelope=(${compareSourceEnvelope.toString()});window.__aloPcmResampler=(${PcmResampler.toString()});`});
   await page.evaluate(installLiveProbe,{});await page.evaluate(installLayoutCapture);
   const result=await page.evaluate(async({worklet,fixtures})=>{
     const audio=new AudioContext();await audio.resume();const url=URL.createObjectURL(new Blob([worklet],{type:'application/javascript'}));await audio.audioWorklet.addModule(url);URL.revokeObjectURL(url);
     const stream=await navigator.mediaDevices.getUserMedia({audio:true}),input=audio.createMediaStreamSource(stream),node=new AudioWorkletNode(audio,'alo-capture');
     let socket:WebSocket,resampler=new window.__aloPcmResampler(16000);
     node.port.onmessage=event=>{
       if(!event.data.samples||!socket)return;const samples=resampler.process({samples:event.data.samples,sampleRate:event.data.sampleRate});let raw='';
       for(const value of samples){const clipped=Math.max(-1,Math.min(1,value));let sample=Math.round(clipped*(clipped<0?32768:32767));if(sample<0)sample+=65536;raw+=String.fromCharCode(sample&255,sample>>8);}
       socket.send(JSON.stringify({realtimeInput:{audio:{data:btoa(raw),mimeType:'audio/pcm;rate=16000'}}}));
     };
     input.connect(node);node.connect(audio.destination);
     const summaries=[];
     for(const language of ['en','ar'] as const){
       const side=language==='en'?'a':'b',target=language==='en'?'ar':'en';
       window.__aloResetLive(side,language);window.__aloLayout.reset();resampler=new window.__aloPcmResampler(16000);
       socket=new WebSocket('wss://blocked.invalid');socket.send(JSON.stringify({setup:{generationConfig:{translationConfig:{targetLanguageCode:target}}}}));
       window.__aloLayout.markPress();node.port.postMessage({enabled:true,generation:1});window.__aloControlledInput.play(language);
       await new Promise(resolve=>setTimeout(resolve,fixtures[language].samples.length/fixtures[language].rate*1000+500));
       const fixture=fixtures[language],reference=Array.from(new window.__aloPcmResampler(16000).process({samples:Float32Array.from(fixture.samples),sampleRate:fixture.rate}));
       summaries.push({onset:window.__aloLayout.summarize(reference,language,target),inputFrames:window.__aloLive.inputFrames,outputNodes:window.__aloLive.playbackNodesStarted??0,activePlayback:window.__aloLayout.activePlaybackNodes(),input:window.__aloControlledInput.cleanup()});
       socket.close();node.port.postMessage({enabled:false,generation:1});
     }
     stream.getTracks().forEach(track=>track.stop());window.__aloLayout.clear();await window.__aloControlledInput.close();await audio.close();
     return {summaries,reference:window.__aloLayout.referenceCleanup(),input:window.__aloControlledInput.cleanup(),native:window.__aloLiveCleanup()};
   },{worklet:readFileSync('public/capture-worklet.js','utf8'),fixtures});
   expect(result.summaries).toHaveLength(2);
   for(const summary of result.summaries){
     expect(summary).toMatchObject({onset:{processedReference:{status:'not_clipped'}},outputNodes:0,activePlayback:0,input:{activeSources:0}});expect(summary.inputFrames).toBeGreaterThan(5);
     const timing=summary.onset as {referenceSpeechAt:number;referenceSpeechObservedAt:number;referencePacketMs:number};
     expect(timing.referenceSpeechObservedAt-timing.referenceSpeechAt).toBeGreaterThan(0);
     expect(timing.referenceSpeechObservedAt-timing.referenceSpeechAt).toBeLessThanOrEqual(timing.referencePacketMs);
   }
   expect(result.reference).toEqual({tracks:1,ended:1});expect(result.input).toEqual({tracks:1,endedTracks:1,contexts:1,closedContexts:1,activeSources:0});
   expect(result.native).toEqual({sockets:2,closedSockets:2,tracks:1,endedTracks:1,pendingMicrophones:0});
   expect(JSON.stringify(result)).not.toMatch(/"samples"|private fixture/);
 }finally{await browser.close();}
},15000);
