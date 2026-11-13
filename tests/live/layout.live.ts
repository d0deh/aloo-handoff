import {test,expect,chromium,type Browser,type BrowserContext,type Page} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {acquireTaskLease} from '../../scripts/live-budget';
import {prepareMicrophoneSequence,readSpeechFixture} from '../../scripts/live-browser-input.mjs';
import {liveAppRequest,liveSessionRequestAllowed} from '../../scripts/live-browser-options.mjs';
import {PcmResampler} from '../../src/providers/pcm';
import {installLiveProbe,nativeCleanupComplete,type Probe} from './browser-evidence';
import {compareFirst300ms,compareFirstWord,compareSourceEnvelope} from './pcm-evidence';
import {installLayoutCapture} from './layout-evidence';

const cases=[
 {name:'layout-six-hold',mode:'hold',first:'en',turns:6},
 {name:'layout-six-auto',mode:'auto',first:'en',turns:6},
 {name:'layout-cold-ar-hold',mode:'hold',first:'ar',turns:1},
 {name:'layout-cold-ar-auto',mode:'auto',first:'ar',turns:1},
] as const;

for(const item of cases)test(item.name,async({},info)=>{
 test.skip(process.env.ALO_LIVE_CASE!==item.name,'Explicit LAYOUT case only');
 test.setTimeout(item.turns===6?220000:90000);
 const origin=process.env.ALO_LIVE_URL!,phase=process.env.ALO_LIVE_EVIDENCE!;
 if(origin!=='https://alo-next.d0deh7.workers.dev'||!['layout-before','layout-after','layout-final'].includes(phase))throw Error('live_browser_layout_scope');
 const lease=acquireTaskLease();let reservation:number|undefined,browser:Browser|undefined,context:BrowserContext|undefined,page:Page|undefined;
 let step='prepare',outcome:'finished'|'failed'='failed',mints=0,guardFailure:string|null=null;
 let endCleanup:unknown,referenceCleanup:unknown,failureProbe:Probe|undefined;
 const turns:unknown[]=[];
 const a=item.first,b=a==='en'?'ar':'en';
 const references:Record<string,number[]>={};
 for(const language of ['en','ar']){
   const fixture=readSpeechFixture(`tests/fixtures/speech/${language==='en'?'en.wav':'ar-live.wav'}`);
   references[language]=Array.from(new PcmResampler(16000).process({samples:Float32Array.from(fixture.samples),sampleRate:fixture.rate}));
 }
 try{
   mkdirSync('.live-results/input',{recursive:true});const wav=resolve('.live-results/input',`${item.name}.wav`);
   prepareMicrophoneSequence(Array.from({length:item.turns},(_,index)=>resolve('tests/fixtures/speech',(index%2?b:a)==='en'?'en.wav':'ar-live.wav')),wav);
   browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${wav}%noloop`,'--autoplay-policy=no-user-gesture-required']});
   context=await browser.newContext({baseURL:origin,permissions:['microphone']});
   await context.route('**/*',async route=>{try{await liveAppRequest(route,origin);}catch{guardFailure='app_request_failed';await route.abort().catch(()=>{});}});
   page=await context.newPage();
   await page.addInitScript(installLiveProbe,{firstLanguage:a});
   await page.addInitScript({content:`window.__aloCompareFirst300ms=(${compareFirst300ms.toString()});window.__aloCompareFirstWord=(${compareFirstWord.toString()});window.__aloCompareSourceEnvelope=(${compareSourceEnvelope.toString()});window.__aloPcmResampler=(${PcmResampler.toString()});`});
   await page.addInitScript(installLayoutCapture);
   await page.route('**/api/session',async route=>{
     if(!liveSessionRequestAllowed(route.request().url(),route.request().method(),route.request().postData(),origin,a,b,item.mode)||reservation!==undefined||mints){guardFailure='unexpected_session';await route.abort().catch(()=>{});return;}
     try{reservation=lease.reserve(`layout-${item.name}`,2);mints++;await liveAppRequest(route,origin);}catch{guardFailure='session_request_failed';await route.abort().catch(()=>{});}
   });
   step='home';await page.goto('/');await page.getByRole('button',{name:'English',exact:true}).click();
   await page.getByRole('button',{name:'Person A’s language',exact:true}).click();await page.getByTestId(`language-option-${a}`).click();
   await page.getByRole('button',{name:'Person B’s language',exact:true}).click();await page.getByTestId(`language-option-${b}`).click();
   if(item.mode==='auto')await page.getByRole('button',{name:'Auto',exact:true}).click();
   step='access';await page.getByRole('button',{name:'Start conversation',exact:true}).click();await page.getByLabel('Passcode',{exact:true}).fill(process.env.TESTER_PASSCODE!);
   await page.getByRole('button',{name:'Continue',exact:true}).click();step='consent';await page.getByRole('button',{name:'Agree and start',exact:true}).click();
   step='connect';await expect(page.locator('.conversation')).toHaveAttribute('data-phase',/ready|listening/,{timeout:20000});
   for(let turn=0;turn<item.turns;turn++){
     const side=turn%2?'b':'a',language=(turn%2?b:a) as 'en'|'ar',target=language==='en'?'ar':'en';
     await page.evaluate(({side,language})=>{window.__aloResetLive(side,language);window.__aloLayout.reset();},{side:side as 'a'|'b',language});
     if(item.mode==='hold'){await page.getByTestId(`speaker-${side}`).locator('.hold-button').focus();await page.keyboard.down('Space');}
     step='microphone';await expect.poll(()=>page!.evaluate(()=>window.__aloLive.inputFrames),{timeout:35000,intervals:[50]}).toBeGreaterThan(5);
     if(item.mode==='hold'){
       await expect.poll(()=>page!.evaluate(()=>performance.now()-window.__aloLive.lastInput),{timeout:10000,intervals:[50]}).toBeGreaterThan(500);
       await page.keyboard.up('Space');
     }
     step='translation';await expect.poll(()=>page!.evaluate(()=>!!(window.__aloLive.sourceAt&&window.__aloLive.translationAt&&window.__aloLive.playbackAt)),{timeout:25000,intervals:[50]}).toBe(true);
     let interruption:unknown=null;
     if(item.mode==='hold'&&phase==='layout-before'){
       const observedPhase=await page.locator('.conversation').getAttribute('data-phase');
       await page.getByTestId(`speaker-${side==='a'?'b':'a'}`).locator('.hold-button').focus();
       await page.evaluate(()=>window.__aloLayout.markPress());await page.keyboard.down('Space');await page.waitForTimeout(180);await page.keyboard.up('Space');
       interruption={phaseAtAttempt:observedPhase,...await page.evaluate(()=>window.__aloLayout.interruption())};
     }
     step='ready';await expect.poll(()=>page!.evaluate(()=>window.__aloLive.readyAt??0),{timeout:25000,intervals:[20]}).toBeGreaterThan(0);
     const probe=await page.evaluate(()=>window.__aloLive);
     const onset=await page.evaluate(({reference,language,target})=>window.__aloLayout.summarize(reference,language,target),{reference:references[language],language,target});
     turns.push({turn:turn+1,source:language,target,captureTemperature:turn===0?'cold':'warm',directionTemperature:turn<2?'first-use':'reused',
       sourceCaption:!!probe.sourceAt,translatedCaption:!!probe.translationAt,nonSilentPlayback:probe.playbackPeak>0,inputFrames:probe.inputFrames,
       playbackEndToReadyMs:probe.readyAt&&probe.playbackEndedAt?Math.round(probe.readyAt-probe.playbackEndedAt):null,
       inputEndToReadyMs:probe.readyAt?Math.round(probe.readyAt-probe.lastInput):null,
       completionSignal:!!(probe.generationCompleteAt||probe.turnCompleteAt),onset,interruption});
   }
   step='end';await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('[data-screen="home"]')).toBeVisible();
   await expect.poll(()=>page!.evaluate(()=>window.__aloLiveCleanup()),{timeout:10000}).toMatchObject({closedSockets:2,endedTracks:1,pendingMicrophones:0});
   endCleanup=await page.evaluate(()=>window.__aloLiveCleanup());if(!nativeCleanupComplete(endCleanup as ReturnType<Window['__aloLiveCleanup']>))throw Error('live_browser_cleanup_failed');
   await page.evaluate(()=>window.__aloLayout.clear());referenceCleanup=await page.evaluate(()=>window.__aloLayout.referenceCleanup());
   expect(referenceCleanup).toEqual({tracks:1,ended:1});if(guardFailure)throw Error('live_browser_guard');outcome='finished';step='complete';
 }catch{throw Error(`live_browser_failed_at_${step}`);}
 finally{
   if(outcome==='failed')failureProbe=await page?.evaluate(()=>window.__aloLive).catch(()=>undefined);
   await page?.evaluate(()=>window.__aloLayout.clear()).catch(()=>{});
   await context?.close().catch(()=>{});await browser?.close().catch(()=>{});
   if(browser?.isConnected())throw Error('live_browser_cleanup_failed');
   if(reservation!==undefined)lease.finish(reservation,outcome);const budget=lease.status();lease.release();
   const receipt={case:item.name,at:new Date().toISOString(),origin,evidencePhase:phase,outcome,step,mints,budget,guardFailure,turns,endCleanup,referenceCleanup,
     ...(failureProbe?{failure:{inputFrames:failureProbe.inputFrames,sourceCaption:!!failureProbe.sourceAt,translatedCaption:!!failureProbe.translationAt,nonSilentPlayback:failureProbe.playbackPeak>0,probe:failureProbe}}:{})};
   mkdirSync('docs/live-browser',{recursive:true});writeFileSync(`docs/live-browser/${phase}-${item.name}-${Date.now()}.json`,JSON.stringify(receipt,null,2)+'\n');
   info.annotations.push({type:'safe-live-result',description:JSON.stringify(receipt)});
 }
});
