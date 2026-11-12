import { readFile } from 'node:fs/promises';
import { test, expect } from './browser-fixtures';
import { METRICS_STORAGE_KEY, metricsToCsv, type UtteranceMetric } from '../src/core/metrics';

const rows: UtteranceMetric[] = [
  { id: 'fixture-completed', startedAt: '2026-11-12T10:00:00Z', provider: 'gemini', languageA: 'en', languageB: 'ar', sourceLanguage: 'en', targetLanguage: 'ar', mode: 'hold', firstSourceCaptionMs: 17, firstTranslatedCaptionMs: 123, firstAudioReceivedMs: 234, playbackOnsetMs: 456, endToAudioMs: 198, audioSecondsSent: 3.25, muted: false, outcome: 'completed' },
  { id: 'fixture-empty', startedAt: '2026-11-12T10:01:00Z', provider: 'gemini', languageA: 'en', languageB: 'ar', sourceLanguage: null, targetLanguage: null, mode: 'hold', firstSourceCaptionMs: null, firstTranslatedCaptionMs: null, firstAudioReceivedMs: null, playbackOnsetMs: null, endToAudioMs: null, audioSecondsSent: 1.5, muted: true, outcome: 'no_output' },
];

for (const locale of ['ar', 'en'] as const) test(`debug ${locale} keeps the comparison clear and details, export, clear and Home accessible`, async ({ page, blockedNetwork }) => {
  const ar = locale === 'ar';
  await page.setViewportSize({ width: 375, height: 812 });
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
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toBeEnabled();
  const home = page.getByRole('link', { name: ar ? 'الرئيسية' : 'Home', exact: true });
  await expect(home).toHaveCount(1);
  await expect(home).toHaveClass(/recovery-action/);
  await expect(home).toHaveAttribute('href', '/');
  expect(await page.evaluate(key => localStorage.getItem(key), METRICS_STORAGE_KEY)).toBeNull();
  await home.click();
  await expect(page.getByRole('button', { name: ar ? 'ابدأ المحادثة' : 'Start conversation', exact: true })).toBeVisible();
  expect(blockedNetwork).toEqual([]);
});
