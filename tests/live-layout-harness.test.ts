import {expect,it} from 'vitest';
import {chromium} from '@playwright/test';
import {encodePcm16} from '../src/providers/pcm';
import {installLayoutCapture} from './live/layout-evidence';
import {compareFirst300ms,compareFirstWord} from './live/pcm-evidence';
import {liveBrowserOptions} from '../scripts/live-browser-options.mjs';

it('restricts layout cases to the preview and final interruptions to final evidence',()=>{
 const base=['--live','--url','https://alo-next.d0deh7.workers.dev'];
 expect(liveBrowserOptions([...base,'--case','layout-six-hold','--evidence','layout-before'],undefined).only).toBe('layout-six-hold');
 expect(()=>liveBrowserOptions(['--live','--case','layout-six-auto','--evidence','layout-before'],undefined)).toThrow('layout_scope');
 expect(()=>liveBrowserOptions([...base,'--case','en-ar-hold','--evidence','layout-before'],undefined)).toThrow('layout_scope');
 expect(()=>liveBrowserOptions([...base,'--case','layout-ten-interrupt','--evidence','layout-before'],undefined)).toThrow('layout_scope');
});

it('executes the serialized probe without provider traffic and exposes only safe onset summaries',async()=>{
 const browser=await chromium.launch();
 try{
   const context=await browser.newContext();await context.route('**/*',route=>route.abort());const page=await context.newPage();
   await page.evaluate(()=>{
     class Socket extends EventTarget{send(){} constructor(){super();}}
     class Worklet{port={postMessage(){}};}
     Object.defineProperty(window,'WebSocket',{value:Socket,writable:true});Object.defineProperty(window,'AudioWorkletNode',{value:Worklet,writable:true});
     Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:()=>Promise.reject(Error('fixture_microphone_forbidden'))},configurable:true});
   });
   await page.addScriptTag({content:`window.__aloCompareFirst300ms=(${compareFirst300ms.toString()});window.__aloCompareFirstWord=(${compareFirstWord.toString()});`});
   await page.evaluate(installLayoutCapture);
   const reference=Array.from({length:16000},(_,index)=>Math.sin(index*0.03+index*index*0.000007)*0.15);
   const encoded=encodePcm16(Float32Array.from([...Array(16000).fill(0),...reference]));
   const evidence=await page.evaluate(({encoded,reference})=>{
     const socket=new WebSocket('wss://blocked.invalid');socket.send(JSON.stringify({setup:{generationConfig:{translationConfig:{targetLanguageCode:'ar'}}}}));
     socket.send(JSON.stringify({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:encoded}}}));
     socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({serverContent:{inputTranscription:{text:'“Where is the private fixture entrance?”'}}})}));
     return window.__aloLayout.summarize(reference,'en','ar');
   },{encoded,reference});
   expect(evidence).toMatchObject({inputPackets:1,waveform:{status:'not_clipped'},sourceFirstWord:{observed:'where',exactMatch:true}});
   expect(JSON.stringify(evidence)).not.toMatch(/private fixture|samples|entrance/);
   await page.evaluate(()=>window.__aloLayout.clear());
   expect(await page.evaluate(reference=>window.__aloLayout.summarize(reference,'en','ar'),reference)).toMatchObject({inputPackets:0,waveform:{status:'inconclusive'},sourceFirstWord:{observed:'absent'}});
   const interruption=await page.evaluate(async()=>{
     const audio=new AudioContext(),node=audio.createBufferSource();node.buffer=audio.createBuffer(1,8000,audio.sampleRate);node.start();
     window.__aloLayout.markPress();const rejected=window.__aloLayout.interruption();node.stop();
     const worklet=new AudioWorkletNode(audio,'alo-capture');worklet.port.postMessage({enabled:true});
     const accepted=window.__aloLayout.interruption();await audio.close();return {rejected,accepted};
   });
   expect(interruption.rejected).toEqual({acceptedMs:null,stopMs:null,queueEmptyBeforeCapture:null});
   expect(interruption.accepted.queueEmptyBeforeCapture).toBe(true);expect(interruption.accepted.acceptedMs).toBeLessThan(150);
   expect(interruption.accepted.stopMs).toBeLessThanOrEqual(interruption.accepted.acceptedMs!);
 }finally{await browser.close();}
},15000);
