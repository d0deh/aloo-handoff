import { readFile } from 'node:fs/promises';
import { test, expect } from './browser-fixtures';
import { METRICS_STORAGE_KEY, metricsToCsv, type UtteranceMetric } from '../src/core/metrics';
import { hold, installFixture, ready, startEnglish, tone } from './conversation-fixture';

const rows: UtteranceMetric[] = [
  { id: 'fixture-completed', startedAt: '2026-11-12T10:00:00Z', provider: 'gemini', languageA: 'en', languageB: 'ar', sourceLanguage: 'en', targetLanguage: 'ar', mode: 'hold', firstSourceCaptionMs: 17, firstTranslatedCaptionMs: 123, firstAudioReceivedMs: 234, playbackOnsetMs: 456, endToAudioMs: 198, audioSecondsSent: 3.25, muted: false, outcome: 'completed' },
  { id: 'fixture-empty', startedAt: '2026-11-12T10:01:00Z', provider: 'gemini', languageA: 'en', languageB: 'ar', sourceLanguage: null, targetLanguage: null, mode: 'hold', firstSourceCaptionMs: null, firstTranslatedCaptionMs: null, firstAudioReceivedMs: null, playbackOnsetMs: null, endToAudioMs: null, audioSecondsSent: 1.5, muted: true, outcome: 'no_output' },
];

test('Debug shows fallback codes for only the last ten Arabic turns',async({page,blockedNetwork})=>{
  await page.addInitScript(({key,base})=>{
    localStorage.setItem('alo.locale','en');
    const arabic=Array.from({length:11},(_,i)=>({...base,id:'ar-'+i,playbackVoice:'live',speechFailure:i?'minute_limit':'daily_limit'}));
    localStorage.setItem(key,JSON.stringify([...arabic,{...base,id:'en',targetLanguage:'en',speechFailure:'http_429'}]));
  },{key:METRICS_STORAGE_KEY,base:rows[0]});
  await page.goto('/debug');
  const codes=page.getByTestId('arabic-fallback');
  await expect(codes).toHaveCount(10);
  await expect(codes).toHaveText(Array(10).fill('minute_limit'));
  await expect(codes.first()).toHaveAttribute('dir','ltr');
  expect(blockedNetwork).toEqual([]);
});

test('Arabic voice defaults to Saudi, honors saved Live, and speaks the current Arabic sentence', async ({ page, blockedNetwork }) => {
  await page.addInitScript(() => localStorage.setItem('alo.locale','en'));
  const fixture = await installFixture(page,{defaultArabicVoice:true});
  const requests: unknown[] = [];
  await page.route('**/api/arabic-voice', async route => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status:200, contentType:'audio/pcm;rate=24000', body:Buffer.from(tone(1.5),'base64') });
  });
  await page.goto('/settings');
  const voice = page.getByRole('group',{name:'Arabic voice',exact:true});
  await expect(voice.getByRole('button',{name:'Saudi',exact:true})).toHaveAttribute('aria-pressed','true');
  await voice.getByRole('button',{name:'Live',exact:true}).click();
  await page.reload();
  await expect(voice.getByRole('button',{name:'Live',exact:true})).toHaveAttribute('aria-pressed','true');
  await voice.getByRole('button',{name:'Saudi',exact:true}).click();
  await page.reload();
  await expect(voice.getByRole('button',{name:'Saudi',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'العربية',exact:true}).click();
  await expect(page.getByRole('group',{name:'الصوت العربي',exact:true}).getByRole('button',{name:'سعودي',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'English',exact:true}).click();

  await startEnglish(page);
  await hold(page,page.getByTestId('speaker-b').locator('.hold-button'));
  await expect.poll(()=>fixture.countTarget('ar')).toBeGreaterThan(0);
  await fixture.voice(false);
  await page.keyboard.up('Space');
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('ar','Where is the entrance?','وين المدخل؟','en',.2);
  await expect(page.getByTestId('listener-translation')).toHaveText('وين المدخل؟');
  await ready(page);
  await page.getByRole('button',{name:'Replay',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');
  expect(requests).toEqual([{text:'وين المدخل؟'}]);
  expect(blockedNetwork).toEqual([]);
});

for (const locale of ['ar', 'en'] as const) test(`debug ${locale} keeps the comparison clear and details, export, clear and Home accessible`, async ({ page, blockedNetwork }) => {
  const ar = locale === 'ar';
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(({ locale, rows, key }) => {
    localStorage.setItem('alo.locale', locale);
    if (!sessionStorage.getItem('debug-fixture-seeded')) {
      localStorage.setItem(key, JSON.stringify(rows));
      sessionStorage.setItem('debug-fixture-seeded', 'yes');
    }
  }, { locale, rows, key: METRICS_STORAGE_KEY });
  await page.route('**/api/access', route => route.fulfill({ json: { access: true, providers: { openai: true, gemini: true } } }));
  await page.goto('/debug');
  await expect(page.locator('main')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
  await expect(page.getByRole('heading', { name: ar ? 'مقارنة الخدمات' : 'Provider comparison', exact: true })).toBeVisible();
  await expect(page.locator('.metric-group .metric-grid')).toHaveCount(1);
  await expect(page.locator('.metric-group .metric-grid dd > bdi')).toHaveText(['17 ms', '123 ms', '234 ms', '456 ms']);
  const records = page.locator('.utterance-record');
  await expect(records).toHaveCount(2);
  for (const record of await records.all()) {
    await expect(record.locator('summary')).toBeVisible();
    await expect(record.locator('.utterance-body')).toBeHidden();
  }
  const completed = records.last();
  await completed.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(completed).toHaveAttribute('open', '');
  await expect(completed.locator('.metric-grid dt')).toHaveText(ar ? ['النص الأصلي', 'النص المترجم', 'وصول الصوت', 'بدء التشغيل'] : ['Source caption', 'Translated caption', 'Audio received', 'Playback onset']);
  await expect(completed.locator('.metric-grid dd')).toHaveText(['17 ms', '123 ms', '234 ms', '456 ms']);
  await expect(completed.locator('.utterance-details')).toContainText('3.25 s');
  await expect(completed.locator('.utterance-details')).toContainText('198 ms');
  await expect(completed.locator('.utterance-details')).toContainText(ar ? 'مسموع' : 'Audible');
  await completed.locator('summary').press('Enter');
  await expect(completed.locator('.utterance-body')).toBeHidden();
  await records.first().locator('summary').click();
  await expect(records.first().locator('.metric-grid dd')).toHaveText(['—', '—', '—', '—']);
  await expect(records.first().locator('.utterance-details')).toContainText(ar ? 'مكتوم' : 'Muted');
  await expect(records.first().locator('summary')).toContainText(ar ? 'لا صوت' : 'No audio');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: ar ? 'تصدير CSV' : 'Export CSV', exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^alo-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(await readFile((await file.path())!, 'utf8')).toBe('\uFEFF' + metricsToCsv(rows));
  await page.getByRole('button', { name: ar ? 'مسح' : 'Clear', exact: true }).click();
  await expect(records).toHaveCount(0);
  await expect(page.locator('.debug-actions')).toHaveCount(0);
  await expect(page.getByRole('link', { name: ar ? 'الإعدادات' : 'Settings', exact: true })).toHaveAttribute('href', '/settings');
  const home = page.getByRole('link', { name: ar ? 'الرئيسية' : 'Home', exact: true });
  await expect(home).toHaveCount(1);
  await expect(home).toHaveClass(/recovery-action/);
  await expect(home).toHaveAttribute('href', '/');
  expect(await page.evaluate(key => localStorage.getItem(key), METRICS_STORAGE_KEY)).toBeNull();
  await home.click();
  await expect(page.getByRole('button', { name: ar ? 'ابدأ المحادثة' : 'Start conversation', exact: true })).toBeVisible();
  expect(blockedNetwork).toEqual([]);
});

for(const locale of ['ar','en'] as const)for(const theme of ['dark','light'] as const)test(`debug single ${locale} ${theme} shows each metric once and keeps its disclosure aligned at 320`,async({page,blockedNetwork})=>{
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(({locale,theme,row,key})=>{
    localStorage.setItem('alo.locale',locale);localStorage.setItem('alo.theme',theme);localStorage.setItem(key,JSON.stringify([row]));
  },{locale,theme,row:rows[0],key:METRICS_STORAGE_KEY});
  await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}}));
  await page.goto('/debug');await expect(page.locator('.utterance-record')).toHaveCount(1);await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:test.info().outputPath('debug-single.png'),fullPage:true});
  await expect(page.locator('.metric-group')).toHaveCount(0);
  const record=page.locator('.utterance-record'),summary=record.locator('summary');
  await expect(record).toHaveAttribute('open','');await expect(page.locator('.metric-grid dd')).toHaveText(['17 ms','123 ms','234 ms','456 ms']);
  const box=await summary.boundingBox();expect(box!.height).toBeGreaterThanOrEqual(48);
  const aligned=await summary.evaluate(element=>{
    const icon=element.querySelector('svg')!.getBoundingClientRect(),label=element.querySelector('.utterance-label')!.getBoundingClientRect(),own=element.getBoundingClientRect();
    return {inside:icon.top>=own.top&&icon.bottom<=own.bottom,aligned:Math.abs(icon.top+icon.height/2-(label.top+label.height/2))<1,separate:icon.right<=label.left||label.right<=icon.left};
  });expect(aligned).toEqual({inside:true,aligned:true,separate:true});
  await summary.focus();await summary.press('Enter');await expect(record).not.toHaveAttribute('open','');
  await summary.press('Space');await expect(record).toHaveAttribute('open','');
  await page.getByRole('button',{name:locale==='ar'?'English':'العربية',exact:true}).click();
  await expect(page.locator('main')).toHaveAttribute('dir',locale==='ar'?'ltr':'rtl');await expect(record).toHaveAttribute('open','');
  await expect(page.locator('.metric-grid dt')).toHaveText(locale==='ar'?['Source caption','Translated caption','Audio received','Playback onset']:['النص الأصلي','النص المترجم','وصول الصوت','بدء التشغيل']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(blockedNetwork).toEqual([]);
});
