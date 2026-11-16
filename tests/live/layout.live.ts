import {test,expect,chromium,type Browser,type BrowserContext,type Page} from '@playwright/test';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {acquireTaskLease} from '../../scripts/live-budget';
import {prepareMicrophoneSequence,readSpeechFixture} from '../../scripts/live-browser-input.mjs';
import {liveAppRequest,layoutSessionRequestCost} from '../../scripts/live-browser-options.mjs';
import {PcmResampler} from '../../src/providers/pcm';
import {installLiveProbe,nativeCleanupComplete,type Probe} from './browser-evidence';
import {compareFirst300ms,compareFirstWord,compareSourceEnvelope} from './pcm-evidence';
import {installLayoutCapture} from './layout-evidence';
import {installControlledInput} from './controlled-input';
import {appClippingInterpretation,continueAfterInterruption,layoutPlans,nativeHoldWait,nativeLayoutSequence,plannedTurn,type LayoutLanguage,type LayoutSide} from './layout-plan';

type TurnReceipt={turn:number;source:LayoutLanguage;target:LayoutLanguage;captureTemperature:string;directionTemperature:string;sourceCaption:boolean;translatedCaption:boolean;nonSilentPlayback:boolean;inputFrames:number;playbackEndToReadyMs:number|null;inputEndToReadyMs:number|null;completionSignal:boolean;probe:Probe;voice?:unknown;onset?:unknown;appClipping?:unknown;interruption?:unknown;press?:unknown;timing:{pressToReferenceSpeechMs:number|null;[key:string]:unknown}};

for(const item of layoutPlans)test(item.name,async({},info)=>{
 test.skip(process.env.ALO_LIVE_CASE!==item.name,'Explicit LAYOUT case only');
 test.setTimeout(item.controlled?360000:item.turns===6?220000:125000);
 const origin=process.env.ALO_LIVE_URL!,phase=process.env.ALO_LIVE_EVIDENCE!;
 const voice=item.name==='voice-pair';
 const phaseAllowed=voice?['voice-before','voice-after','voice-saudi'].includes(phase):item.tap?phase==='uncle-final':['layout-before','layout-after','layout-final'].includes(phase);
 if(origin!=='https://alo-next.d0deh7.workers.dev'||!phaseAllowed||item.name==='layout-ten-interrupt'&&phase!=='layout-final')throw Error('live_browser_layout_scope');
 if(phase==='layout-before'&&(item.controlled||item.nearOnset))throw Error('live_browser_layout_scope');
 const lease=acquireTaskLease(),reservations:number[]=[];
 let browser:Browser|undefined,context:BrowserContext|undefined,page:Page|undefined;
 let step='prepare',outcome:'finished'|'failed'='failed',mints=0,credentialUnits=0,ttsRequests=0,guardFailure:string|null=null,fixtureSetupOnTime=true;
 let activeSide:LayoutSide='a',endCleanup:unknown,referenceCleanup:unknown,inputCleanup:unknown,failureProbe:Probe|undefined,failureOnset:unknown,failureAppClipping:unknown,startup:unknown;
 const usedSides=new Set<LayoutSide>(),replacementTurns=new Set<number>();let currentTurn=0;
 const turns:TurnReceipt[]=[],violations:string[]=[];
 const a=item.first,b=a==='en'?'ar':'en';
 const fixtures={en:readSpeechFixture('tests/fixtures/speech/en.wav'),ar:readSpeechFixture('tests/fixtures/speech/ar-live.wav')};
 const references={} as Record<LayoutLanguage,number[]>;
 const fixtureProvenance=(['en','ar'] as const).map(language=>{
   const file=`tests/fixtures/speech/${language==='en'?'en.wav':'ar-live.wav'}`,fixture=fixtures[language];
   references[language]=Array.from(new PcmResampler(16000).process({samples:Float32Array.from(fixture.samples),sampleRate:fixture.rate}));
   return {language,file,sha256:createHash('sha256').update(readFileSync(file)).digest('hex'),sampleRate:fixture.rate};
 });
 const sequence={...nativeLayoutSequence};
 const provenance={input:item.controlled?'controlled-WebAudio-stream':'native-Chromium-fake-microphone',nonLooping:true,physicalDevice:false,
   browserProcessing:item.controlled?'synthetic-stream-bypasses-capture-DSP':'production-echo-cancellation-noise-suppression-auto-gain',
   applicationPath:'normal-getUserMedia-acquisition-capture-gate-worklet-16k-resampler-Gemini-transport',
   processingReference:'continuous-clone-of-same-input-stream-before-application-gate',
   referenceSpeechTiming:'callback-receipt-minus-packet-duration-plus-first-sample-above-0.0005; message-delivery-and-processing-threshold-uncertainty-remain; not-acoustic-onset',
   rawData:'bounded-page-memory-cleared-on-end-and-failure',fixtures:fixtureProvenance,
   cold:'first-utterance-on-new-browser-audio-provider-setup',warm:'subsequent-utterance-in-same-conversation-Hold-reuse-renews-provider-direction',
   ...(item.controlled?{inputGeneratorLeadMs:30,speechStartsAfter:'accepted-press-and-interruption-target-checks'}:{sequence,holdLeadBeforeSampleMs:item.nearOnset?100:null})};
 try{
   const args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required'];
   if(!item.controlled){
     mkdirSync('.live-results/input',{recursive:true});const wav=resolve('.live-results/input',`${item.name}.wav`);
     prepareMicrophoneSequence(Array.from({length:item.turns},(_,index)=>resolve('tests/fixtures/speech',plannedTurn(item,index).language==='en'?'en.wav':'ar-live.wav')),wav,sequence.leadSeconds,sequence.spacingSeconds);
     args.push(`--use-file-for-fake-audio-capture=${wav}%noloop`);
   }
   browser=await chromium.launch({args});context=await browser.newContext({baseURL:origin,permissions:['microphone']});
   await context.route('**/*',async route=>{try{await liveAppRequest(route,origin);}catch{guardFailure='app_request_failed';await route.abort().catch(()=>{});}});
   page=await context.newPage();
   // One script guarantees wrapper order. No raw observations leave browser memory.
   await page.addInitScript({content:`${item.controlled?`(${installControlledInput.toString()})(${JSON.stringify(fixtures)});`:''}
     window.__aloCompareFirst300ms=(${compareFirst300ms.toString()});window.__aloCompareFirstWord=(${compareFirstWord.toString()});window.__aloCompareSourceEnvelope=(${compareSourceEnvelope.toString()});window.__aloPcmResampler=(${PcmResampler.toString()});
     (${installLiveProbe.toString()})({firstLanguage:${JSON.stringify(a)},voice:${voice}});(${installLayoutCapture.toString()})();`});
   await page.route('**/api/session',async route=>{
     const replacement=mints>0;
     const cost=layoutSessionRequestCost(route.request().url(),route.request().method(),route.request().postData(),origin,a,b,item.mode,replacement?activeSide:null);
     const allowed=cost>0&&credentialUnits+cost<=item.unitLimit&&(!replacement||(phase!=='layout-before'&&usedSides.has(activeSide)&&!replacementTurns.has(currentTurn)));
     if(!allowed){guardFailure='unexpected_session';await route.abort().catch(()=>{});return;}
     try{
       const id=replacement?lease.reserveReplacement(`layout-${item.name}-turn-${currentTurn+1}-${activeSide}`):lease.reserve(`layout-${item.name}`,2);
       reservations.push(id);mints++;credentialUnits+=cost;if(replacement)replacementTurns.add(currentTurn);
       await liveAppRequest(route,origin);
     }catch{guardFailure='session_request_failed';await route.abort().catch(()=>{});}
   });
   if(voice) await page.route('**/api/arabic-voice',async route=>{
     const request=route.request();
     if(phase!=='voice-saudi'||currentTurn!==0||ttsRequests>=4||request.url()!==`${origin}/api/arabic-voice`||request.method()!=='POST'){
       guardFailure='unexpected_tts_request';await route.abort();return;
     }
     ttsRequests++;
     // Preserve native streaming and abort behavior. The production browser
     // request rejects redirects, and the route validates origin and credentials.
     await route.continue();
   });
   step='home';await page.goto('/');await page.getByRole('button',{name:'English',exact:true}).click();
   if(phase==='voice-saudi'){
     await page.goto('/debug');
     const saudi=page.getByRole('button',{name:'Saudi',exact:true});
     await saudi.click();await expect(saudi).toHaveAttribute('aria-pressed','true');
     await page.goto('/');
   }
   await page.getByRole('button',{name:'Person A’s language',exact:true}).click();await page.getByTestId(`language-option-${a}`).click();
   await page.getByRole('button',{name:'Person B’s language',exact:true}).click();await page.getByTestId(`language-option-${b}`).click();
   if(item.mode==='auto')await page.getByRole('button',{name:'Auto',exact:true}).click();
   step='access';await page.getByRole('button',{name:'Start conversation',exact:true}).click();await page.getByLabel('Passcode',{exact:true}).fill(process.env.TESTER_PASSCODE!);
   await page.getByRole('button',{name:'Continue',exact:true}).click();step='consent';await page.getByRole('button',{name:'Agree and start',exact:true}).click();
   step='connect';await expect(page.locator('.conversation')).toHaveAttribute('data-phase',/ready|listening/,{timeout:20000});
   let pendingPress:unknown=null,alreadyPressed=false,turnReadyAt=await page.evaluate(()=>performance.now());
   startup=await page.evaluate(readyAt=>({readyAt,microphoneAt:window.__aloLayout.microphoneStartedAt(),microphoneToReadyMs:Math.round(readyAt-window.__aloLayout.microphoneStartedAt())}),turnReadyAt);
   if(item.nearOnset){
     fixtureSetupOnTime=await page.evaluate(({readyAt,lead})=>readyAt<window.__aloLayout.microphoneStartedAt()+lead*1000,{readyAt:turnReadyAt,lead:sequence.leadSeconds});
     if(!fixtureSetupOnTime){step='native_onset_setup_late';throw Error('live_browser_missed_native_onset');}
   }
   const prepareTurn=async(index:number)=>{
     const next=plannedTurn(item,index);currentTurn=index;activeSide=next.side;
     await page!.evaluate(({side,language})=>{window.__aloResetLive(side,language);window.__aloLayout.reset();},{side:next.side,language:next.language});
     return next;
   };
   const press=async(side:LayoutSide,language:LayoutLanguage,interrupting=false)=>{
     const talk=page!.getByTestId(`speaker-${side}`).locator('.hold-button');
     await talk.focus();
     const before=await page!.evaluate(()=>({phase:document.querySelector('.conversation')?.getAttribute('data-phase'),activePlaybackNodes:window.__aloLayout.activePlaybackNodes()}));
     await page!.evaluate(()=>window.__aloLayout.markPress());
     if(item.tap){await talk.click({delay:30});await expect(page!.locator('.mic-state')).toHaveText('Microphone live');}
     else await page!.keyboard.down('Space');
     const after=await page!.evaluate(()=>{
       const currentCaptionsClear=Array.from(document.querySelectorAll('[data-testid^="source-"],[data-testid^="translation-"]')).every(node=>!node.textContent?.trim());
       const listenerHidden=!document.querySelector('.listener-overlay');
       return {...window.__aloLayout.interruption(),currentCaptionsClear,listenerHidden};
     });
     const observation={phaseAtAttempt:before.phase,activePlaybackNodes:before.activePlaybackNodes,...after,input:null as unknown};
     const startInput=()=>item.controlled?page!.evaluate(language=>window.__aloControlledInput.play(language),language):Promise.resolve(null);
     if(interrupting){
       // Retain the failed press before a guard throws; never start its sample.
       turns[turns.length-1].interruption=observation;
       observation.input=await continueAfterInterruption(observation,violations,startInput);
     }else observation.input=await startInput();
     return observation;
   };
   for(let turn=0;turn<item.turns;turn++){
     const {side,language,target,interrupt}=plannedTurn(item,turn);
     if(!alreadyPressed){
       await prepareTurn(turn);
       if(item.mode==='hold'){
         if(item.nearOnset){
           step=`turn_${turn+1}_native_onset`;
           const clock=await page.evaluate(()=>({microphoneAt:window.__aloLayout.microphoneStartedAt(),now:performance.now()}));
           await page.waitForTimeout(nativeHoldWait(clock,turn));
         }
         pendingPress=await press(side,language);
       }
     }
     alreadyPressed=false;
     step=`turn_${turn+1}_microphone`;await expect.poll(()=>page!.evaluate(()=>window.__aloLive.inputFrames),{timeout:35000,intervals:[40]}).toBeGreaterThan(5);
     if(item.tap){
       step=`turn_${turn+1}_automatic_release`;
       await expect(page.locator('.mic-state')).toHaveText('Microphone off',{timeout:9000});
     }else if(item.mode==='hold'){
       await expect.poll(()=>page!.evaluate(()=>performance.now()-window.__aloLive.lastInput),{timeout:10000,intervals:[40]}).toBeGreaterThan(500);
       await page.keyboard.up('Space');
     }
     step=`turn_${turn+1}_translation`;await expect.poll(()=>page!.evaluate(()=>!!(window.__aloLive.sourceAt&&window.__aloLive.translationAt&&window.__aloLive.playbackAt)),{timeout:25000,intervals:[20]}).toBe(true);
     usedSides.add(side);
     let rejectedBefore:unknown=null;
     if(item.mode==='hold'&&phase==='layout-before'){
       const observedPhase=await page.locator('.conversation').getAttribute('data-phase');
       await page.getByTestId(`speaker-${side==='a'?'b':'a'}`).locator('.hold-button').focus();
       await page.evaluate(()=>window.__aloLayout.markPress());await page.keyboard.down('Space');await page.waitForTimeout(180);await page.keyboard.up('Space');
       rejectedBefore={phaseAtAttempt:observedPhase,...await page.evaluate(()=>window.__aloLayout.interruption())};
     }
     if(!interrupt){step=`turn_${turn+1}_ready`;await expect.poll(()=>page!.evaluate(()=>window.__aloLive.readyAt??0),{timeout:25000,intervals:[20]}).toBeGreaterThan(0);}
     else {step=`turn_${turn+1}_active_playback`;await expect.poll(()=>page!.evaluate(()=>window.__aloLayout.activePlaybackNodes()),{timeout:5000,intervals:[10]}).toBeGreaterThan(0);}
     const probe=await page.evaluate(()=>window.__aloLive),timing=await page.evaluate(()=>window.__aloLayout.timing());
     await page.evaluate(id=>window.__aloLayout.seal(id),turn);
     const ready=probe.readyAt&&probe.playbackEndedAt?Math.round(probe.readyAt-probe.playbackEndedAt):null;
     const row:TurnReceipt={turn:turn+1,source:language,target,captureTemperature:turn===0?'cold':'warm',directionTemperature:item.sameDirection?turn===0?'first-use':'reused':turn<2?'first-use':'reused',
       sourceCaption:!!probe.sourceAt,translatedCaption:!!probe.translationAt,nonSilentPlayback:probe.playbackPeak>0,inputFrames:probe.inputFrames,
       playbackEndToReadyMs:interrupt?null:ready,inputEndToReadyMs:probe.readyAt?Math.round(probe.readyAt-probe.lastInput):null,
       completionSignal:!!(probe.generationCompleteAt||probe.turnCompleteAt),probe,press:pendingPress,
       timing:{referenceSpeechAt:timing.referenceSpeechAt,referenceSpeechObservedAt:timing.referenceSpeechObservedAt,referencePacketMs:timing.referencePacketMs,
         readyToReferenceSpeechMs:turnReadyAt&&timing.referenceSpeechAt?Math.round(timing.referenceSpeechAt-turnReadyAt):null,readyToCapturedSpeechMs:turnReadyAt&&probe.firstInput?Math.round(probe.firstInput-turnReadyAt):null,
         pressToReferenceSpeechMs:timing.pressedAt&&timing.referenceSpeechAt?Math.round(timing.referenceSpeechAt-timing.pressedAt):null,pressToCapturedSpeechMs:timing.pressedAt&&probe.firstInput?Math.round(probe.firstInput-timing.pressedAt):null},
       ...(rejectedBefore?{interruption:rejectedBefore}:{})};
     if(voice){
       row.voice=await page.evaluate(()=>window.__aloVoiceResult());
       if(phase==='voice-saudi'&&target==='ar'&&!(row.voice as {ttsAt?:number}).ttsAt)violations.push('missing_tts_audio');
     }
     turns.push(row);
     if(!interrupt&&item.mode==='hold'&&phase!=='layout-before'&&(ready===null||ready>1000))violations.push(`turn_${turn+1}_ready_over_1000ms`);
     if(interrupt){
       step=`turn_${turn+1}_interrupt`;const next=await prepareTurn(turn+1);pendingPress=await press(next.side,next.language,true);row.interruption=pendingPress;alreadyPressed=true;turnReadyAt=0;
     }else {pendingPress=null;turnReadyAt=probe.readyAt??await page.evaluate(()=>performance.now());}
   }
   // Correlation work runs after pacing is observed, never delaying an interruption.
   step='onset_summaries';const sentSocketIds=new Set<number>();for(let index=0;index<turns.length;index++){
     const row=turns[index];row.onset=await page.evaluate(({reference,language,target,id})=>window.__aloLayout.summarize(reference,language,target,id),{reference:references[row.source],language:row.source,target:row.target,id:index});
     row.appClipping=appClippingInterpretation((row.onset as {processedReference:{status:string}}).processedReference.status,row.timing.pressToReferenceSpeechMs,item.nearOnset&&item.mode==='hold');
     if(item.nearOnset&&item.mode==='hold'&&(row.timing.pressToReferenceSpeechMs===null||row.timing.pressToReferenceSpeechMs<=0))violations.push(`turn_${index+1}_late_or_unmeasured_fixture_press`);
     if(item.mode==='hold'&&phase!=='layout-before'){
       const inputSocketIds=(row.onset as {inputSocketIds:number[]}).inputSocketIds;
       if(inputSocketIds.length!==1||inputSocketIds.some(id=>sentSocketIds.has(id)))violations.push(`turn_${index+1}_direction_socket_not_fresh`);
       inputSocketIds.forEach(id=>sentSocketIds.add(id));
     }
   }
   step='end';await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('[data-screen="home"]')).toBeVisible();
   await expect.poll(()=>page!.evaluate(()=>window.__aloLiveCleanup()),{timeout:10000}).toMatchObject({pendingMicrophones:0});
   await expect.poll(()=>page!.evaluate(()=>{const value=window.__aloLiveCleanup();return value.sockets===value.closedSockets&&value.tracks===value.endedTracks;}),{timeout:10000}).toBe(true);
   endCleanup=await page.evaluate(()=>window.__aloLiveCleanup());if(!nativeCleanupComplete(endCleanup as ReturnType<Window['__aloLiveCleanup']>))throw Error('live_browser_cleanup_failed');
   expect(endCleanup).toMatchObject({sockets:credentialUnits,tracks:1});
   await page.evaluate(async()=>{window.__aloLayout.clear();await window.__aloControlledInput?.close();});
   referenceCleanup=await page.evaluate(()=>window.__aloLayout.referenceCleanup());expect(referenceCleanup).toEqual({tracks:1,ended:1});
   if(item.controlled){inputCleanup=await page.evaluate(()=>window.__aloControlledInput.cleanup());expect(inputCleanup).toEqual({tracks:1,endedTracks:1,contexts:1,closedContexts:1,activeSources:0});}
   if(guardFailure)throw Error('live_browser_guard');
   step='targets';if(violations.length)throw Error('live_browser_target_unmet');outcome='finished';step='complete';
 }catch{throw Error(`live_browser_failed_at_${step}`);}
 finally{
   let failureVoice:unknown;
   if(outcome==='failed'){
     failureProbe=await page?.evaluate(()=>window.__aloLive).catch(()=>undefined);
     if(voice)failureVoice=await page?.evaluate(()=>window.__aloVoiceResult()).catch(()=>undefined);
     const current=plannedTurn(item,currentTurn);failureOnset=await page?.evaluate(({reference,language,target})=>window.__aloLayout.summarize(reference,language,target),{reference:references[current.language],language:current.language,target:current.target}).catch(()=>undefined);
     const timing=await page?.evaluate(()=>window.__aloLayout.timing()).catch(()=>undefined);
     if(failureOnset)failureAppClipping=appClippingInterpretation((failureOnset as {processedReference:{status:string}}).processedReference.status,timing?.pressedAt&&timing.referenceSpeechAt?timing.referenceSpeechAt-timing.pressedAt:null,item.nearOnset&&item.mode==='hold',fixtureSetupOnTime);
   }
   // A failed turn still retains safe comparison fields for already sealed turns.
   if(outcome==='failed')for(let index=0;index<turns.length;index++)if(!turns[index].onset){const row=turns[index];row.onset=await page?.evaluate(({reference,language,target,id})=>window.__aloLayout.summarize(reference,language,target,id),{reference:references[row.source],language:row.source,target:row.target,id:index}).catch(()=>undefined);
     if(row.onset)row.appClipping=appClippingInterpretation((row.onset as {processedReference:{status:string}}).processedReference.status,row.timing.pressToReferenceSpeechMs,item.nearOnset&&item.mode==='hold');}
   await page?.evaluate(async()=>{window.__aloLayout?.clear();await window.__aloControlledInput?.close();}).catch(()=>{});
   await context?.close().catch(()=>{});await browser?.close().catch(()=>{});
   if(browser?.isConnected())throw Error('live_browser_cleanup_failed');
   for(const id of reservations)lease.finish(id,outcome);const budget=lease.status();lease.release();
   const receipt={case:item.name,at:new Date().toISOString(),origin,evidencePhase:phase,outcome,step,mints,credentialUnits,budget,guardFailure,provenance,startup,fixtureSetupOnTime,violations,turns,endCleanup,referenceCleanup,inputCleanup,
     ...(voice?{ttsRequests}:{}),
     ...(voice&&outcome==='failed'?{failureVoice}:{}),
     ...(item.tap?{gesture:'30ms pointer tap; microphone off observed without another gesture before checking each translation'}:{}),
     ...(failureProbe?{failure:{turn:currentTurn+1,inputFrames:failureProbe.inputFrames,sourceCaption:!!failureProbe.sourceAt,translatedCaption:!!failureProbe.translationAt,nonSilentPlayback:failureProbe.playbackPeak>0,probe:failureProbe,onset:failureOnset,appClipping:failureAppClipping}}:{})};
   const receiptDirectory=process.env.TRACK_EVIDENCE==='1'?'docs/live-browser':'.live-results/live-browser';
   mkdirSync(receiptDirectory,{recursive:true});writeFileSync(`${receiptDirectory}/${phase}-${item.name}-${Date.now()}.json`,JSON.stringify(receipt,null,2)+'\n');
   info.annotations.push({type:'safe-live-result',description:JSON.stringify(receipt)});
 }
});
