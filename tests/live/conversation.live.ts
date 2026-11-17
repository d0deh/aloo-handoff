import {test,expect,chromium,devices,type Page,type Browser,type BrowserContext,type CDPSession} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {qaEvidencePath} from '../../scripts/evidence-paths.mjs';
import {acquireTaskLease} from '../../scripts/live-budget';
import {prepareMicrophone,prepareMicrophoneSequence} from '../../scripts/live-browser-input.mjs';
import {liveSessionRequestAllowed,liveAppRequest} from '../../scripts/live-browser-options.mjs';
import {installLiveProbe,nativeCleanupComplete,playbackAfterInputMs,safeScreenshot,type Probe,type NativeCleanup} from './browser-evidence';

const trackEvidence=process.env.TRACK_EVIDENCE==='1';
const receiptDirectory=trackEvidence?'docs/live-browser':'.live-results/live-browser';

const cases=[
  {name:'en-ar-hold',source:'en',target:'ar',mode:'hold',file:'en.wav',device:null},
  {name:'ar-en-hold',source:'ar',target:'en',mode:'hold',file:'ar-live.wav',device:null},
  {name:'en-ar-auto',source:'en',target:'ar',mode:'auto',file:'en.wav',device:null},
  {name:'en-ar-six',source:'en',target:'ar',mode:'hold',file:'en.wav',device:null},
  {name:'en-ar-iphone',source:'en',target:'ar',mode:'hold',file:'en.wav',device:'iphone'},
  {name:'ar-en-android',source:'ar',target:'en',mode:'hold',file:'ar-live.wav',device:'android'},
] as const;

for(const item of cases)test(item.name,async({},info)=>{
  const selected=process.env.ALO_LIVE_CASE;
  // Existing unqualified runs keep their three-case cost; phones require opt-in.
  test.skip(selected?selected!==item.name:!!item.device||item.name==='en-ar-six','Explicit case selection');
  if(item.name==='en-ar-six')test.setTimeout(210000);
  const evidence=process.env.ALO_LIVE_EVIDENCE??'';
  if(item.device&&!['before-design','after-design'].includes(evidence))throw new Error('live_browser_evidence_required');
  // V1 records the same turn-end evidence as FIX, with a chosen Gemini ending.
  const detailed=evidence.startsWith('fix-')||evidence.startsWith('v1-');
  const lease=acquireTaskLease();
  let reservation:number|undefined,step='prepare',outcome:'finished'|'failed'='failed',probe:Probe|undefined;
  let browser:Browser|undefined,context:BrowserContext|undefined,page:Page|undefined,touch:CDPSession|undefined;
  let permittedMints=1,mints=0,pauseCleanup:NativeCleanup|undefined,endCleanup:NativeCleanup|undefined;
  let guardFailure:'unexpected_session'|'unexpected_mint'|'session_request_failed'|'app_request_failed'|null=null;
  const turnEvidence:{side:string;firstWordPresent:boolean|null;playbackEndToReadyMs:number|null;inputFrames:number;sourceCaption:boolean;translatedCaption:boolean;nonSilentGatedPlayback:boolean}[]=[];
  const phone=item.device?devices[item.device==='iphone'?'iPhone 13 Mini':'Pixel 7']:undefined;
  const viewport=item.device==='iphone'?{width:375,height:812}:phone?.viewport;
  const labels=item.device?{start:'ابدأ المحادثة',passcode:'رمز الدخول',continue:'دخول',agree:'أوافق وأبدأ',a:'لغة الشخص الأول',b:'لغة الشخص الثاني',install:'تثبيت التطبيق',cancel:'ليس الآن',pause:'إيقاف مؤقت',resume:'متابعة',end:'إنهاء'}:
    {start:'Start conversation',passcode:'Passcode',continue:'Continue',agree:'Agree and start',a:'Person A’s language',b:'Person B’s language',install:'Install app',cancel:'Not now',pause:'Pause',resume:'Resume',end:'End'};
  const shots:string[]=[];
  const shot=async(name:string,conversation=false)=>{
    if(!item.device)return;
    const directory=resolve(qaEvidencePath('deployed',trackEvidence),evidence,item.device);mkdirSync(directory,{recursive:true});
    await page!.evaluate(async()=>{await document.fonts.ready;});
    await safeScreenshot(page!,resolve(directory,`${name}.png`),!conversation);shots.push(name);
  };
  const closed=async(minimumSockets:number,minimumTracks:number)=>{
    await expect.poll(async()=>nativeCleanupComplete(await page!.evaluate(()=>window.__aloLiveCleanup()),minimumSockets,minimumTracks),{timeout:10000,intervals:[50]}).toBe(true);
    return page!.evaluate(()=>window.__aloLiveCleanup());
  };
  try{
    const directory=resolve('.live-results/input');mkdirSync(directory,{recursive:true});
    const wav=resolve(directory,`${item.name}.wav`);
    if(item.name==='en-ar-six')prepareMicrophoneSequence(Array.from({length:6},(_,index)=>resolve('tests/fixtures/speech',index%2?'ar-live.wav':'en.wav')),wav);
    else prepareMicrophone(resolve('tests/fixtures/speech',item.file),wav);
    browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${wav}%noloop`,'--autoplay-policy=no-user-gesture-required']});
    const origin=process.env.ALO_LIVE_URL??'http://localhost:3100';
    context=await browser.newContext({baseURL:origin,permissions:['microphone'],
      ...(phone?{viewport,userAgent:phone.userAgent,deviceScaleFactor:phone.deviceScaleFactor,isMobile:true,hasTouch:true}:{})});
    // Keep passcodes and redirected requests on the explicitly selected app.
    await context.route('**/*',async route=>{
      try{await liveAppRequest(route,origin);}
      catch{guardFailure='app_request_failed';await route.abort().catch(()=>{});}
    });
    page=await context.newPage();await page.addInitScript(installLiveProbe,{manualInstall:!!item.device,firstLanguage:item.source});
    if(evidence.startsWith('v1-'))await page.addInitScript(tail=>localStorage.setItem('alo.tuning.v1',JSON.stringify({geminiTail:tail})),evidence==='v1-adaptive'?'adaptive':'fixed');
    await page.route('**/api/session',async route=>{
      if(!liveSessionRequestAllowed(route.request().url(),route.request().method(),route.request().postData(),origin,item.source,item.target,item.mode)){guardFailure='unexpected_session';await route.abort().catch(()=>{});return;}
      if(reservation!==undefined||mints>=permittedMints){guardFailure='unexpected_mint';await route.abort().catch(()=>{});return;}
      try{reservation=lease.reserve(`browser-${item.name}-${mints+1}`,2);mints++;await liveAppRequest(route,origin);}
      catch{guardFailure='session_request_failed';await route.abort().catch(()=>{});}
    });
    step='home';await page.goto('/');
    if(!item.device)await page.getByRole('button',{name:'English',exact:true}).click();
    await expect(page.getByRole('button',{name:labels.start,exact:true})).toBeEnabled();await shot('01-open');
    if(evidence==='redesign'||detailed){
      await page.getByRole('button',{name:labels.a,exact:true}).click();await page.getByTestId(`language-option-${item.source}`).click();
      await page.getByRole('button',{name:labels.b,exact:true}).click();await page.getByTestId(`language-option-${item.target}`).click();
    }else{await page.getByLabel(labels.a).selectOption(item.source);await page.getByLabel(labels.b).selectOption(item.target);}
    if(item.device){
      step='install';await page.getByRole('button',{name:labels.install,exact:true}).click();
      await expect(page.locator('.install-instructions')).toBeVisible();await shot('02-install-instructions');
      await page.getByRole('button',{name:labels.cancel,exact:true}).click();await expect(page.locator('.install-instructions')).toHaveCount(0);await shot('03-install-dismissed');
    }
    if(item.mode==='auto')await page.getByRole('button',{name:'Auto',exact:true}).click();
    step='access';await page.getByRole('button',{name:labels.start,exact:true}).click();
    const passcode=page.getByLabel(labels.passcode,{exact:true});await expect(passcode).toHaveValue('');await shot('04-passcode-empty');
    await passcode.fill(process.env.TESTER_PASSCODE!);await page.getByRole('button',{name:labels.continue,exact:true}).click();
    step='consent';await expect(page.getByRole('dialog').getByRole('button',{name:labels.agree,exact:true})).toBeVisible();await shot('05-consent');
    await page.getByRole('button',{name:labels.agree,exact:true}).click();
    step='connect';await expect(page.locator('.conversation')).toHaveAttribute('data-phase',/ready|listening/,{timeout:20000});
    await expect(page.getByTestId('speaker-a')).toHaveAttribute('lang',item.source);await expect(page.getByTestId('speaker-b')).toHaveAttribute('lang',item.target);
    await shot('06-microphone-simulated',true);
    if(item.mode==='hold'){
      const button=page.getByTestId('speaker-a').locator('.hold-button');
      if(item.device){
        const box=await button.boundingBox();if(!box)throw new Error('live_browser_missing_hold_control');
        touch=await context.newCDPSession(page);
        await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:1}]});
      }else{await button.focus();await page.keyboard.down('Space');}
    }
    step='microphone';await expect.poll(()=>page!.evaluate(()=>window.__aloLive.inputFrames),{timeout:35000,intervals:[50]}).toBeGreaterThan(5);
    await shot('07-listening',true);
    if(item.mode==='hold'){
      await expect.poll(()=>page!.evaluate(()=>performance.now()-window.__aloLive.lastInput),{timeout:10000,intervals:[50]}).toBeGreaterThan(500);
      if(touch){await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await touch.detach();touch=undefined;}
      else await page.keyboard.up('Space');
    }
    step='translation';await expect.poll(()=>page!.evaluate(()=>{const p=window.__aloLive;return !!(p.sourceAt&&p.translationAt&&p.playbackAt);}),{timeout:25000,intervals:[50]}).toBe(true);
    probe=await page.evaluate(()=>window.__aloLive);expect(probe.playbackPeak>0&&probe.micRequests===1).toBe(true);await shot('08-translation',true);
    if(detailed){
      step='ready';await expect.poll(()=>page!.evaluate(()=>window.__aloLive.readyAt??0),{timeout:20000,intervals:[20]}).toBeGreaterThan(0);
      probe=await page.evaluate(()=>window.__aloLive);
    }
    if(item.name==='en-ar-six'){
      const retain=(side:string,value:Probe)=>turnEvidence.push({side,firstWordPresent:value.firstWordPresent??null,playbackEndToReadyMs:value.readyAt&&value.playbackEndedAt?Math.round(value.readyAt-value.playbackEndedAt):null,inputFrames:value.inputFrames,sourceCaption:!!value.sourceAt,translatedCaption:!!value.translationAt,nonSilentGatedPlayback:value.playbackPeak>0});
      retain('a',probe);
      for(let turn=1;turn<6;turn++){
        const side=turn%2?'b':'a';
        await page.evaluate(({side,language})=>window.__aloResetLive(side,language),{side:side as 'a'|'b',language:turn%2?'ar':'en'});
        await page.getByTestId(`speaker-${side}`).locator('.hold-button').focus();await page.keyboard.down('Space');
        step='microphone';await expect.poll(()=>page!.evaluate(()=>window.__aloLive.inputFrames),{timeout:30000,intervals:[50]}).toBeGreaterThan(5);
        await expect.poll(()=>page!.evaluate(()=>performance.now()-window.__aloLive.lastInput),{timeout:10000,intervals:[50]}).toBeGreaterThan(500);
        await page.keyboard.up('Space');
        step='translation';await expect.poll(()=>page!.evaluate(()=>!!(window.__aloLive.sourceAt&&window.__aloLive.translationAt&&window.__aloLive.playbackAt)),{timeout:20000,intervals:[50]}).toBe(true);
        step='ready';await expect.poll(()=>page!.evaluate(()=>window.__aloLive.readyAt??0),{timeout:20000,intervals:[20]}).toBeGreaterThan(0);
        probe=await page.evaluate(()=>window.__aloLive);retain(side,probe);
      }
    }
    if(item.device){
      step='pause';await page.getByRole('button',{name:labels.pause,exact:true}).click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
      pauseCleanup=await closed(2,1);await shot('09-paused',true);
      if(reservation===undefined)throw new Error('live_browser_missing_reservation');
      lease.finish(reservation,'finished');reservation=undefined;
      // No second reservation is allowed until native sockets/tracks are closed.
      permittedMints=2;step='resume';await page.getByRole('button',{name:labels.resume,exact:true}).click();
      await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready',{timeout:20000});
      expect(await page.evaluate(()=>window.__aloLive.micRequests)).toBe(2);expect(mints).toBe(2);await shot('10-resumed',true);
    }
    step='end';await page.getByRole('button',{name:labels.end,exact:true}).click();await expect(page.locator('[data-screen="home"]')).toBeVisible();
    endCleanup=await closed(item.device?4:2,item.device?2:1);await shot('11-ended');
    probe=await page.evaluate(()=>window.__aloLive);if(guardFailure)throw new Error('live_browser_request_guard');outcome='finished';step='complete';
  }catch{
    throw new Error(`live_browser_failed_at_${step}`);
  }finally{
    if(outcome==='failed'||!probe)probe=await page?.evaluate(()=>window.__aloLive).catch(()=>probe);
    const phase=await page?.evaluate(()=>document.querySelector('.conversation')?.getAttribute('data-phase')??null).catch(()=>null);
    let cleanupFailed=false;
    try{await context?.close();}catch{cleanupFailed=true;}
    try{await browser?.close();}catch{cleanupFailed=true;}
    if(browser?.isConnected())throw new Error('live_browser_cleanup_failed');
    if(cleanupFailed){outcome='failed';step='cleanup';}
    if(reservation!==undefined)lease.finish(reservation,outcome);
    const budget=lease.status();lease.release();
    const receipt={case:item.name,at:new Date().toISOString(),origin:process.env.ALO_LIVE_URL??'http://localhost:3100',outcome,step,phase,budget,mints,guardFailure,evidencePhase:evidence||null,...(turnEvidence.length?{turns:turnEvidence}:{}),
      ...(item.device?{emulation:{engine:'Chromium',device:item.device,viewport,touch:true,userAgent:phone!.userAgent,physicalPhone:false,microphone:'committed WAV fake device; permission automatically granted',install:'manual app instructions; browser install sheet not exercised'},screenshots:shots,pauseCleanup}:{}),endCleanup,
      evidence:probe?{sourceCaption:!!probe.sourceAt,translatedCaption:!!probe.translationAt,nonSilentGatedPlayback:probe.playbackPeak>0,inputFrames:probe.inputFrames,micRequests:probe.micRequests,
        ...(detailed?{sourceCodesByTarget:probe.sourceCodesByTarget??{},renderedSourceAnySide:probe.renderedSourceAnySide??false,renderedTranslationAnySide:probe.renderedTranslationAnySide??false,recoveryAction:probe.recoveryAction??null,
          lastNonzeroWireAfterInputMs:probe.lastNonzeroWireAt?Math.round(probe.lastNonzeroWireAt-probe.lastInput):null,lastWireSourceAfterInputMs:probe.lastWireSourceAt?Math.round(probe.lastWireSourceAt-probe.lastInput):null,lastWireTranslationAfterInputMs:probe.lastWireTranslationAt?Math.round(probe.lastWireTranslationAt-probe.lastInput):null,
          playbackNodesStarted:probe.playbackNodesStarted??0,playbackNodesEnded:probe.playbackNodesEnded??0,scheduledPlaybackSeconds:probe.scheduledPlaybackSeconds??0,maximumPlaybackQueueMs:probe.maximumPlaybackQueueMs??0}:{}),
        ...(detailed?{firstWordPresent:probe.firstWordPresent??null,wireSource:!!probe.wireSource,wireTranslation:!!probe.wireTranslation,sourceLanguageCodes:probe.sourceLanguageCodes??[],wireAudioSeconds:probe.wireAudioSeconds??0,wireNonzeroSeconds:probe.wireNonzeroSeconds??0,playbackEndToReadyMs:probe.readyAt&&probe.playbackEndedAt?Math.round(probe.readyAt-probe.playbackEndedAt):null,playbackEndAfterInputMs:probe.playbackEndedAt?Math.round(probe.playbackEndedAt-probe.lastInput):null,readyAfterInputMs:probe.readyAt?Math.round(probe.readyAt-probe.lastInput):null,audibleEndToReadyMs:probe.readyAt&&probe.lastAudibleAt?Math.round(probe.readyAt-probe.lastAudibleAt):null,lastWireAudioAfterInputMs:probe.lastWireAudioAt?Math.round(probe.lastWireAudioAt-probe.lastInput):null,generationCompleteAfterInputMs:probe.generationCompleteAt?Math.round(probe.generationCompleteAt-probe.lastInput):null,turnCompleteAfterInputMs:probe.turnCompleteAt?Math.round(probe.turnCompleteAt-probe.lastInput):null}:{}),
        sourceCaptionMs:probe.sourceAt&&Math.round(probe.sourceAt-probe.firstInput),translatedCaptionMs:probe.translationAt&&Math.round(probe.translationAt-probe.firstInput),playbackMs:probe.playbackAt&&Math.round(probe.playbackAt-probe.firstInput),playbackAfterLastInputMs:playbackAfterInputMs(probe),...(evidence.startsWith('v1-')?{translationUpdates:probe.translationUpdates??null}:{})}:null};
    mkdirSync(receiptDirectory,{recursive:true});writeFileSync(`${receiptDirectory}/${evidence?evidence+'-':''}${item.name}-${Date.now()}.json`,JSON.stringify(receipt,null,2)+'\n');
    info.annotations.push({type:'safe-live-result',description:JSON.stringify(receipt)});
    if(cleanupFailed)throw new Error('live_browser_cleanup_failed');
  }
});
