import { expect, test, type Page } from './browser-fixtures';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import {qaEvidencePath} from '../scripts/evidence-paths.mjs';
import { METRICS_STORAGE_KEY } from '../src/core/metrics';
import { SETTINGS_STORAGE_KEY, LEGACY_SETTINGS_STORAGE_KEY } from '../src/core/settings';

import { configureGemini, installFixture, startEnglish, chooseAuto, hold, ready } from './conversation-fixture';

const refreshQa=process.env.UPDATE_QA==='1';
const overhaul=qaEvidencePath('overhaul',refreshQa);

// These established panel regressions exercise the retained table layout.
test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));});

async function pickLanguage(page:Page,side:'a'|'b',code:string){
  await page.locator(`.language-tile[data-side=${side}]`).click();
  await page.getByTestId(`language-option-${code}`).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('Home defaults to Gemini with Arabic and English and provider choice lives in settings', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'ألوو', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'لغة الشخص الأول' })).toHaveAttribute('data-language', 'ar');
  await expect(page.getByRole('button', { name: 'لغة الشخص الثاني' })).toHaveAttribute('data-language', 'en');
  await expect(page.getByRole('button', { name: 'GPT', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveCount(0);
  await mkdir('test-results/legacy-qa', { recursive: true });
  await page.screenshot({ path: 'test-results/legacy-qa/home-ar-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Aloo', exact: true })).toBeVisible();
  await expect(page).toHaveTitle('Voice conversation · Aloo');
  const a = page.getByRole('button', { name: 'Person A’s language' });
  const b = page.getByRole('button', { name: 'Person B’s language' });
  await a.click();
  const sheet=page.getByRole('dialog');
  await expect(sheet.getByTestId(/language-option-/)).toHaveCount(10);
  await expect(sheet.getByTestId('language-option-ar')).toHaveCount(1);
  await sheet.getByTestId('language-option-fr').click();
  await pickLanguage(page,'b','es');
  await page.reload();
  await expect(a).toHaveAttribute('data-language', 'fr');
  await expect(b).toHaveAttribute('data-language', 'es');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('gemini');
  await page.goto('/settings');
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'GPT', exact: true }).click();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await a.click();
  await expect(sheet.getByTestId(/language-option-/)).toHaveCount(6);
  await expect(sheet.getByTestId('language-option-ar')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Aloo', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveCount(0);
  await page.reload();
  await a.click();
  await expect(sheet.getByTestId(/language-option-/)).toHaveCount(6);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('openai');
});

test('theme starts dark, follows the system only when chosen, and a saved choice sets first paint',async({page,blockedNetwork})=>{
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/');
  const root=page.locator('html');
  // Dark is the default on a first visit, even on a phone set to light.
  await expect(root).toHaveAttribute('data-theme','dark');
  const trigger=page.getByRole('button',{name:'المظهر',exact:true});
  await trigger.click();
  await page.getByRole('button',{name:'حسب النظام',exact:true}).click();
  await expect(trigger).toBeFocused();
  await expect(root).toHaveAttribute('data-theme','light');
  await page.emulateMedia({colorScheme:'dark'});
  await expect(root).toHaveAttribute('data-theme','dark');
  await trigger.click();
  await page.getByRole('button',{name:'فاتح',exact:true}).click();
  await expect(trigger).toBeFocused();
  await expect(root).toHaveAttribute('data-theme','light');
  await page.route('**/_next/static/chunks/*.js',route=>route.abort());
  await page.reload();
  await expect(root).toHaveAttribute('data-theme','light');
  await expect(root).toHaveCSS('background-color','rgb(241, 242, 244)');
  expect(blockedNetwork).toEqual([]);
});

test('legacy saved OpenAI choice survives the Gemini default until changed in settings', async ({ page }) => {
  await page.addInitScript(key => {
    localStorage.setItem(key, JSON.stringify({ provider: 'openai', a: 'en', b: 'zh', mode: 'hold' }));
  }, LEGACY_SETTINGS_STORAGE_KEY);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'لغة الشخص الأول' })).toHaveAttribute('data-language', 'en');
  await expect(page.getByRole('button', { name: 'لغة الشخص الثاني' })).toHaveAttribute('data-language', 'zh');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('openai');
  await configureGemini(page);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Person A’s language' })).toHaveAttribute('data-language', 'ar');
  await expect(page.getByRole('button', { name: 'Person B’s language' })).toHaveAttribute('data-language', 'en');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('gemini');
});

test('hold fixture: both directions, caption sides, playback/replay gates, pause/resume, mute and end', async ({ page }) => {
  const problems:string[]=[];page.on('pageerror',error=>problems.push(error.message));page.on('console',message=>{if(message.type()==='error')problems.push(message.text());});
  await page.addInitScript(()=>{document.addEventListener('securitypolicyviolation',event=>{document.documentElement.dataset.cspViolation=event.violatedDirective;});});
  const response=await page.request.get('/');const policy=response.headers()['content-security-policy'];expect(policy).toContain("default-src 'self'");expect(policy).not.toContain('unsafe-eval');expect(response.headers()['x-content-type-options']).toBe('nosniff');
  const fixture = await installFixture(page);
  await startEnglish(page);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex, nofollow');
  const a = page.getByTestId('speaker-a').getByRole('button');
  const b = page.getByTestId('speaker-b').getByRole('button');
  await hold(page, a);
  await expect.poll(() => fixture.countTarget('en')).toBeGreaterThan(0);
  expect(fixture.countTarget('ar')).toBe(0);
  fixture.translate('en', 'السلام عليكم', 'Hello', 'ar');
  await expect(page.getByTestId('source-a')).toHaveText('السلام عليكم');
  await expect(page.getByTestId('translation-b')).toHaveText('Hello');
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await page.keyboard.up('Space');
  await expect(page.locator('.speaker-status').filter({ hasText: /^Speaking$/ })).toHaveCount(1);
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  const duringPlayback = fixture.nonzeroCount();
  const beforePadding = fixture.count();
  await page.waitForTimeout(350);
  expect(fixture.nonzeroCount()).toBe(duringPlayback); // Live microphone stays gated; only synthetic zeros may continue.
  expect(fixture.count()).toBeGreaterThan(beforePadding);
  await ready(page);
  const beforeReplay = fixture.count();
  await page.getByRole('button', { name: 'Replay', exact: true }).click();
  await expect(page.locator('.speaker-status').filter({ hasText: /^Speaking$/ })).toHaveCount(1);
  await page.waitForTimeout(250);
  expect(fixture.count()).toBe(beforeReplay);
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await ready(page);

  await page.getByRole('button', { name: 'Mute translated audio', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Unmute translated audio', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__aloFixtureAudio.gains.some(gain => !window.__aloFixtureAudio.microphoneContexts.includes(gain.context as AudioContext) && gain.gain.value === 0))).toBe(true);
  await hold(page, b);
  await expect.poll(() => fixture.countTarget('ar')).toBeGreaterThan(0);
  fixture.translate('ar', 'Where is the entrance?', 'أين المدخل؟', 'en');
  await page.keyboard.up('Space');
  await expect(page.getByTestId('source-b')).toHaveText('Where is the entrance?');
  await expect(page.getByTestId('translation-a')).toHaveText('أين المدخل؟');
  await expect(page.getByTestId('speaker-b')).toHaveCSS('transform', 'matrix(-1, 0, 0, -1, 0, 0)');
  await mkdir('test-results/legacy-qa', { recursive: true });
  await page.screenshot({ path: 'test-results/legacy-qa/conversation-fixture-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  expect(await page.evaluate(()=>window.__aloFixtureAudio.microphones.every(stream=>stream.getTracks().every(track=>track.readyState==='ended')))).toBe(true);
  const pausedCount = fixture.count();
  await page.waitForTimeout(200);
  expect(fixture.count()).toBe(pausedCount);
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await ready(page);
  expect(fixture.requests).toBe(2);
  expect(await page.evaluate(()=>window.__aloFixtureAudio.microphones.length)).toBe(2);
  expect(await page.evaluate(()=>window.__aloFixtureAudio.microphones[1].getTracks().every(track=>track.readyState==='live'))).toBe(true);
  await page.getByRole('button', { name: 'Unmute translated audio', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mute translated audio', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'End', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start conversation', exact: true })).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','index, follow');
  expect(await page.locator('html').getAttribute('data-csp-violation')).toBeNull();expect(problems).toEqual([]);
  expect(await page.evaluate(() => window.__aloFixtureAudio.microphones.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
  const metrics = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '[]'), METRICS_STORAGE_KEY);
  expect(metrics[0]).toMatchObject({ provider: 'gemini', languageA: 'ar', languageB: 'en', sourceLanguage: 'ar', targetLanguage: 'en', mode: 'hold', outcome: 'completed' });
  expect(JSON.stringify(metrics)).not.toContain('السلام');
  expect(JSON.stringify(metrics)).not.toContain('entrance');
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await ready(page);
  await page.getByRole('button', { name: 'End', exact: true }).click();
});

test('Arabic/Mandarin fixture keeps source and translated captions on their language sides', async ({ page }) => {
  const fixture = await installFixture(page);
  await configureGemini(page, { a: 'ar', b: 'zh' });
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await page.getByRole('button', { name: 'Agree and start', exact: true }).click();
  await ready(page);
  await expect(page.getByTestId('speaker-b').getByRole('button')).toHaveAccessibleName('中文 — 点一下说话');
  await expect(page.getByTestId('speaker-b').locator('.processing-notice')).toHaveText('Google Gemini 将在沙特阿拉伯境外处理您的语音。');
  await hold(page, page.getByTestId('speaker-a').getByRole('button'));
  await expect.poll(() => fixture.countTarget('zh')).toBeGreaterThan(0);
  fixture.translate('zh', 'أين الفندق؟', '酒店在哪里？', 'ar', 0.3);
  await page.keyboard.up('Space');
  await expect(page.getByTestId('translation-b')).toHaveText('酒店在哪里？');
  await ready(page);
  await hold(page, page.getByTestId('speaker-b').getByRole('button'));
  await expect.poll(() => fixture.countTarget('ar')).toBeGreaterThan(0);
  fixture.translate('ar', '在这里。', 'إنه هنا.', 'zh-Hans', 0.3);
  await page.keyboard.up('Space');
  await expect(page.getByTestId('source-b')).toHaveText('在这里。');
  await expect(page.getByTestId('translation-a')).toHaveText('إنه هنا.');
  await page.getByRole('button', { name: 'End', exact: true }).click();
});

test('Arabic top panel preserves RTL and joined text under 180-degree rotation', async ({ page }) => {
  const fixture = await installFixture(page);
  await configureGemini(page, { a: 'en', b: 'ar' });
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await page.getByRole('button', { name: 'Agree and start', exact: true }).click();
  await ready(page);
  await hold(page, page.getByTestId('speaker-a').getByRole('button'));
  await expect.poll(() => fixture.countTarget('ar')).toBeGreaterThan(0);
  fixture.translate('ar', 'Peace be upon you. Where is the entrance?', 'السلام عليكم، أين المدخل؟', 'en', 0.3);
  await page.keyboard.up('Space');
  const top = page.getByTestId('speaker-b');
  await expect(top).toHaveAttribute('dir', 'rtl');
  await expect(top).toHaveCSS('direction', 'rtl');
  await expect(top).toHaveCSS('transform', 'matrix(-1, 0, 0, -1, 0, 0)');
  await expect(page.getByTestId('translation-b')).toHaveAttribute('lang', 'ar');
  await expect(page.getByTestId('translation-b')).toHaveText('السلام عليكم، أين المدخل؟');
  await ready(page);
  await mkdir('test-results/legacy-qa', { recursive: true });
  await page.screenshot({ path: 'test-results/legacy-qa/arabic-top-rotated-chromium-fixture.png', fullPage: true });
  await page.getByRole('button', { name: 'End', exact: true }).click();
});

test('connection failure offers reconnect and obtains fresh sessions', async ({ page }) => {
  const fixture = await installFixture(page);
  await startEnglish(page);
  fixture.disconnect('en');
  await expect(page.locator('.recovery-sheet').getByRole('button', { name: 'Reconnect', exact: true })).toBeVisible();
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await page.locator('.recovery-sheet').getByRole('button', { name: 'Reconnect', exact: true }).click();
  await ready(page);
  expect(fixture.requests).toBe(2);
  await page.getByRole('button', { name: 'End', exact: true }).click();
});

test('Auto fixture detects direction, gates audio playback and offers manual fallback', async ({ page }) => {
  const fixture = await installFixture(page);
  await startEnglish(page, true);
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await fixture.voice(true);
  await expect.poll(() => fixture.count()).toBeGreaterThan(0);
  expect(fixture.countTarget('ar')).toBeGreaterThan(0);
  expect(fixture.countTarget('en')).toBeGreaterThan(0);
  fixture.translate('en', 'مرحبا', 'Hello', 'ar', 1.2);
  await fixture.voice(false);
  await expect(page.getByTestId('translation-b')).toHaveText('Hello');
  await expect(page.locator('.speaker-status').filter({ hasText: /^Speaking$/ })).toHaveCount(1);
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  const sent = fixture.nonzeroCount();
  await fixture.voice(true); // Signal is present at the microphone while playback has capture gated.
  await page.waitForTimeout(300);
  expect(fixture.nonzeroCount()).toBe(sent);
  await fixture.voice(false);
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await fixture.voice(true);
  await expect.poll(() => fixture.nonzeroCount()).toBeGreaterThan(sent);
  fixture.source('en', 'bonjour', 'fr-FR');
  await expect(page.getByText('Speaker not identified.', { exact: true })).toBeVisible();
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await page.getByRole('button', { name: 'Use tap to talk', exact: true }).click();
  await ready(page);
  await fixture.voice(false);
  await page.getByRole('button', { name: 'End', exact: true }).click();
});

test('microphone permission denial is actionable and creates no provider sessions', async ({ page }) => {
  const fixture = await installFixture(page, { denied: true });
  await configureGemini(page);
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await page.getByRole('button', { name: 'Agree and start', exact: true }).click();
  await expect(page.getByText('Allow microphone access in your browser settings, then try again.', { exact: true })).toBeVisible();
  expect(fixture.requests).toBe(0);
  expect(fixture.sessions).toHaveLength(0);
});

async function assertLayout(page:Page, conversation=false){
  const viewport=page.viewportSize()!;
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  if(conversation){
    await page.locator('.conversation-center').evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished.catch(()=>{}))));
    const controls=page.locator('.session-controls button:visible');
    await expect(controls).toHaveCount(5);
    await expect(page.locator('.session-primary')).toHaveAccessibleName(/.+/);
    for(const control of await controls.all()){
      await expect(control).toHaveAttribute('aria-label',/.+/);
      if(!(await control.getAttribute('class'))?.includes('session-primary'))await expect(control).toHaveText('');
    }
    const buttons=page.locator('.conversation button:visible');
    for(let index=0;index<await buttons.count();index++){
      const box=await buttons.nth(index).boundingBox();expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1);expect(box!.x+box!.width).toBeLessThanOrEqual(viewport.width+1);
      expect(box!.y).toBeGreaterThanOrEqual(-1);expect(box!.y+box!.height).toBeLessThanOrEqual(viewport.height+1);
      // Composited translate/rotation can round a 48px/72px box by a few millionths.
      expect(box!.height+0.01).toBeGreaterThanOrEqual(48);
    }
    for(const side of ['a','b']){
      const button=page.getByTestId(`speaker-${side}`).locator('.hold-button');
      const box=await button.boundingBox();expect(box!.height+0.01).toBeGreaterThanOrEqual(72);
    }
  }
}

for(const locale of ['ar','en'] as const){
  for(const viewport of [{width:375,height:812},{width:1280,height:800}]){
    test(`overhaul visual matrix ${locale} ${viewport.width}x${viewport.height}`,async({page})=>{
      await page.setViewportSize(viewport);
      const problems:string[]=[];
      page.on('pageerror',error=>problems.push(error.message));
      page.on('console',message=>{if(message.type()==='error')problems.push(message.text());});
      const fixture=await installFixture(page);
      await page.addInitScript(({locale,key})=>{
        localStorage.setItem('alo.locale',locale);
        if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({provider:'gemini',a:'en',b:'ar',mode:'hold'}));
      },{locale,key:SETTINGS_STORAGE_KEY});
      let locked=true;
      await page.route('**/api/access',route=>{
        if(route.request().method()==='POST')locked=false;
        return route.fulfill({json:{access:!locked,providers:{openai:true,gemini:true}}});
      });
      const directory=overhaul;await mkdir(directory,{recursive:true});
      const shot=async(name:string,conversation=false)=>{
        await page.evaluate(async()=>{await Promise.all(Array.from(document.fonts,face=>face.load()));await document.fonts.ready;});await assertLayout(page,conversation);
        expect(await page.evaluate(()=>Array.from(document.fonts).filter(font=>font.status==='loaded').length)).toBeGreaterThanOrEqual(2);
        const path=`${directory}/${name}-${locale}-${viewport.width}x${viewport.height}.png`;
        if(process.env.UPDATE_QA==='1'||!existsSync(path))await page.screenshot({path,fullPage:!conversation,animations:'disabled',caret:'hide'});
      };
      await page.goto('/');
      const start=page.getByRole('button',{name:locale==='ar'?'ابدأ المحادثة':'Start conversation',exact:true});
      await expect(start).toBeEnabled();
      const startBox=await start.boundingBox();expect(startBox!.y+startBox!.height).toBeLessThanOrEqual(viewport.height);
      await shot('home');await start.click();await expect(page.locator('input[type=password]')).toBeVisible();await shot('passcode');
      await page.locator('input[type=password]').fill('fixture-only');await page.locator('form button[type=submit],form .start-button').click();
      await expect(page.getByRole('dialog')).toBeVisible();await shot('consent');
      await page.getByRole('button',{name:locale==='ar'?'أوافق وأبدأ':'Agree and start',exact:true}).click();await ready(page);await shot('conversation-idle',true);
      const talk=page.getByTestId('speaker-a').getByRole('button');await hold(page,talk);
      await expect.poll(()=>fixture.countTarget('ar')).toBeGreaterThan(0);
      fixture.source('ar','Where is the entrance?','en');await expect(page.getByTestId('source-a')).toHaveText('Where is the entrance?');await shot('conversation-listening',true);
      fixture.translate('ar','','أين المدخل؟ السلام عليكم.','en',1.5);await page.keyboard.up('Space');
      await expect(page.getByTestId('speaker-b')).toHaveAttribute('data-speaking','true');await shot('conversation-speaking',true);
      await ready(page);await shot('conversation-arabic-rotated',true);
      const caption=page.getByTestId('translation-b');await expect(caption).toHaveText('أين المدخل؟ السلام عليكم.');
      expect(await caption.evaluate(element=>parseFloat(getComputedStyle(element).lineHeight)/parseFloat(getComputedStyle(element).fontSize))).toBeCloseTo(1.35);
      await expect(page.getByTestId('speaker-b')).toHaveCSS('transform','matrix(-1, 0, 0, -1, 0, 0)');
      fixture.disconnect('ar');await expect(page.locator('.session-message')).toBeVisible();await shot('conversation-error',true);
      await page.getByRole('button',{name:locale==='ar'?'إنهاء':'End',exact:true}).click();
      await page.goto('/debug');await expect(page.locator('.utterance-list')).toBeVisible();await shot('debug');
      await page.goto('/privacy');await expect(page.locator('article')).toBeVisible();await shot('privacy');
      expect(problems).toEqual([]);
    });
  }
}

for(const viewport of [{width:320,height:568},{width:844,height:390}]){
  test(`overhaul compact controls ${viewport.width}x${viewport.height}`,async({page})=>{
    await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
    const fixture=await installFixture(page);await startEnglish(page);await assertLayout(page,true);
    await expect(page.getByTestId('speaker-a').getByRole('button')).toHaveCSS('transition-duration','0s');
    await hold(page,page.getByTestId('speaker-a').getByRole('button'));await expect.poll(()=>fixture.count()).toBeGreaterThan(0);
    fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',0.3);await page.keyboard.up('Space');await ready(page);await assertLayout(page,true);
    fixture.disconnect('en');await expect(page.locator('.session-message')).toBeVisible();await assertLayout(page,true);
    const path=`${overhaul}/compact-error-en-${viewport.width}x${viewport.height}.png`;
    if(process.env.UPDATE_QA==='1'||!existsSync(path))await page.screenshot({path});
  });
}

test('custom not found screen contains Arabic and English and returns Home',async({page})=>{
  await page.goto('/no-such-alo-page');
  await expect(page.getByRole('heading',{name:'الصفحة غير موجودة',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
  const path=`${overhaul}/not-found.png`;
  if(refreshQa||!existsSync(path))await page.screenshot({path});
  await page.getByRole('link',{name:'الرئيسية / Home',exact:true}).click();await expect(page.locator('.home')).toBeVisible();
});


test('idle pause shows each participant a native notice and resumes only on demand',async({page})=>{
  await page.clock.install();
  const fixture=await installFixture(page);await startEnglish(page);
  await page.clock.fastForward(600000);
  await expect(page.locator('.idle-notice[data-message-side=a]')).toHaveText('توقفت المحادثة لعدم النشاط. اضغط متابعة.');
  await expect(page.locator('.idle-notice[data-message-side=b]')).toHaveText('Paused due to inactivity. Tap Resume.');
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await expect(page.locator('.session-message .participant-message')).toHaveCount(2);
  await page.screenshot({path:'test-results/idle-notice.png'});
  await page.clock.fastForward(600000);expect(fixture.requests).toBe(1);
  await page.getByRole('button',{name:'Mute translated audio',exact:true}).click();
  expect(fixture.requests).toBe(1);await expect(page.getByRole('button',{name:'Resume',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(page);
  expect(fixture.requests).toBe(2);await expect(page.locator('.idle-notice')).toHaveCount(0);
  await page.getByRole('button',{name:'End',exact:true}).click();
});

test('tester gate distinguishes hourly global exhaustion from the per-IP wait',async({page})=>{
  await page.route('**/api/access',route=>route.request().method()==='GET'?route.fulfill({json:{access:false,providers:{openai:true,gemini:true}}}):route.fulfill({status:429,headers:{'Retry-After':'3600'},json:{error:'global_access_rate_limited'}}));
  await page.goto('/');await page.getByRole('button',{name:'English',exact:true}).click();
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();
  await page.getByLabel('Passcode',{exact:true}).fill('fixture-only');
  await page.getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Access attempt limit reached. Try in one hour.');
  await page.getByRole('button',{name:'Go back',exact:true}).click();
  await page.getByRole('button',{name:'العربية',exact:true}).click();
  await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();
  await page.getByLabel('رمز الدخول',{exact:true}).fill('fixture-only');
  await page.getByRole('button',{name:'دخول',exact:true}).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('بلغنا حد محاولات الدخول. حاول بعد ساعة.');
});


for(const locale of ['ar','en'] as const)for(const viewport of [{width:375,height:812},{width:1280,height:800}]){
 test(`installed shell screens ${locale} ${viewport.width}`,async({page,context})=>{
  await page.setViewportSize(viewport);
  await page.addInitScript(locale=>{localStorage.setItem('alo.locale',locale);Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile Safari/604.1'});},locale);
  await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}}));
  await page.goto('/');
  const shot=async(name:string)=>{await page.evaluate(()=>document.fonts.ready);await assertLayout(page);const path=`${overhaul}/${name}-${locale}-${viewport.width}x${viewport.height}.png`;if(process.env.UPDATE_QA==='1'||!existsSync(path))await page.screenshot({path,fullPage:true});};
  await expect(page.getByRole('button',{name:locale==='ar'?'تثبيت التطبيق':'Install app',exact:true})).toBeVisible();await shot('install-home');
  await page.getByRole('button',{name:locale==='ar'?'تثبيت التطبيق':'Install app',exact:true}).click();await expect(page.locator('.install-instructions')).toBeVisible();await shot('install-instructions');
  await page.getByRole('button',{name:locale==='ar'?'ليس الآن':'Not now',exact:true}).click();await page.reload();await expect(page.locator('.install-control')).toHaveCount(0);
  await page.evaluate(()=>Object.defineProperty(navigator,'userAgent',{value:'Instagram iPhone'}));
  // The online event refreshes capability detection without altering browser APIs.
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));await expect(page.getByRole('heading',{name:locale==='ar'?'افتح في Safari أو Chrome':'Open in Safari or Chrome'})).toBeVisible();await shot('inapp-browser');
  await page.goto('/offline.html');await expect(page.getByRole('heading',{name:locale==='ar'?'غير متصل':'Offline'})).toBeVisible();await shot('offline');
  void context;
 });
}

test('Android install prompt is user-triggered, one-shot, and hidden in standalone',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 Android Chrome/140 Mobile'}));await page.goto('/');await page.getByRole('button',{name:'English',exact:true}).click();
 await page.evaluate(()=>{const event=new Event('beforeinstallprompt',{cancelable:true});Object.assign(event,{prompt:async()=>{document.body.dataset.prompted='yes';},userChoice:Promise.resolve({outcome:'accepted'})});window.dispatchEvent(event);});
 expect(await page.locator('body').getAttribute('data-prompted')).toBeNull();await page.getByRole('button',{name:'Install app',exact:true}).click();await expect(page.locator('body')).toHaveAttribute('data-prompted','yes');await expect(page.locator('.install-control')).toHaveCount(0);
 await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));await page.reload();await expect(page.locator('.install-control')).toHaveCount(0);
});

test('safe area clears both facing controls and Android haptics distinguish accepted/refused holds',async({page})=>{
 await page.setViewportSize({width:375,height:812});
 await page.addInitScript(()=>{Object.defineProperty(navigator,'userAgent',{value:'Android Chrome Mobile'});navigator.vibrate=pattern=>{document.body.dataset.vibration=JSON.stringify(pattern);return true;};});
 const fixture=await installFixture(page);await startEnglish(page);
 await page.evaluate(()=>{document.documentElement.style.setProperty('--safe-top','44px');document.documentElement.style.setProperty('--safe-bottom','34px');});
 const top=await page.getByTestId('speaker-b').locator('.hold-button').boundingBox();const bottom=await page.getByTestId('speaker-a').locator('.hold-button').boundingBox();expect(top!.y).toBeGreaterThanOrEqual(44);expect(bottom!.y+bottom!.height).toBeLessThanOrEqual(812-34);
 await hold(page,page.getByTestId('speaker-a').getByRole('button'));await expect(page.locator('body')).toHaveAttribute('data-vibration','20');
 await page.getByTestId('speaker-b').getByRole('button').dispatchEvent('pointerdown',{pointerId:2});await expect(page.locator('body')).toHaveAttribute('data-vibration','[15,35,15]');
 await fixture.voice(false);await page.keyboard.up('Space');await page.getByRole('button',{name:'End',exact:true}).click();
});

test.describe('worker-enabled shell checks',()=>{
test.use({serviceWorkers:'allow'});
test('installed worker serves only the localized offline shell after a failed navigation',async({page,context})=>{
 await page.goto('/');await page.getByRole('button',{name:'English',exact:true}).click();await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>undefined));await page.reload();
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 await context.setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'Offline',exact:true})).toBeVisible();
 const cached=await page.evaluate(async()=>{const keys=await caches.keys();return (await Promise.all(keys.map(async key=>(await(await caches.open(key)).keys()).map(request=>new URL(request.url).pathname)))).flat();});
 expect(cached.every(path=>path.startsWith('/offline')||path==='/icon.svg')).toBe(true);await context.setOffline(false);
});


test('Chromium manifest installability check reports no errors',async({page,context})=>{
 await page.goto('/');await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>undefined));await page.reload();
 const cdp=await context.newCDPSession(page);await cdp.send('Page.enable');
 const manifest=await cdp.send('Page.getAppManifest');expect(manifest.errors).toEqual([]);
 const result=await cdp.send('Page.getInstallabilityErrors');expect(result.installabilityErrors).toEqual([]);
 await import('node:fs/promises').then(async fs=>{await fs.mkdir(overhaul,{recursive:true});await fs.writeFile(`${overhaul}/installability.json`,JSON.stringify({engine:'Chromium',context:'localhost production build, not a physical phone',manifestErrors:manifest.errors,installabilityErrors:result.installabilityErrors},null,2)+'\n');});
});

});


for(const locale of ['ar','en'] as const)for(const viewport of [{width:375,height:812},{width:1280,height:800}]){
 test(`terms and localized metadata ${locale} ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await page.addInitScript(locale=>localStorage.setItem('alo.locale',locale),locale);
  const response=await page.goto('/terms');expect(await response!.text()).toContain('شروط الاستخدام / Terms');
  await expect(page).toHaveTitle(locale==='ar'?'شروط الاستخدام · ألوو':'Terms · Aloo');
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content',locale==='ar'?'قواعد استخدام نسخة الاختبار وحدود الترجمة الصوتية.':'Use of the test version and limits of voice translation.');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','index, follow');
  await page.evaluate(()=>document.fonts.ready);await assertLayout(page);const path=`${overhaul}/terms-${locale}-${viewport.width}x${viewport.height}.png`;if(process.env.UPDATE_QA==='1'||!existsSync(path))await page.screenshot({path,fullPage:true});
  await page.getByRole('button',{name:locale==='ar'?'English':'العربية',exact:true}).click();await expect(page).toHaveTitle(locale==='ar'?'Terms · Aloo':'شروط الاستخدام · ألوو');
  await page.goto('/debug');await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex, nofollow');
 });
}

test('public crawler files exclude debug/API and passcode is noindex',async({page})=>{
 const sitemap=await(await page.request.get('/sitemap.xml')).text();expect(sitemap.match(/<loc>/g)).toHaveLength(3);expect(sitemap).toContain('/privacy</loc>');expect(sitemap).toContain('/terms</loc>');expect(sitemap).not.toMatch(/debug|api|offline/);
 const robots=await(await page.request.get('/robots.txt')).text();expect(robots).toContain('Disallow: /api/');expect(robots).toContain('Disallow: /debug');expect(robots).toContain('Sitemap: http://localhost:3000/sitemap.xml');
 await page.route('**/api/access',route=>route.fulfill({json:{access:false,providers:{openai:true,gemini:true}}}));await page.goto('/');
 await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex, nofollow');await expect(page).toHaveTitle('دخول المختبرين · ألوو');
 await page.getByRole('button',{name:'رجوع',exact:true}).click();await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','index, follow');
 await page.getByRole('link',{name:'الشروط',exact:true}).click();await expect(page).toHaveURL(/\/terms$/);
});

test('brand visual states cover focus, pending, errors, empty data and conversation controls', async ({ page, blockedNetwork }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installFixture(page);
  await page.addInitScript(() => localStorage.setItem('alo.locale', 'en'));
  let releaseAccess!: () => void;
  const accessGate = new Promise<void>(resolve => { releaseAccess = resolve; });
  let pendingAccess = true;
  let allowed = false;
  await page.route('**/api/access', async route => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ status: 401, json: { error: 'invalid_passcode' } });
      return;
    }
    if (pendingAccess) await accessGate;
    await route.fulfill({ json: { access: allowed, providers: {openai:true,gemini:true} } });
  });
  const directory = qaEvidencePath('brand',refreshQa);
  await mkdir(directory, { recursive: true });
  const shot = async (name: string, conversation = false) => {
    await page.evaluate(async () => {
      await Promise.all(Array.from(document.fonts, face => face.load()));
      await document.fonts.ready;
    });
    await assertLayout(page, conversation);
    if (conversation) await expect(page.locator('.conversation .brand')).toHaveCount(0);
    const path = `${directory}/${name}-en-375x812.png`;
    if (process.env.UPDATE_QA === '1' || !existsSync(path)) {
      await page.screenshot({ path, fullPage: !conversation, animations: 'disabled', caret: 'hide' });
    }
  };

  await page.goto('/');
  const start = page.getByRole('button', { name: 'Start conversation', exact: true });
  await expect(start).toBeDisabled();
  await expect(start).toHaveAttribute('aria-busy','true');
  await shot('home-pending');
  pendingAccess = false;
  releaseAccess();
  await expect(start).toBeEnabled();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'العربية', exact: true })).toBeFocused();
  await expect(page.locator(':focus-visible')).toHaveCount(1);
  await shot('home-keyboard-focus');

  await start.click();
  await page.getByLabel('Passcode', { exact: true }).fill('fixture-only');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('form').getByRole('alert')).toHaveText('Incorrect passcode.');
  await shot('passcode-error');

  await page.goto('/debug');
  await expect(page.locator('.empty')).toHaveText('No utterances recorded. Start a conversation to measure a provider.');
  await expect(page.getByRole('button', { name: 'Export CSV', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Clear', exact: true })).toHaveCount(0);
  await expect(page.locator('.debug-empty').getByRole('link', { name: 'Home', exact: true })).toBeVisible();
  await shot('debug-empty');

  allowed = true;
  await startEnglish(page);
  await page.getByRole('button', { name: 'Mute translated audio', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Unmute translated audio', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await shot('conversation-muted', true);
  await page.getByRole('button', { name: 'Unmute translated audio', exact: true }).click();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toBeEnabled();
  await expect(page.locator('.speaker-status').first()).toHaveText('Paused');
  await shot('conversation-paused', true);
  await page.getByRole('button', { name: 'End', exact: true }).click();

  await chooseAuto(page);
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await expect(page.locator('.speaker-status').first()).toHaveText('Listening');
  await expect(page.locator('.auto-indicator')).toHaveCount(2);
  await shot('conversation-auto', true);
  await page.getByRole('button', { name: 'End', exact: true }).click();
  expect(blockedNetwork).toEqual([]);
});

test('hold starts synchronously even when pointer capture throws and ignores another pointer',async({page,blockedNetwork})=>{
  const problems:string[]=[];page.on('pageerror',error=>problems.push(error.message));
  await installFixture(page);await startEnglish(page);
  await page.evaluate(()=>{
    const original=HTMLButtonElement.prototype.setPointerCapture;
    HTMLButtonElement.prototype.setPointerCapture=function(pointerId){if(this.classList.contains('hold-button'))throw new DOMException('Fixture capture failure','NotFoundError');return original.call(this,pointerId);};
    document.addEventListener('pointerdown',event=>{if((event.target as Element).closest('.hold-button'))document.documentElement.dataset.holdSameEvent=String(window.__aloFixtureAudio.microphones.at(-1)?.getAudioTracks()[0]?.enabled);});
  });
  const button=page.getByTestId('speaker-a').getByRole('button');
  await button.dispatchEvent('pointerdown',{pointerId:41,pointerType:'touch',button:0});
  await expect(page.locator('html')).toHaveAttribute('data-hold-same-event','true');
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture','pointerout','pointermove'])await button.dispatchEvent(type,{pointerId:42,pointerType:'touch',button:0,clientX:-10,clientY:-10});
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await button.dispatchEvent('pointerup',{pointerId:41,pointerType:'touch'});
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await page.getByRole('button',{name:'End',exact:true}).click();expect(problems).toEqual([]);expect(blockedNetwork).toEqual([]);
});

for(const ending of ['pointerup','pointercancel','lostpointercapture','pointerout','blur'] as const)test(`owning ${ending} ends hold even without native pointer capture`,async({page,blockedNetwork})=>{
  await installFixture(page);await startEnglish(page);
  const button=page.getByTestId('speaker-a').getByRole('button');await button.focus();
  await button.dispatchEvent('pointerdown',{pointerId:51,pointerType:'touch',button:0});
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  if(ending==='blur')await button.evaluate(element=>element.blur());
  else await button.dispatchEvent(ending,{pointerId:51,pointerType:'touch',relatedTarget:null});
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

test('moving outside a captured rotated talk button ends its hold',async({page,blockedNetwork})=>{
  await installFixture(page);await startEnglish(page);
  const button=page.getByTestId('speaker-b').getByRole('button');const box=await button.boundingBox();if(!box)throw new Error('Missing talk button');
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  expect(await button.evaluate(element=>element.hasPointerCapture(1))).toBe(true);
  await page.mouse.move(box.x+box.width/2,box.y+box.height+4);
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');await page.mouse.up();
  await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

for(const layout of ['upright','face-to-face'] as const)test(`talk accessible names include language and action in ${layout}`,async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await startEnglish(page);
  if(layout==='upright')await page.getByRole('button',{name:'Upright view',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-layout',layout);
  const buttonA=page.getByTestId('speaker-a').getByRole('button');
  const buttonB=page.getByTestId('speaker-b').getByRole('button');
  const names=async(a:string,b:string)=>{
    for(const [button,name] of [[buttonA,a],[buttonB,b]] as const){
      await expect(button).toHaveAccessibleName(name);
      expect(name).toContain((await button.innerText()).trim());
    }
  };
  const readyNames=['العربية — اضغط للتحدث','English — Tap to talk'] as const;
  const pausedNames=['العربية — متوقف مؤقتًا','English — Paused'] as const;
  await names(...readyNames);
  await expect(page.locator('.processing-notice[lang=ar], :lang(ar) > .processing-notice')).toHaveText('تعالج Google Gemini صوتك خارج السعودية.');
  await expect(page.locator('.processing-notice[lang=en], :lang(en) > .processing-notice')).toHaveText('Google Gemini processes your audio outside Saudi Arabia.');
  for(const provider of await page.locator('.processing-notice bdi').all())await expect(provider).toHaveAttribute('dir','ltr');
  await buttonA.click({delay:25});
  await names('العربية — اضغط للإنهاء','English — Wait for translation');
  await buttonA.click({delay:25});await ready(page);
  await hold(page,buttonA);
  await names('العربية — يستمع','English — Wait for translation');
  await expect.poll(()=>fixture.countTarget('en')).toBeGreaterThan(0);
  fixture.translate('en','مرحبا','Hello','ar',2);await page.keyboard.up('Space');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');
  await expect(page.getByTestId(layout==='upright'?'listener-translation':'translation-b')).toHaveText('Hello');
  await names(...readyNames);
  await page.getByRole('button',{name:'Pause',exact:true}).click();await names(...pausedNames);
  await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(page);fixture.disconnect('en');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','error');await names(...pausedNames);
  await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

test('OpenAI setup failure keeps localized recovery without a stale speaking invitation',async({page,blockedNetwork})=>{
  await installFixture(page);await configureGemini(page,{a:'en',b:'zh'});
  await page.goto('/settings');await page.getByRole('button',{name:'GPT',exact:true}).click();await page.getByRole('link',{name:'Home',exact:true}).click();
  await page.route('**/api/session',route=>route.fulfill({status:503,json:{error:'provider_not_configured'}}));
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();await page.getByRole('button',{name:'Agree and start',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','error');
  await expect(page.locator('.first-turn')).toHaveCount(0);
  await expect(page.locator('[data-message-side=a]')).toHaveText('Translation is not configured yet.');
  await expect(page.locator('[data-message-side=b]')).toHaveText('翻译服务尚未开放。');
  await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

test('both facing panels retain waiting feedback and a new voiced Hold renews its direction',async({page,blockedNetwork})=>{
  await page.clock.install();const fixture=await installFixture(page);await startEnglish(page);
  const conversation=page.locator('.conversation');const button=page.getByTestId('speaker-a').getByRole('button');
  await hold(page,button);await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(0);
  await page.keyboard.up('Space');await fixture.voice(false);await expect(conversation).toHaveAttribute('data-phase','translating');
  const waiting=page.locator('.speaker[data-waiting=true] .hold-button');
  await expect(waiting).toHaveCount(1);await expect(waiting).toHaveText('العربية');
  await expect(waiting).toHaveAccessibleName('العربية — اضغط للتحدث');
  await expect(page.locator('.translation-wait')).toHaveText('Translation is coming…');
  for(const pill of await page.locator('.speaker .hold-button').all())await expect(pill).toHaveAttribute('aria-disabled','false');
  for(const button of await waiting.all())await expect(button).toHaveAttribute('aria-disabled','false');
  await expect(page.locator('.processing-notice')).toHaveCount(0);
  await expect(conversation).toHaveAttribute('data-transfer-active','true');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(page.locator('.voice-transfer')).toHaveCSS('transform','none');
  await page.clock.fastForward(13000);
  const notice=page.locator('.session-message');await expect(notice.locator('[lang=en]')).toHaveText('No translated audio arrived. Try speaking again.');
  await expect(notice.getByRole('button')).toHaveCount(0);await expect(page.getByRole('button',{name:'Pause',exact:true})).toBeEnabled();
  const beforeRetry=fixture.nonzeroCount();await hold(page,button);await expect(notice).toHaveCount(0);
  await expect.poll(fixture.nonzeroCount).toBeGreaterThan(beforeRetry);expect(fixture.requests).toBe(2);
  await page.keyboard.up('Space');await page.getByRole('button',{name:'End',exact:true}).click();
  await expect(page.getByRole('button',{name:'Start conversation',exact:true})).toBeFocused();expect(blockedNetwork).toEqual([]);
});

test('speaking limit preserves pending translation and lets Hold start its next turn',async({page,blockedNetwork})=>{
  await page.clock.install();const fixture=await installFixture(page);await startEnglish(page);
  const button=page.getByTestId('speaker-a').getByRole('button');await hold(page,button);
  await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(0);
  await page.clock.fastForward(60001);await fixture.voice(false);await page.keyboard.up('Space');
  const notice=page.locator('.session-message');await expect(notice.locator('[lang=en]')).toHaveText('Speaking limit reached. Continue in a new turn.');
  await expect(notice.getByRole('button')).toHaveCount(0);
  fixture.translate('en','مرحبا','Hello','ar',0.3);await expect(page.getByTestId('translation-b')).toHaveText('Hello');
  await ready(page);const beforeRetry=fixture.nonzeroCount();await hold(page,button);await expect(notice).toHaveCount(0);
  await expect.poll(fixture.nonzeroCount).toBeGreaterThan(beforeRetry);expect(fixture.requests).toBe(2);
  await page.keyboard.up('Space');await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

test('first Home paint keeps the Start label and Terms gives privacy a full touch target',async({page,blockedNetwork})=>{
  let release!:()=>void;const wait=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/api/access',async route=>{await wait;await route.fulfill({json:{access:false,providers:{openai:true,gemini:true}}});});
  await page.goto('/');const start=page.getByRole('button',{name:'ابدأ المحادثة',exact:true});
  await expect(start).toHaveAttribute('aria-busy','true');await expect(start).toBeDisabled();release();await expect(start).toBeEnabled();
  await start.click();await page.getByLabel('رمز الدخول',{exact:true}).fill('fixture-only');await page.getByRole('button',{name:'دخول',exact:true}).click();
  await expect(page.locator('.consent-facts bdi[dir=ltr]')).toHaveText(['OpenAI','Google','Google']);
  await expect(page.locator('.consent-facts p').nth(1)).toContainText('النص العربي المترجم إلى نموذج ثانٍ من Google');
  await page.goto('/terms');const privacy=page.locator('article a[href="/privacy"]');await expect(privacy).toBeVisible();
  expect((await privacy.boundingBox())!.height).toBeGreaterThanOrEqual(48);expect(blockedNetwork).toEqual([]);
});
