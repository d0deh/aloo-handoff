import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdir,open,readFile,unlink,writeFile} from 'node:fs/promises';
import {test,expect,type Page} from './browser-fixtures';
import {installFixture} from './conversation-fixture';
import {runConversationMatrix} from './redesign-conversation-matrix';
import {runAutoMatrix} from './self-review-auto-matrix';
import {runLayoutStates,runLayoutAutoStates,layoutHoldStates,uprightStates,layoutAutoStates} from './layout-review-states';
import {languages} from '../src/providers/languages';
import type {Language} from '../src/providers/types';
import type {UtteranceMetric} from '../src/core/metrics';
import {qaEvidencePath} from '../scripts/evidence-paths.mjs';

// UPDATE_REDESIGN=1 runs all 64 combinations and writes screenshot evidence.
// Normal E2E runs four representatives; neither mode contacts a provider.
const layoutReview=['before','after'].includes(process.env.LAYOUT_REVIEW??'')?process.env.LAYOUT_REVIEW:undefined;
const selfReview=['before','after'].includes(process.env.SELF_REVIEW??'')?process.env.SELF_REVIEW:undefined;
if(layoutReview&&selfReview!==layoutReview)throw new Error('Use playwright.layout-review.config.ts for LAYOUT_REVIEW captures');
const update=!!selfReview||process.env.UPDATE_REDESIGN==='1';
const runId=selfReview?process.env.SELF_REVIEW_RUN_ID??`self-review-${selfReview}`:process.env.REDESIGN_RUN_ID??'representative';
const evidenceRoot=qaEvidencePath(layoutReview?`layout-review-${layoutReview}`:selfReview?`self-review-${selfReview}`:'redesign',process.env.TRACK_EVIDENCE==='1');
const autoReview=!!selfReview&&process.env.SELF_REVIEW_AUTO==='1';
const directory=`${evidenceRoot}/${autoReview?'matrix-auto':'matrix'}`;
const viewports=[{width:320,height:568},{width:375,height:812},{width:844,height:390},...(selfReview&&!layoutReview?[]:[{width:1280,height:800}])];
const pairs:{a:Language;b:Language}[]=selfReview?[{a:'ar',b:'en'}]:[{a:'ar',b:'en'},{a:'en',b:'ar'},{a:'ur',b:'en'},{a:'zh',b:'ar'}];
type Locale='ar'|'en';
export type MatrixCase={layout:'upright'|'face-to-face';locale:Locale;theme:'dark'|'light';pair:{a:Language;b:Language};viewport:{width:number;height:number};key:string};
export type MatrixHarness={
  page:Page;
  fixture:Awaited<ReturnType<typeof installFixture>>;
  options:MatrixCase;
  capture:(state:string,options?:{fullPage?:boolean;switchLocale?:boolean;layout?:MatrixCase['layout']})=>Promise<void>;
  switchLocale:(locale:Locale)=>Promise<void>;
  setAccess:(allowed:boolean)=>void;
};
const combinations:MatrixCase[]=[];
const layouts:MatrixCase['layout'][]=layoutReview?['upright','face-to-face']:['face-to-face'];
for(const locale of ['ar','en'] as const)for(const pair of pairs)for(const viewport of viewports)for(const theme of ['dark','light'] as const)for(const layout of layouts){
  combinations.push({layout,locale,pair,viewport,theme,key:`${layoutReview?`${layout}-`:''}${locale}-${pair.a}-${pair.b}-${viewport.width}x${viewport.height}-${theme}`});
}
const selected=update?combinations:[combinations[0],combinations[43],combinations[20],combinations[63]];
const captures:Record<string,unknown>[]=[];
const shellStates=['home','language-picker-a','language-picker-b','theme-picker','passcode','passcode-invalid','access-limit','consent','install','provider-unavailable','debug-empty','debug-populated','privacy','terms','not-found','offline-app','offline-static','in-app-browser','page-error'];
const holdStates=['idle','listening-a','waiting','playing-b','paused','listening-b','long-captions','empty-turn','speaking-limit','idle-pause','no-signal','connection-error','mic-denied','rate-limit','daily-limit','provider-error'].map(state=>`conversation-${state}`);
const plannedStates=(options:MatrixCase)=>autoReview?layoutAutoStates.map(state=>`auto-${state}`):[...shellStates,...holdStates,...layoutHoldStates.map(state=>`layout-${state}`),...(options.layout==='upright'?uprightStates.map(state=>`layout-${state}`):[])];
const plannedCount=(options:MatrixCase)=>plannedStates(options).reduce((total,state)=>total+(state==='offline-static'?1:2),0);
test.describe.configure({mode:'parallel'});
test.beforeEach(async({page})=>{if(!layoutReview)await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));});
const direction=(language:string)=>['ar','ur'].includes(language)?'rtl':'ltr';

async function changeLocale(page:Page,locale:Locale){
  // The documented fixture path for surfaces without a visible switch: this is
  // the same storage, document attributes and event used by useLocale().
  await page.evaluate(locale=>{
    localStorage.setItem('alo.locale',locale);
    document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';
    window.dispatchEvent(new CustomEvent('alo-locale',{detail:locale}));
  },locale);
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  await expect(page.locator('main:visible').first()).toHaveAttribute('dir',direction(locale));
}

async function measure(page:Page){
  return page.evaluate(()=>{
    const root=document.querySelector('dialog:modal')??document;
    const visible=(element:Element)=>{
      const box=element.getBoundingClientRect();
      return box.width>0&&box.height>0&&!element.closest('[hidden],[inert],[aria-hidden=true],.sr-only')&&getComputedStyle(element).visibility!=='hidden';
    };
    const controls=Array.from(root.querySelectorAll<HTMLElement>('button,a[href],input,select,summary,.auto-indicator')).filter(visible).map(element=>{
      const box=element.getBoundingClientRect();
      return {tag:element.tagName,testId:element.dataset.testid??null,className:element.className,x:box.x,y:box.y,width:box.width,height:box.height};
    });
    const overlaps:{a:number;b:number}[]=[];
    for(let a=0;a<controls.length;a++)for(let b=a+1;b<controls.length;b++){
      const left=controls[a],right=controls[b];
      const w=Math.min(left.x+left.width,right.x+right.width)-Math.max(left.x,right.x);
      const h=Math.min(left.y+left.height,right.y+right.height)-Math.max(left.y,right.y);
      const seam=(left.className==='swap-button'&&right.className==='language-tile')||(right.className==='swap-button'&&left.className==='language-tile');
      if(w>1&&h>1&&!seam)overlaps.push({a,b});
    }
    const swap=root.querySelector<HTMLElement>('.swap-button');
    const tiles=Array.from(root.querySelectorAll<HTMLElement>('.language-tile')).filter(visible);
    let seam=null;
    if(swap&&visible(swap)&&tiles.length===2){
      const box=swap.getBoundingClientRect(),a=tiles[0].getBoundingClientRect(),b=tiles[1].getBoundingClientRect();
      const textOverlaps=Array.from(root.querySelectorAll('.language-native,.language-interface')).some(element=>{
        const range=document.createRange();range.selectNodeContents(element);
        return Array.from(range.getClientRects()).some(text=>Math.min(box.right,text.right)-Math.max(box.left,text.left)>1&&Math.min(box.bottom,text.bottom)-Math.max(box.top,text.top)>1);
      });
      seam={centerXError:Math.abs(box.x+box.width/2-(Math.min(a.left,b.left)+Math.max(a.right,b.right))/2),centerYError:Math.abs(box.y+box.height/2-(Math.min(a.top,b.top)+Math.max(a.bottom,b.bottom))/2),textOverlaps,centerHitsSwap:document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)?.closest('button')===swap};
    }
    const captionAreas=Array.from(root.querySelectorAll<HTMLElement>('.caption-scroll')).filter(visible).map(element=>{
      const box=element.getBoundingClientRect();
      const lineHeights=Array.from(element.querySelectorAll<HTMLElement>('.caption-main,.caption-source')).filter(caption=>caption.textContent?.trim()).map(caption=>parseFloat(getComputedStyle(caption).lineHeight));
      return {x:box.x,y:box.y,width:box.width,height:box.height,clientHeight:element.clientHeight,minimumLineHeight:lineHeights.length?Math.max(...lineHeights):0,scrollable:element.scrollHeight>element.clientHeight};
    });
    const captionOverlaps=captionAreas.flatMap((caption,index)=>controls.flatMap((control,controlIndex)=>{
      const w=Math.min(caption.x+caption.width,control.x+control.width)-Math.max(caption.x,control.x);
      const h=Math.min(caption.y+caption.height,control.y+control.height)-Math.max(caption.y,control.y);
      return w>1&&h>1?[{caption:index,control:controlIndex}]:[];
    }));
    const clipped=Array.from(root.querySelectorAll<HTMLElement>('h1,h2,h3,p,dt,dd,label')).filter(visible).filter(element=>{
      const style=getComputedStyle(element);
      return style.overflowX==='hidden'&&element.scrollWidth>element.clientWidth+1||style.overflowY==='hidden'&&element.scrollHeight>element.clientHeight+1;
    }).map(element=>({tag:element.tagName,className:element.className}));
    const modal=document.querySelector('dialog:modal')?.getBoundingClientRect();
    return {documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,documentHeight:document.documentElement.scrollHeight,viewportHeight:innerHeight,controls,overlaps,clipped,captionAreas,captionOverlaps,seam,
      modal:modal?{x:modal.x,y:modal.y,width:modal.width,height:modal.height}:null,
      participants:Array.from(document.querySelectorAll<HTMLElement>('.language-tile,.speaker')).filter(visible).map(element=>({side:element.dataset.side??element.dataset.testid,lang:element.lang,dir:element.dir,computedDirection:getComputedStyle(element).direction,transform:getComputedStyle(element).transform})),
    };
  });
}

async function record(page:Page,options:MatrixCase,state:string,path:'fresh'|'switched',locale:Locale,fullPage:boolean,expectedLayout=options.layout){
  await page.evaluate(async()=>{await Promise.all(Array.from(document.fonts,face=>face.load()));await document.fonts.ready;});
  await expect(page.locator('html')).toHaveAttribute('data-theme',options.theme);
  if(state==='passcode-invalid')await expect(page.locator('.access-form [role=alert]')).toHaveText(locale==='ar'?'رمز الدخول غير صحيح.':'Incorrect passcode.');
  if(state==='access-limit')await expect(page.locator('.access-form [role=alert]')).toHaveText(locale==='ar'?'بلغنا حد محاولات الدخول. حاول بعد ساعة.':'Access attempt limit reached. Try in one hour.');
  const measurements=await measure(page);
  expect(measurements.documentWidth,`${state}: document width`).toBeLessThanOrEqual(options.viewport.width);
  expect(measurements.overlaps,`${state}: overlapping controls`).toEqual([]);
  expect(measurements.captionOverlaps,`${state}: captions overlap controls`).toEqual([]);
  for(const caption of measurements.captionAreas){
    // clientHeight is integer-rounded; never accept a viewport smaller than a
    // complete retained caption line (the former landscape glyph-strip bug).
    expect(caption.clientHeight+1,`${state}: one whole caption line remains readable`).toBeGreaterThanOrEqual(caption.minimumLineHeight);
  }
  expect(measurements.clipped,`${state}: clipped essential text`).toEqual([]);
  if(measurements.seam){
    expect(measurements.seam.centerXError).toBeLessThanOrEqual(1);expect(measurements.seam.centerYError).toBeLessThanOrEqual(1);
    expect(measurements.seam.textOverlaps).toBe(false);expect(measurements.seam.centerHitsSwap).toBe(true);
  }
  for(const control of measurements.controls){
    expect(control.width,`${state}: ${control.className} width`).toBeGreaterThanOrEqual(47.9);
    expect(control.height,`${state}: ${control.className} height`).toBeGreaterThanOrEqual(47.9);
    if(control.className.split(' ').includes('hold-button'))expect(control.height).toBeGreaterThanOrEqual(71.9);
  }
  if(measurements.modal){
    const {x,y,width,height}=measurements.modal;
    expect(x).toBeGreaterThanOrEqual(-.1);expect(y).toBeGreaterThanOrEqual(-.1);
    expect(x+width).toBeLessThanOrEqual(options.viewport.width+.1);expect(y+height).toBeLessThanOrEqual(options.viewport.height+.1);
  }
  for(const participant of measurements.participants){
    expect(participant.computedDirection).toBe(direction(participant.lang));
    expect(participant.dir).toBe(direction(participant.lang));
    if(participant.side?.startsWith('speaker-'))expect(participant.transform).toBe(expectedLayout==='face-to-face'&&participant.side==='speaker-b'?'matrix(-1, 0, 0, -1, 0, 0)':'none');
  }
  if(!update){
    if(state==='conversation-connection-error'&&path==='fresh')await page.screenshot({path:`test-results/layout-part1/recovery-${options.key}.png`,animations:'disabled',fullPage:false});
    return;
  }
  const folder=`${directory}/${options.key}`;await mkdir(folder,{recursive:true});
  const file=`${folder}/${state}-${path}-${locale}.jpg`;
  await page.screenshot({path:file,type:'jpeg',quality:85,fullPage,animations:'disabled',caret:'hide'});
  captures.push({file:file.slice(evidenceRoot.length+1),state,path,locale,layout:expectedLayout,layoutDimension:shellStates.includes(state)?'not-applicable':'conversation',theme:options.theme,pair:options.pair,viewport:options.viewport,capturedAt:new Date().toISOString(),sha256:createHash('sha256').update(await readFile(file)).digest('hex'),measurements});
}

async function home(h:MatrixHarness){
  const {page,options,capture}=h;
  await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();
  await page.evaluate(()=>document.fonts.ready);
  const a=page.locator('.language-tile[data-side=a]'),b=page.locator('.language-tile[data-side=b]');
  await expect(a).toHaveAttribute('data-language',options.pair.a);await expect(b).toHaveAttribute('data-language',options.pair.b);
  await expect(page.locator('html')).toHaveAttribute('data-theme',options.theme);
  if(options.viewport.width<=375)expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  await capture('home');
  for(const side of ['a','b']){
    const tile=page.locator(`.language-tile[data-side=${side}]`);await tile.click();
    await expect(page.locator('.language-sheet:modal')).toBeVisible();
    await expect(page.locator('[data-testid^=language-option-]')).toHaveCount(10);
    for(const language of languages){
      const native=page.getByTestId(`language-option-${language.code}`).locator('bdi');
      await expect(native).toHaveAttribute('lang',language.code);await expect(native).toHaveAttribute('dir',direction(language.code));
    }
    await capture(`language-picker-${side}`);await page.keyboard.press('Escape');await expect(tile).toBeFocused();
  }
  // Choosing the other person's language swaps the pair, then restore it.
  await a.click();await page.getByTestId(`language-option-${options.pair.b}`).click();
  await expect(a).toHaveAttribute('data-language',options.pair.b);await expect(b).toHaveAttribute('data-language',options.pair.a);
  await a.click();await page.getByTestId(`language-option-${options.pair.a}`).click();
  await expect(a).toHaveAttribute('data-language',options.pair.a);await expect(b).toHaveAttribute('data-language',options.pair.b);
  await page.getByRole('button',{name:options.locale==='ar'?'المظهر':'Theme',exact:true}).click();
  await expect(page.locator('.theme-sheet:modal')).toBeVisible();await capture('theme-picker');await page.keyboard.press('Escape');
}

async function shells(h:MatrixHarness,setPost:(value:'success'|'invalid'|'limited')=>void){
  const {page,options,capture}=h;const ar=options.locale==='ar';
  h.setAccess(false);await page.evaluate(()=>localStorage.removeItem('alo.consent.v1'));await page.goto('/');
  await page.locator('.home-start').click();await expect(page.locator('input[type=password]')).toBeFocused();
  await capture('passcode');
  setPost('invalid');await page.locator('input[type=password]').fill('fixture-only');await page.locator('.access-form .start-button').click();
  await expect(page.locator('.access-form [role=alert]')).toBeVisible();await page.locator('input[type=password]').clear();
  await capture('passcode-invalid');
  setPost('limited');await page.locator('input[type=password]').fill('fixture-only');await page.locator('.access-form .start-button').click();
  await expect(page.locator('.access-form .start-button')).toBeDisabled();await page.locator('input[type=password]').clear();await capture('access-limit');
  await page.keyboard.press('Escape');await expect(page.locator('.home-start')).toBeFocused();
  setPost('success');await page.locator('.home-start').click();await page.locator('input[type=password]').fill('fixture-only');await page.locator('.access-form .start-button').click();
  await expect(page.locator('.consent-facts')).toBeVisible();await capture('consent');
  await page.keyboard.press('Escape');await expect(page.locator('.home-start')).toBeFocused();
  await page.locator('.install-control').click();await expect(page.locator('.install-instructions:modal')).toBeVisible();
  await capture('install');await page.keyboard.press('Escape');await expect(page.locator('.install-control')).toBeFocused();
  const unavailableRoute:Parameters<typeof page.route>[1]=route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:false}}});
  await page.route('**/api/access',unavailableRoute);await page.goto('/');
  await expect(page.locator('#provider-unavailable')).toBeVisible();await expect(page.locator('.home-start')).toBeDisabled();await capture('provider-unavailable');
  await page.unroute('**/api/access',unavailableRoute);
  await page.evaluate(()=>localStorage.removeItem('alo.metrics.v1'));await page.goto('/debug');await expect(page.locator('.debug-empty')).toBeVisible();await capture('debug-empty');
  const metric:UtteranceMetric={id:'matrix-fixture',startedAt:'2026-11-13T12:30:00Z',provider:'gemini',languageA:options.pair.a,languageB:options.pair.b,sourceLanguage:options.pair.a,targetLanguage:options.pair.b,mode:'hold',firstSourceCaptionMs:120,firstTranslatedCaptionMs:850,firstAudioReceivedMs:1600,playbackOnsetMs:1780,endToAudioMs:620,audioSecondsSent:3.25,muted:false,outcome:'completed'};
  await page.evaluate(metric=>{localStorage.setItem('alo.metrics.v1',JSON.stringify([metric]));window.dispatchEvent(new Event('storage'));},metric);
  await expect(page.locator('.metric-group')).toHaveCount(0);await expect(page.locator('.utterance-record')).toHaveAttribute('open','');await expect(page.locator('.utterance-body')).toBeVisible();await capture('debug-populated');
  for(const route of ['privacy','terms']){await page.goto(`/${route}`);await expect(page.locator('.document-page')).toBeVisible();await capture(route);}
  await page.goto('/redesign-missing');await expect(page.locator('.recovery-secondary')).toBeVisible();await capture('not-found');
  await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await expect(page.locator('.error-page:visible')).toBeVisible();await capture('offline-app');
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));await expect(page.locator('.home:visible')).toBeVisible();
  await page.goto('/offline.html');await expect(page.locator('#heading')).toHaveText(ar?'غير متصل':'Offline');
  // Static offline has no mounted locale hook or visible language switch.
  await capture('offline-static',{switchLocale:false});
  await page.evaluate(()=>sessionStorage.setItem('matrix-embedded','yes'));await page.goto('/');
  await expect(page.locator('.error-page')).toBeVisible();await capture('in-app-browser');
  await page.evaluate(()=>{sessionStorage.removeItem('matrix-embedded');sessionStorage.setItem('matrix-render-error','yes');});
  await page.goto('/debug');await expect(page.locator('.error-page.task-shell')).toBeVisible();await capture('page-error');
  await page.evaluate(()=>sessionStorage.removeItem('matrix-render-error'));
}

async function sourceHashes(){
  const sourceHashes=[];
  for(const path of ['src/app/page.tsx','src/app/globals.css','src/app/shell.css','src/app/conversation.css','src/app/conversation-view.tsx','src/core/conversation-copy.ts','src/app/locale.tsx','src/app/language-picker.tsx','src/app/theme-control.tsx','src/app/access-form.tsx','src/app/install-control.tsx','public/offline.js','public/offline.css','tests/redesign-matrix.spec.ts','tests/redesign-conversation-matrix.ts',...(layoutReview?['src/core/panel-copy.ts','src/core/settings.ts','src/app/api/session/route.ts','src/core/conversation.ts','src/core/metrics.ts','src/browser/session.ts','src/browser/audio.ts','src/providers/gemini.ts','src/server/session.ts','src/server/access.ts','src/app/debug/page.tsx','tests/self-review-actions.spec.ts','playwright.layout-review.config.ts','tests/layout-review-states.ts','tests/layout-interruptions.spec.ts']:[]),...(selfReview?['tests/browser-fixtures.ts','tests/conversation-fixture.ts','playwright.self-review.config.ts','tests/self-review-auto-matrix.ts']:[])])sourceHashes.push({path,sha256:createHash('sha256').update(await readFile(path)).digest('hex')});
  return sourceHashes;
}
test.afterAll(async()=>{
  if(!update)return;
  const receipts=await Promise.allSettled(combinations.map(async options=>JSON.parse(await readFile(`${directory}/${options.key}/receipt.json`,'utf8'))));
  if(receipts.some(result=>result.status==='rejected'))return;
  const values=receipts.map(result=>result.status==='fulfilled'?result.value:null);
  if(values.some(value=>value.runId!==runId||value.status!=='complete'||JSON.stringify(value.sourceHashes)!==JSON.stringify(values[0].sourceHashes)))return;
  const lockPath=`${directory}/.manifest-${runId}.lock`;
  let lock;try{lock=await open(lockPath,'wx');}catch(error){if((error as NodeJS.ErrnoException).code==='EEXIST')return;throw error;}
  try{
    await writeFile(`${directory}/manifest.json`,JSON.stringify({purpose:selfReview?'Deployed alo-next self-review with fixture-only API/provider state; screenshots require individual visual review':'Redesign fixture-only Chromium matrix; screenshots require individual visual review',deployedPreview:selfReview?'alo-next':null,runId,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),providerTraffic:false,physicalPhoneVerified:false,combinationsPlanned:combinations.length,screenshotsPlanned:layoutReview?combinations.reduce((total,options)=>total+plannedCount(options),0):null,combinationsCompleted:values.map(value=>value.options.key),sourceHashes:values[0].sourceHashes,limits:['Screens share one fresh browser context per combination. Each UI screen is also switched to the other locale without reload.','Pair remains configured but is not semantically applicable to legal, debug, install and recovery shell copy.','Static offline has no in-place switch; both fresh locales are captured in separate combinations.','Page-error is the real Next boundary caused by a fixture-only Debug rendering exception. Loading retains separate unit coverage.'],entries:values.flatMap(value=>value.entries)},null,2)+'\n');
    await writeFile(`${directory}/index.html`,`<!doctype html><html lang="en"><meta charset="utf-8"><title>Aloo redesign matrix</title><h1>Aloo redesign matrix</h1><p>Fixture-only Chromium. Open each combination to inspect its fresh and no-reload switched captures. No physical-phone claim.</p><ul>${values.map(value=>`<li><a href="${value.options.key}/index.html">${value.options.key}</a> — ${value.entries.length} images</li>`).join('')}</ul></html>`);
  }finally{await lock.close();await unlink(lockPath);}
});

for(const options of selected)test(`redesign matrix ${options.key}`,async({page,blockedNetwork})=>{
  test.setTimeout(selfReview?300000:update?180000:120000);
  const firstCapture=captures.length;const hashes=update?await sourceHashes():[];let passed=false;
  if(update){await mkdir(`${directory}/${options.key}`,{recursive:true});await writeFile(`${directory}/${options.key}/receipt.json`,JSON.stringify({runId,status:'running',options,plannedStates:layoutReview?plannedStates(options):undefined,sourceHashes:hashes,entries:[]},null,2)+'\n');}
  try{
  await page.setViewportSize(options.viewport);await page.emulateMedia({colorScheme:options.theme,reducedMotion:'reduce'});
  const fixture=await installFixture(page);
  await page.addInitScript(options=>{
    if(!sessionStorage.getItem('matrix-initialized')){
      localStorage.setItem('alo.locale',options.locale);localStorage.setItem('alo.theme',options.theme);localStorage.setItem('alo.conversation-layout',options.layout);
      localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',...options.pair,mode:'hold'}));
      sessionStorage.setItem('matrix-initialized','yes');
    }
    Object.defineProperty(navigator,'userAgent',{configurable:true,get:()=>sessionStorage.getItem('matrix-embedded')==='yes'?'Mozilla/5.0 iPhone Instagram':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile Safari/604.1'});
    if(location.pathname==='/debug'&&sessionStorage.getItem('matrix-render-error')==='yes')Date.prototype.toLocaleTimeString=function(){throw new Error('Fixture render failure');};
  },options);
  let allowed=true;let post:'success'|'invalid'|'limited'='success';
  await page.route('**/api/access',route=>{
    if(route.request().method()==='GET')return route.fulfill({json:{access:allowed,providers:{openai:true,gemini:true}}});
    if(post==='invalid')return route.fulfill({status:401,json:{error:'invalid_passcode'}});
    if(post==='limited')return route.fulfill({status:429,headers:{'Retry-After':'3600'},json:{error:'global_access_rate_limited'}});
    allowed=true;return route.fulfill({json:{access:true}});
  });
  const switchLocale=(locale:Locale)=>changeLocale(page,locale);
  const capture:MatrixHarness['capture']=async(state,captureOptions={})=>{
    await record(page,options,state,'fresh',options.locale,captureOptions.fullPage??true,captureOptions.layout??options.layout);
    if(captureOptions.switchLocale===false)return;
    const other=options.locale==='ar'?'en':'ar';
    const identity=await page.evaluate(()=>{
      const conversation=document.querySelector('.conversation');
      conversation?.setAttribute('data-matrix-instance','same-conversation');return !!conversation;
    });
    // Detect accidental navigation/unmount without retaining private state.
    await page.evaluate(()=>document.documentElement.dataset.matrixDocument='same-document');
    await switchLocale(other);await record(page,options,state,'switched',other,captureOptions.fullPage??true,captureOptions.layout??options.layout);
    await expect(page.locator('html')).toHaveAttribute('data-matrix-document','same-document');
    if(identity)await expect(page.locator('.conversation')).toHaveAttribute('data-matrix-instance','same-conversation');
    await switchLocale(options.locale);
  };
  const harness:MatrixHarness={page,fixture,options,capture,switchLocale,setAccess:value=>{allowed=value;}};
  if(autoReview){if(layoutReview)await runLayoutAutoStates(harness);else await runAutoMatrix(harness);}
  else{await home(harness);await runConversationMatrix(harness);if(layoutReview)await runLayoutStates(harness);await shells(harness,value=>{post=value;});}
  if(layoutReview){
    const entries=captures.slice(firstCapture);
    expect(entries.filter(entry=>entry.path==='fresh').map(entry=>String(entry.state)).sort()).toEqual(plannedStates(options).sort());
    expect(entries.length).toBe(plannedCount(options));
  }
  expect(blockedNetwork).toEqual([]);passed=true;
  }finally{
    if(update){
      const entries=captures.slice(firstCapture);
      await writeFile(`${directory}/${options.key}/receipt.json`,JSON.stringify({runId,status:passed?'complete':'failed',options,plannedStates:layoutReview?plannedStates(options):undefined,sourceHashes:hashes,entries},null,2)+'\n');
      await writeFile(`${directory}/${options.key}/index.html`,`<!doctype html><html lang="en"><meta charset="utf-8"><title>${options.key}</title><style>body{font:15px system-ui;margin:24px;background:#eee;color:#111}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}figure{margin:0}img{max-width:100%;height:auto;display:block}figcaption{margin-block:8px}</style><h1>${options.key}</h1><p>${passed?'Complete':'Incomplete'} · fixture-only Chromium · <a href="../index.html">All combinations</a></p><main>${entries.map(entry=>{const file=String(entry.file).split('/').at(-1);return `<figure><a href="${file}"><img loading="lazy" src="${file}" alt="${entry.state} ${entry.path} ${entry.locale}"></a><figcaption>${entry.state} · ${entry.path} · ${entry.locale}</figcaption></figure>`;}).join('')}</main></html>`);
    }
  }
});
