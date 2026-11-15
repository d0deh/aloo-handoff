import {expect,it} from 'vitest';
import {chromium} from '@playwright/test';
import {encodePcm16} from '../src/providers/pcm';
import {installLayoutCapture} from './live/layout-evidence';
import {compareFirst300ms,compareFirstWord} from './live/pcm-evidence';
import {liveBrowserOptions,layoutSessionRequestCost} from '../scripts/live-browser-options.mjs';
import {appClippingInterpretation,layoutPlans,nativeHoldWait,nativeLayoutSequence,plannedTurn} from './live/layout-plan';

it('allows the observed slow setup but still presses 100 ms before each native sample and refuses late timing',()=>{
 const microphoneAt=1000,afterSlowSetup=microphoneAt+5414;
 const firstWait=nativeHoldWait({microphoneAt,now:afterSlowSetup},0);
 expect(firstWait).toBeGreaterThan(0);
 expect(afterSlowSetup+firstWait).toBe(microphoneAt+nativeLayoutSequence.leadSeconds*1000-100);
 const warmNow=35000,warmWait=nativeHoldWait({microphoneAt,now:warmNow},1);
 expect(warmNow+warmWait).toBe(microphoneAt+(nativeLayoutSequence.leadSeconds+nativeLayoutSequence.spacingSeconds)*1000-100);
 expect(()=>nativeHoldWait({microphoneAt,now:microphoneAt+nativeLayoutSequence.leadSeconds*1000},0)).toThrow('live_browser_missed_native_onset');
});

it('keeps late-press waveform loss distinct from an app clipping verdict',()=>{
 expect(appClippingInterpretation('clipped',-30,true)).toEqual({verdict:'inconclusive',reason:'late_fixture_press'});
 expect(appClippingInterpretation('clipped',0,true)).toEqual({verdict:'inconclusive',reason:'late_fixture_press'});
 expect(appClippingInterpretation('not_clipped',null,true)).toEqual({verdict:'inconclusive',reason:'missing_press_timing'});
 expect(appClippingInterpretation('not_clipped',100,true)).toEqual({verdict:'not_clipped',reason:'same_processed_reference'});
 expect(appClippingInterpretation('clipped',null,false)).toEqual({verdict:'clipped',reason:'same_processed_reference'});
 expect(appClippingInterpretation('clipped',null,false,false)).toEqual({verdict:'inconclusive',reason:'late_fixture_setup'});
});

it('covers eight near-onset states and explicitly bounded alternating interruption plans',()=>{
 const onsets=layoutPlans.filter(plan=>plan.nearOnset);
 expect(onsets.flatMap(plan=>Array.from({length:plan.turns},(_,index)=>`${plannedTurn(plan,index).language}-${plan.mode}-${index?'warm':'cold'}`)).sort()).toEqual(['ar-auto-cold','ar-auto-warm','ar-hold-cold','ar-hold-warm','en-auto-cold','en-auto-warm','en-hold-cold','en-hold-warm']);
 expect(onsets.reduce((total,plan)=>total+plan.unitLimit,0)).toBe(10);
 const final=layoutPlans.find(plan=>plan.name==='layout-ten-interrupt')!;
 expect(final.unitLimit).toBe(10);expect(final.interruptAfter).toEqual([1,2,3,4,5,6,7,8,9]);
 expect(Array.from({length:10},(_,index)=>plannedTurn(final,index).language)).toEqual(['en','ar','en','ar','en','ar','en','ar','en','ar']);
 const pacing=layoutPlans.find(plan=>plan.name==='layout-six-pacing')!;
 expect(Array.from({length:6},(_,index)=>plannedTurn(pacing,index)).filter(turn=>!turn.interrupt).map(turn=>turn.language)).toEqual(['en','ar','en','ar']);
 expect(()=>plannedTurn(final,10)).toThrow('fixture_invalid_turn');
});

it('restricts layout cases to the preview and final interruptions to final evidence',()=>{
 const base=['--live','--url','https://alo-next.d0deh7.workers.dev'];
 expect(liveBrowserOptions([...base,'--case','layout-six-hold','--evidence','layout-before'],undefined).only).toBe('layout-six-hold');
 expect(()=>liveBrowserOptions(['--live','--case','layout-six-auto','--evidence','layout-before'],undefined)).toThrow('layout_scope');
 expect(()=>liveBrowserOptions([...base,'--case','en-ar-hold','--evidence','layout-before'],undefined)).toThrow('layout_scope');
 expect(()=>liveBrowserOptions([...base,'--case','layout-ten-interrupt','--evidence','layout-before'],undefined)).toThrow('layout_scope');
});
it('allows only the isolated UNCLE preview with one pair for two tap-started turns',()=>{
 const scope=['--live','--case','uncle-tap','--evidence','uncle-final'];
 expect(()=>liveBrowserOptions(scope,undefined)).toThrow('uncle_scope');
 expect(()=>liveBrowserOptions([...scope,'--url','https://alo-test.d0deh7.workers.dev'],undefined)).toThrow('uncle_scope');
 const served=liveBrowserOptions([...scope,'--url','https://alo-next.d0deh7.workers.dev'],undefined);
 const plan=layoutPlans.find(item=>item.name===served.only)!;
 expect(plan).toMatchObject({tap:true,turns:2,unitLimit:2,controlled:true});
 expect([plannedTurn(plan,0).language,plannedTurn(plan,1).language]).toEqual(['en','ar']);
});
it('charges only valid initial pairs or the exact expected singleton side',()=>{
 const origin='https://alo-next.d0deh7.workers.dev',body={provider:'gemini',a:'en',b:'ar',mode:'hold'};
 const cost=(value:unknown,side:string|null=null)=>layoutSessionRequestCost(origin+'/api/session','POST',JSON.stringify(value),origin,'en','ar','hold',side);
 expect(cost(body)).toBe(2);expect(cost({...body,side:'a'},'a')).toBe(1);expect(cost({...body,side:'b'},'b')).toBe(1);
 expect(cost(body,'a')).toBe(0);expect(cost({...body,side:'b'},'a')).toBe(0);expect(cost({...body,side:'a'})).toBe(0);
 expect(cost({...body,side:'a',unexpected:true},'a')).toBe(0);
 expect(layoutSessionRequestCost(origin+'/api/session','POST',JSON.stringify({...body,side:'a',mode:'auto'}),origin,'en','ar','auto','a')).toBe(0);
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
   const separated=await page.evaluate(({encoded,reference})=>{
     window.__aloLayout.seal(0);window.__aloLayout.reset();
     const stale=new WebSocket('wss://blocked.invalid');stale.send(JSON.stringify({setup:{generationConfig:{translationConfig:{targetLanguageCode:'ar'}}}}));
     stale.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({serverContent:{inputTranscription:{text:'wrong old caption'}}})}));
     const fresh=new WebSocket('wss://blocked.invalid');fresh.send(JSON.stringify({setup:{generationConfig:{translationConfig:{targetLanguageCode:'ar'}}}}));
     fresh.send(JSON.stringify({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:encoded}}}));
     fresh.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({serverContent:{inputTranscription:{text:'Where is the private fixture entrance?'}}})}));
     return {previous:window.__aloLayout.summarize(reference,'en','ar',0),current:window.__aloLayout.summarize(reference,'en','ar')};
   },{encoded,reference});
   expect(separated.previous).toMatchObject({inputSocketIds:[1],sourceSocketIds:[1],sourceFirstWord:{observed:'where'}});
   expect(separated.current).toMatchObject({inputSocketIds:[3],sourceSocketIds:[2,3],foreignCaptionSocketIds:[2],sourceFirstWord:{observed:'where'}});
   await page.evaluate(()=>window.__aloLayout.clear());
   await expect(page.evaluate(reference=>window.__aloLayout.summarize(reference,'en','ar',0),reference)).rejects.toThrow('fixture_missing_archive');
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
