import {test,expect,chromium,type Page,type Browser,type BrowserContext} from '@playwright/test';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {acquireTaskLease} from '../../scripts/live-budget';
import {prepareMicrophone} from '../../scripts/live-browser-input.mjs';

type Probe={firstInput:number;lastInput:number;inputFrames:number;sourceAt:number;translationAt:number;playbackAt:number;playbackPeak:number;micRequests:number};
declare global {interface Window {__aloLive:Probe}}
async function observe(page:Page){
  await page.addInitScript(()=>{
    const probe:Probe=window.__aloLive={firstInput:0,lastInput:0,inputFrames:0,sourceAt:0,translationAt:0,playbackAt:0,playbackPeak:0,micRequests:0};
    const microphone=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=constraints=>{probe.micRequests++;return microphone(constraints);};
    const Native=window.AudioWorkletNode;
    window.AudioWorkletNode=class extends Native {
      constructor(context:BaseAudioContext,name:string,options?:AudioWorkletNodeOptions){
        super(context,name,options);
        if(name!=='alo-capture')return;
        this.port.addEventListener('message',event=>{
          const samples=event.data.samples as Float32Array|undefined;
          if(!samples)return;
          let squares=0;for(const sample of samples)squares+=sample*sample;
          if(Math.sqrt(squares/samples.length)>0.001){const now=performance.now();probe.firstInput ||= now;probe.lastInput=now;probe.inputFrames++;}
        });
        this.port.start();
      }
    };
    // The meter reads the real analyser downstream of output gain and only
    // during scheduled playback. Observe it without touching the media graph.
    const sample=()=>{
      const now=performance.now();
      if(document.querySelector('[data-testid="source-a"]')?.textContent?.trim())probe.sourceAt ||= now;
      if(document.querySelector('[data-testid="translation-b"]')?.textContent?.trim())probe.translationAt ||= now;
      for(const meter of document.querySelectorAll<HTMLElement>('.voice-meter[data-side="b"][data-audio-source="playback"]')){
        const level=Number(meter.style.getPropertyValue('--voice-level'));
        if(level>0){probe.playbackAt ||= now;probe.playbackPeak=Math.max(probe.playbackPeak,level);}
      }
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
}

for(const item of [
  {name:'en-ar-hold',source:'en',target:'ar',mode:'hold',file:'en.wav'},
  {name:'ar-en-hold',source:'ar',target:'en',mode:'hold',file:'ar-live.wav'},
  {name:'en-ar-auto',source:'en',target:'ar',mode:'auto',file:'en.wav'},
] as const)test(item.name,async({},info)=>{
  test.skip(!!process.env.ALO_LIVE_CASE&&process.env.ALO_LIVE_CASE!==item.name,'Explicit case selection');
  const lease=acquireTaskLease();let reservation:number|undefined;let step='prepare';let outcome:'finished'|'failed'='failed';let probe:Probe|undefined;
  let browser:Browser|undefined,context:BrowserContext|undefined,page:Page|undefined;
  try{
    const directory=resolve('test-results/live-private');mkdirSync(directory,{recursive:true});
    const wav=resolve(directory,`${item.name}.wav`);prepareMicrophone(resolve('tests/fixtures/speech',item.file),wav);
    browser=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${wav}%noloop`,'--autoplay-policy=no-user-gesture-required']});
    context=await browser.newContext({baseURL:process.env.ALO_LIVE_URL??'http://localhost:3100',permissions:['microphone']});
    page=await context.newPage();
    await observe(page);
    await page.route('**/api/session',async route=>{
      if(reservation!==undefined)throw new Error('live_browser_unexpected_second_mint');
      reservation=lease.reserve(`browser-${item.name}`,2);
      await route.continue();
    });
    step='home';await page.goto('/');
    await page.getByRole('button',{name:'English',exact:true}).click();
    await page.getByLabel('Person A’s language').selectOption(item.source);
    await page.getByLabel('Person B’s language').selectOption(item.target);
    if(item.mode==='auto')await page.getByRole('button',{name:'Auto',exact:true}).click();
    step='access';await page.getByRole('button',{name:'Start conversation',exact:true}).click();
    await page.getByLabel('Passcode',{exact:true}).fill(process.env.TESTER_PASSCODE!);
    await page.getByRole('button',{name:'Continue',exact:true}).click();
    step='consent';await page.getByRole('button',{name:'Agree and start',exact:true}).click();
    step='connect';await expect(page.locator('.conversation')).toHaveAttribute('data-phase',/ready|listening/,{timeout:20000});
    if(item.mode==='hold'){
      const button=page.getByTestId('speaker-a').locator('.hold-button');
      await button.focus();await page.keyboard.down('Space');
    }
    step='microphone';await expect.poll(()=>page!.evaluate(()=>window.__aloLive.inputFrames),{timeout:35000,intervals:[50]}).toBeGreaterThan(5);
    if(item.mode==='hold'){
      await expect.poll(()=>page!.evaluate(()=>performance.now()-window.__aloLive.lastInput),{timeout:10000,intervals:[50]}).toBeGreaterThan(500);
      await page.keyboard.up('Space');
    }
    step='translation';await expect.poll(()=>page!.evaluate(()=>{const p=window.__aloLive;return !!(p.sourceAt&&p.translationAt&&p.playbackAt);}),{timeout:25000,intervals:[50]}).toBe(true);
    probe=await page.evaluate(()=>window.__aloLive);
    expect(probe.playbackPeak>0&&probe.micRequests===1).toBe(true);
    step='end';await page.getByRole('button',{name:'End',exact:true}).click();
    await expect(page.locator('[data-screen="home"]')).toBeVisible();outcome='finished';step='complete';
  }catch{
    // Strip raw Playwright errors before its reporters/artifact machinery see them.
    throw new Error(`live_browser_failed_at_${step}`);
  }finally{
    if(!probe)probe=await page?.evaluate(()=>window.__aloLive).catch(()=>undefined);
    const phase=await page?.evaluate(()=>document.querySelector('.conversation')?.getAttribute('data-phase')??null).catch(()=>null);
    let cleanupFailed=false;
    try{await context?.close();}catch{cleanupFailed=true;}
    try{await browser?.close();}catch{cleanupFailed=true;}
    // Do not free the exclusive budget lease while transport shutdown is uncertain.
    if(browser?.isConnected())throw new Error('live_browser_cleanup_failed');
    if(cleanupFailed){outcome='failed';step='cleanup';}
    if(reservation!==undefined)lease.finish(reservation,outcome);
    const budget=lease.status();lease.release();
    const receipt={case:item.name,at:new Date().toISOString(),origin:process.env.ALO_LIVE_URL??'http://localhost:3100',outcome,step,phase,budget,
      evidence:probe?{sourceCaption:!!probe.sourceAt,translatedCaption:!!probe.translationAt,nonSilentGatedPlayback:probe.playbackPeak>0,inputFrames:probe.inputFrames,micRequests:probe.micRequests,
        sourceCaptionMs:probe.sourceAt&&Math.round(probe.sourceAt-probe.firstInput),translatedCaptionMs:probe.translationAt&&Math.round(probe.translationAt-probe.firstInput),playbackMs:probe.playbackAt&&Math.round(probe.playbackAt-probe.firstInput)}:null};
    mkdirSync('docs/live-browser',{recursive:true});writeFileSync(`docs/live-browser/${item.name}-${Date.now()}.json`,JSON.stringify(receipt,null,2)+'\n');
    info.annotations.push({type:'safe-live-result',description:JSON.stringify(receipt)});
    if(cleanupFailed)throw new Error('live_browser_cleanup_failed');
  }
});
