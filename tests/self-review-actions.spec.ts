import {mkdir} from 'node:fs/promises';
import {qaEvidencePath} from '../scripts/evidence-paths.mjs';
import {test,expect,type Page} from './browser-fixtures';
import {installFixture,hold,ready} from './conversation-fixture';

const remote=process.env.SELF_REVIEW;
const layoutReview=['before','after'].includes(process.env.LAYOUT_REVIEW??'')?process.env.LAYOUT_REVIEW:undefined;
if(layoutReview&&process.env.SELF_REVIEW!==layoutReview)throw new Error('Use playwright.layout-review.config.ts for LAYOUT_REVIEW captures');
const layouts=layoutReview?['upright','face-to-face'] as const:['face-to-face'] as const;
for(const layout of layouts)test.describe(`hostile ${layout}`,()=>{
const directory=layoutReview?qaEvidencePath(`layout-review-${layoutReview}/actions/${layout}`,process.env.TRACK_EVIDENCE==='1'):remote?qaEvidencePath(`self-review-${remote}/actions`,process.env.TRACK_EVIDENCE==='1'):'test-results/self-review-actions';
test.setTimeout(90000);
test.use({viewport:{width:375,height:812}});
test.beforeEach(async({page})=>{await page.addInitScript(layout=>localStorage.setItem('alo.conversation-layout',layout),layout);});

async function seed(page:Page,consent=true){
  await page.addInitScript(({consent})=>{
    localStorage.setItem('alo.locale','en');localStorage.setItem('alo.theme','system');
    localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:'hold'}));
    if(consent)localStorage.setItem('alo.consent.v1','yes');else localStorage.removeItem('alo.consent.v1');
  },{consent});
  await page.emulateMedia({colorScheme:'dark'});
}
async function shot(page:Page,name:string){
  await mkdir(directory,{recursive:true});await page.evaluate(async()=>{await document.fonts.ready;});
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  await page.screenshot({path:`${directory}/${name}.png`,animations:'disabled',fullPage:true});
}
async function start(page:Page){
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
}
async function translated(page:Page,fixture:Awaited<ReturnType<typeof installFixture>>,seconds=.25){
  await page.keyboard.up('Space');await fixture.voice(false);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',seconds);
  await expect(page.getByTestId('translation-b')).toHaveText('Where is the entrance?');
}
async function microphonesStopped(page:Page){
  await expect.poll(()=>page.evaluate(()=>window.__aloFixtureAudio.microphones.every(stream=>stream.getTracks().every(track=>track.readyState==='ended')))).toBe(true);
}

test('self review: double Start, competing pointers, outside release, rotation, locale and System theme',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await seed(page);await page.goto('/');
  await page.getByRole('button',{name:'Start conversation',exact:true}).dblclick({delay:40});await ready(page);
  expect(fixture.requests).toBe(1);await shot(page,'01-double-start');
  const a=page.getByTestId('speaker-a').locator('button'),b=page.getByTestId('speaker-b').locator('button');
  await fixture.voice(true);
  await page.evaluate(()=>{
    document.querySelector('[data-testid=speaker-a] button')!.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,pointerType:'touch',button:0}));
    document.querySelector('[data-testid=speaker-b] button')!.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:2,pointerType:'touch',button:0}));
  });
  await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(0);
  expect(fixture.countTarget('ar')).toBe(0);await expect(b).toHaveAttribute('aria-disabled','true');
  await shot(page,'02-competing-talk');
  await page.setViewportSize({width:844,height:390});await expect(page.locator('.conversation')).toHaveAttribute('data-phase','listening');
  await shot(page,'03-rotate-mid-turn');
  await a.dispatchEvent('pointermove',{pointerId:1,pointerType:'touch',clientX:-20,clientY:-20});await fixture.voice(false);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',.25);await ready(page);await shot(page,'04-outside-release');
  await page.evaluate(()=>{localStorage.setItem('alo.locale','ar');document.documentElement.lang='ar';document.documentElement.dir='rtl';window.dispatchEvent(new CustomEvent('alo-locale',{detail:'ar'}));});
  await expect(page.locator('.conversation')).toHaveAttribute('dir','rtl');await expect(page.getByTestId('speaker-a')).toHaveAttribute('lang','ar');await expect(page.getByTestId('speaker-b')).toHaveAttribute('dir','ltr');
  await expect(page.getByTestId('translation-b')).toHaveText('Where is the entrance?');await shot(page,'05-locale-mid-conversation');
  await page.emulateMedia({colorScheme:'light'});
  await expect.soft(page.locator('html')).toHaveAttribute('data-theme','light');await shot(page,'06-system-light-mid-conversation');
  await page.getByRole('button',{name:'إنهاء',exact:true}).click();await microphonesStopped(page);
  // The completed Hold turn opened its replacement connection in the background.
  expect(fixture.requests).toBe(2);expect(blockedNetwork).toEqual([]);
});

test('self review: offline and background interrupt capture, with explicit recovery',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await seed(page);await page.goto('/');await start(page);
  await hold(page,page.getByTestId('speaker-a').locator('button'));await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(0);
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));await page.keyboard.up('Space');await fixture.voice(false);
  await expect(page.getByRole('heading',{name:'Offline',exact:true})).toBeVisible();await microphonesStopped(page);await shot(page,'07-offline-mid-turn');
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
  expect(fixture.requests).toBe(1);await shot(page,'08-online-awaits-resume');await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(page);expect(fixture.requests).toBe(2);
  const beforeBackground=fixture.nonzeroCount();
  await hold(page,page.getByTestId('speaker-a').locator('button'));await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(beforeBackground);
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await page.keyboard.up('Space');await fixture.voice(false);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');await microphonesStopped(page);await shot(page,'09-background-mid-turn');
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'));});
  expect(fixture.requests).toBe(2);await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(page);expect(fixture.requests).toBe(3);
  await page.getByRole('button',{name:'End',exact:true}).click();await microphonesStopped(page);expect(blockedNetwork).toEqual([]);
});

test('self review: microphone denial can be allowed on a fresh explicit reconnect',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await seed(page);await page.goto('/');
  await page.evaluate(()=>{const acquire=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);let denied=true;navigator.mediaDevices.getUserMedia=constraints=>{if(denied){denied=false;return Promise.reject(new DOMException('Fixture denial','NotAllowedError'));}return acquire(constraints);};});
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','error');expect(fixture.requests).toBe(0);await shot(page,'10-microphone-denied');
  await page.locator('.recovery-sheet').getByRole('button',{name:'Reconnect',exact:true}).click();await ready(page);expect(fixture.requests).toBe(1);await shot(page,'11-microphone-allowed');
  await page.getByRole('button',{name:'End',exact:true}).click();await microphonesStopped(page);expect(blockedNetwork).toEqual([]);
});

test('self review: ten taps, sixty-second Hold, mute replay and End during playback',async({page,blockedNetwork})=>{
  await page.clock.install();const fixture=await installFixture(page);await seed(page);await page.goto('/');await start(page);
  const a=page.getByTestId('speaker-a').locator('button');
  for(let index=0;index<10;index++){await a.dispatchEvent('pointerdown',{pointerId:index+10,pointerType:'touch',button:0});await a.dispatchEvent('pointerup',{pointerId:index+10,pointerType:'touch',button:0});}
  await ready(page);expect(fixture.requests).toBe(1);expect(fixture.nonzeroCount()).toBe(0);await shot(page,'12-ten-fast-taps');
  await hold(page,a);await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(0);await page.clock.fastForward(60001);await fixture.voice(false);await page.keyboard.up('Space');
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');await expect(page.locator('.session-message [lang=en]')).toHaveText('Speaking limit reached. Continue in a new turn.');await shot(page,'13-hold-limit');
  fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',.25);await ready(page);
  await page.getByRole('button',{name:'Mute translated audio',exact:true}).click();await page.getByRole('button',{name:'Replay',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');await expect(page.locator('.mic-state')).toHaveText('Microphone off');await shot(page,'14-muted-replay');await ready(page);
  await page.getByRole('button',{name:'Unmute translated audio',exact:true}).click();const beforeFinalTurn=fixture.nonzeroCount();
  await hold(page,a);await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(beforeFinalTurn);await translated(page,fixture,8);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');await shot(page,'15-before-end-during-playback');
  await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.getByRole('button',{name:'Start conversation',exact:true})).toBeFocused();await microphonesStopped(page);
  const count=fixture.count();await page.clock.fastForward(10000);expect(fixture.count()).toBe(count);expect(fixture.requests).toBe(2);await shot(page,'16-ended-playback');expect(blockedNetwork).toEqual([]);
});

test('self review: selecting the other language swaps the pair; route reload and browser Back remain usable',async({page,blockedNetwork})=>{
  await installFixture(page);await seed(page);await page.goto('/');
  await page.locator('.language-tile[data-side=a]').click();await page.getByTestId('language-option-en').click();
  await expect(page.locator('.language-tile[data-side=a]')).toHaveAttribute('lang','en');await expect(page.locator('.language-tile[data-side=b]')).toHaveAttribute('lang','ar');await shot(page,'17-same-language-swaps');
  for(const [name,path] of [['home','/'],['debug','/debug'],['privacy','/privacy'],['terms','/terms'],['offline','/offline.html'],['not-found','/self-review-missing']] as const){
    const previous=path==='/terms'?'/privacy':'/terms';
    await page.goto(previous);await page.goto(path);await page.reload();await expect(page.locator('main').first()).toBeVisible();await shot(page,`18-reload-${name}`);
    await page.goBack();await expect(page).toHaveURL(new RegExp(`${previous}$`));await expect(page.locator('main').first()).toBeVisible();
  }
  expect(blockedNetwork).toEqual([]);
});

test('self review: reload and browser Back close transient dialogs and stop conversations',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await seed(page,false);let allowed=true;
  await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile Safari/604.1'}));
  await page.route('**/api/access',route=>route.fulfill({json:{access:allowed,providers:{gemini:true,openai:true}}}));
  for(const screen of ['language','theme','install','consent','access','conversation'] as const){
    allowed=screen!=='access';await page.goto('/privacy');await page.goto('/');
    const open=async()=>{
      if(screen==='language')await page.locator('.language-tile[data-side=a]').click();
      else if(screen==='theme')await page.getByRole('button',{name:'Theme',exact:true}).click();
      else if(screen==='install')await page.getByRole('button',{name:'Install app',exact:true}).click();
      else {await page.getByRole('button',{name:'Start conversation',exact:true}).click();if(screen==='conversation'){await page.getByRole('button',{name:'Agree and start',exact:true}).click();await ready(page);}}
    };
    await open();if(screen!=='conversation')await expect(page.getByRole('dialog')).toBeVisible();
    if(screen==='access'){await expect(page.getByLabel('Passcode',{exact:true})).toHaveValue('');await mkdir(directory,{recursive:true});await page.screenshot({path:`${directory}/19-before-reload-access.png`,animations:'disabled'});}
    else await shot(page,`19-before-reload-${screen}`);
    await page.reload();await expect(page.locator('[data-screen=home]')).toBeVisible();await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('.conversation')).toHaveCount(0);
    await open();await page.goBack();await expect(page).toHaveURL(/\/privacy$/);await expect(page.locator('main')).toBeVisible();
  }
  expect(fixture.requests).toBe(2);expect(blockedNetwork).toEqual([]);
});

});
