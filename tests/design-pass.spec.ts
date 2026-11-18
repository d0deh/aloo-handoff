import {test,expect,type Page} from './browser-fixtures';
import {installFixture,startEnglish,hold,ready} from './conversation-fixture';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {panelCopy} from '../src/core/panel-copy';

const directory='docs/qa/design-pass/after';
const captures:{file:string;description:string;viewport:{width:number;height:number};capturedAt:string;sha256:string}[]=[];
async function shot(page:Page,name:string,description:string,fullPage=true){
  await page.evaluate(async()=>{await Promise.all(Array.from(document.fonts,face=>face.load()));await document.fonts.ready;});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if(process.env.UPDATE_DESIGN!=='1')return;
  await mkdir(directory,{recursive:true});
  const path=`${directory}/${name}.png`;
  await page.screenshot({path,fullPage,animations:'disabled',caret:'hide'});
  captures.push({file:`after/${name}.png`,description,viewport:{width:375,height:812},capturedAt:new Date().toISOString(),sha256:createHash('sha256').update(await readFile(path)).digest('hex')});
}
test.beforeEach(async({page})=>{await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));});
test.afterAll(async()=>{
  if(process.env.UPDATE_DESIGN!=='1')return;
  const sourceHashes=[];
  for(const path of ['src/app/page.tsx','src/app/globals.css','src/app/conversation-view.tsx','src/app/install-control.tsx','scripts/brand-art.mjs'])sourceHashes.push({path,sha256:createHash('sha256').update(await readFile(path)).digest('hex')});
  await writeFile(`${directory}/manifest.json`,JSON.stringify({purpose:'M4 AFTER design evidence; production localhost Chromium with fixtures only',providerTraffic:false,credentials:'Only fixture access; no credentials shown or stored',physicalPhoneVerified:false,sourceHashes,entries:captures},null,2)+'\n');
});

test('two participants retain distinct surfaces, caption hierarchy, microphone labels and named recovery',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);
  await page.addInitScript(()=>localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a:'en',b:'ar',mode:'hold'})));
  let locked=true;
  await page.route('**/api/access',route=>{if(route.request().method()==='POST')locked=false;return route.fulfill({json:{access:!locked,providers:{openai:true,gemini:true}}});});
  await page.goto('/');const start=page.getByRole('button',{name:'ابدأ المحادثة',exact:true});await expect(start).toBeEnabled();
  const surfaces=await page.locator('.language-tile').evaluateAll(elements=>elements.map(element=>{
    const style=getComputedStyle(element);return {border:style.borderTopWidth,image:style.backgroundImage};
  }));
  // Each person has their own plain field: a separate bordered surface, no decorative image.
  expect(surfaces).toHaveLength(2);expect(surfaces.every(surface=>surface.border==='1px'&&surface.image==='none')).toBe(true);
  expect((await start.boundingBox())!.y+(await start.boundingBox())!.height).toBeLessThanOrEqual(812);
  await shot(page,'home-ar','Arabic Home with two structural participant surfaces and custom identity');
  await start.click();await expect(page.locator('input[type=password]')).toBeVisible();await shot(page,'passcode-ar','Empty tester access field; no passcode shown');
  await page.locator('input[type=password]').fill('fixture-only');await page.locator('form button[type=submit],form .start-button').click();
  await expect(page.getByRole('dialog')).toBeVisible();await expect(page.locator('.consent-facts p')).toHaveCount(3);await shot(page,'consent-ar','Grouped consent retains all three facts');
  await page.getByRole('button',{name:'أوافق وأبدأ',exact:true}).click();await ready(page);
  await expect(page.locator('.conversation .brand')).toHaveCount(0);
  await expect(page.getByTestId('speaker-a').locator('.speaker-status')).toHaveAttribute('aria-label',`${panelCopy.en.ready} · ${panelCopy.en.micOff}`);
  await expect(page.getByTestId('speaker-b').locator('.speaker-status')).toHaveAttribute('aria-label',`${panelCopy.ar.ready} · ${panelCopy.ar.micOff}`);
  await shot(page,'conversation-ready-ar','Ready participants; processing notice remains subordinate');
  await hold(page,page.getByTestId('speaker-a').getByRole('button'));await expect.poll(()=>fixture.countTarget('ar')).toBeGreaterThan(0);
  await expect(page.getByTestId('speaker-a').locator('.speaker-status')).toHaveAttribute('aria-label',`${panelCopy.en.listening} · ${panelCopy.en.mic}`);
  await expect(page.getByTestId('speaker-b').locator('.speaker-status')).toHaveAttribute('aria-label',`${panelCopy.ar.wait} · ${panelCopy.ar.micOff}`);
  fixture.source('ar','Where is the entrance?','en');await expect(page.getByTestId('source-a')).toHaveText('Where is the entrance?');await shot(page,'conversation-listening-ar','One explicit listening state and real-sample meter',false);
  fixture.translate('ar','','أين المدخل؟ السلام عليكم.','en',1.5);await page.keyboard.up('Space');await expect(page.getByTestId('translation-b')).toHaveText('أين المدخل؟ السلام عليكم.');await expect(page.getByTestId('speaker-b').locator('.speaker-status')).toHaveText(panelCopy.ar.ready);
  const translationSize=await page.getByTestId('translation-b').evaluate(element=>parseFloat(getComputedStyle(element).fontSize));
  const sourceSize=await page.getByTestId('source-a').evaluate(element=>parseFloat(getComputedStyle(element).fontSize));
  expect(translationSize).toBeGreaterThan(sourceSize);
  await expect(page.getByTestId('speaker-b')).toHaveCSS('transform','matrix(-1, 0, 0, -1, 0, 0)');
  await expect(page.getByTestId('translation-b')).toHaveCSS('direction','rtl');await shot(page,'conversation-translated-ar','Largest translation; entire far Arabic half remains rotated',false);
  await page.getByRole('button',{name:'إيقاف مؤقت',exact:true}).click();const resume=page.getByRole('button',{name:'متابعة',exact:true});await expect(resume).toBeVisible();await expect(resume).toHaveAccessibleName('متابعة');
  for(const [side,language] of [['a','en'],['b','ar']] as const)await expect(page.getByTestId(`speaker-${side}`).locator('.speaker-status')).toHaveAttribute('aria-label',`${panelCopy[language].paused} · ${panelCopy[language].micOff}`);
  await expect(page.locator('.session-primary .icon')).toHaveCSS('transform','none');await shot(page,'conversation-paused-ar','The labelled Resume icon stays in the toolbar; bilingual pause notice uses the recovery sheet',false);
  await resume.click();await expect(page.getByTestId('speaker-b').locator('.speaker-status')).toHaveText(panelCopy.ar.ready);fixture.disconnect('ar');await expect(page.locator('.session-message')).toBeVisible();
  await expect(page.locator('.recovery-sheet').getByRole('button',{name:'إعادة الاتصال',exact:true})).toHaveClass(/recovery-action/);await shot(page,'conversation-error-ar','Connection recovery action is primary',false);
  await page.getByRole('button',{name:'إنهاء',exact:true}).click();await page.goto('/debug');await expect(page.locator('.utterance-list')).toBeVisible();await shot(page,'debug-ar','Summary with subordinate native disclosure for each turn');expect(blockedNetwork).toEqual([]);
});
test('idle pause keeps each participant notice and an accessible Resume control',async({page,blockedNetwork})=>{
  await page.clock.install();await installFixture(page);await startEnglish(page);await page.clock.fastForward(600000);
  await expect(page.locator('.idle-notice[data-message-side=a]')).toHaveText(panelCopy.ar.idle);await expect(page.locator('.idle-notice[data-message-side=b]')).toHaveText(panelCopy.en.idle);
  await expect(page.getByRole('button',{name:'Resume',exact:true})).toBeEnabled();await shot(page,'conversation-idle-paused-en','Localized idle notice and labelled toolbar Resume',false);expect(blockedNetwork).toEqual([]);
});
test('install and recovery shells preserve visible primary actions',async({page,blockedNetwork})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile Safari/604.1'}));
  await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}}));await page.goto('/');
  await page.getByRole('button',{name:'تثبيت التطبيق',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
  const box=(await dialog.boundingBox())!;expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(812);await shot(page,'install-ar','In-view Safari instructions, Chromium user-agent fixture only');
  await page.goto('/offline.html');await expect(page.getByRole('heading',{name:'غير متصل',exact:true})).toBeVisible();await expect(page.locator('.offline-page img')).not.toHaveCSS('border-radius','0px');await shot(page,'offline-ar','Offline shell with rounded icon and full-width primary action');
  await page.goto('/design-pass-missing');await expect(page.getByRole('link',{name:'الرئيسية / Home',exact:true})).toBeVisible();await expect(page.locator('.recovery-secondary')).toBeVisible();await shot(page,'not-found','Primary locale first, secondary translation retained');expect(blockedNetwork).toEqual([]);
});
test('unavailable provider and access limit lead with recovery instead of repeated submissions',async({page,blockedNetwork})=>{
  let unconfigured=false;
  await page.route('**/api/access',route=>route.request().method()==='GET'?route.fulfill({json:{access:false,providers:{openai:true,gemini:!unconfigured}}}):route.fulfill({status:429,headers:{'Retry-After':'3600'},json:{error:'global_access_rate_limited'}}));
  await page.goto('/');await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();await page.locator('input[type=password]').fill('fixture-only');await page.getByRole('button',{name:'دخول',exact:true}).click();await expect(page.locator('form').getByRole('alert')).toContainText('بلغنا حد محاولات الدخول');
  await expect(page.getByRole('button',{name:'دخول',exact:true})).toBeDisabled();await page.locator('input[type=password]').clear();await shot(page,'access-limit-ar','Hourly limit suppresses repeated submission while Back remains available');
  unconfigured=true;await page.goto('/');await expect(page.locator('#provider-unavailable')).toBeVisible();await expect(page.locator('#provider-unavailable a')).toHaveClass(/recovery-action/);await shot(page,'provider-unconfigured-ar','Selected provider unavailable with a clear Change provider action');
  await page.goto('/debug');await expect(page.locator('.empty')).toBeVisible();await shot(page,'debug-empty-ar','Empty debug state has one primary route Home');expect(blockedNetwork).toEqual([]);
});
test('daily-budget failure makes Home the primary recovery action',async({page,blockedNetwork})=>{
  await installFixture(page);await page.route('**/api/session',route=>route.fulfill({status:503,json:{error:'daily_budget_exhausted'}}));
  await page.goto('/');await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();await page.getByRole('button',{name:'أوافق وأبدأ',exact:true}).click();await expect(page.locator('.session-message')).toBeVisible();
  await expect(page.getByRole('button',{name:'الرئيسية',exact:true})).toHaveClass(/recovery-action/);await shot(page,'daily-limit-ar','Daily limit with primary Home action',false);expect(blockedNetwork).toEqual([]);
});
