import { test, expect } from './browser-fixtures';

const stored = (page: import('@playwright/test').Page) => page.evaluate(() => ({
  settings: JSON.parse(localStorage.getItem('alo.settings.v2') ?? 'null'),
  tuning: JSON.parse(localStorage.getItem('alo.tuning.v1') ?? 'null'),
  voice: localStorage.getItem('alo.arabic-voice'),
}));

test('a failed preference read leaves the saved choice intact and lets the user retry', async ({page}) => {
  await page.addInitScript(() => localStorage.setItem('alo.locale', 'en'));
  await page.goto('/settings');
  const auto = page.getByRole('button', {name:'Auto', exact:true});
  await expect(auto).toBeEnabled();
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'alo.settings.v2') {
        Storage.prototype.getItem = original;
        throw new DOMException('Storage unavailable', 'SecurityError');
      }
      return original.call(this, key);
    };
  });
  await auto.click();
  const error = page.getByRole('main').getByRole('alert');
  await expect(error).toContainText('Settings could not be saved');
  await expect(auto).toHaveAttribute('aria-pressed', 'false');
  await auto.click();
  await expect(auto).toHaveAttribute('aria-pressed', 'true');
  await expect(error).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('each Settings choice changes only itself and survives a reload', async ({ page, blockedNetwork }) => {
  await page.addInitScript(() => localStorage.setItem('alo.locale', 'en'));
  await page.route('**/api/access', route => route.fulfill({ json: { access: true, providers: { openai: true, gemini: true, 'gpt-live': true } } }));
  await page.goto('/');
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('.settings-version')).toHaveText(/^Version 1\.2 · \S+$/);

  const group = (name: string) => page.getByRole('group', { name, exact: true });
  const pick = async (groupName: string, option: string) => {
    await group(groupName).getByRole('button', { name: option, exact: true }).click();
    await expect(group(groupName).getByRole('button', { name: option, exact: true })).toHaveAttribute('aria-pressed', 'true');
  };
  // Arabic is one side by default: GPT cannot be chosen, the other two can.
  await expect(group('Translation service').getByRole('button', { name: 'GPT', exact: true })).toBeDisabled();
  await expect(page.getByText('GPT cannot translate to or from Arabic.')).toBeVisible();

  const steps: [string, string][] = [
    ['Translation service', 'GPT Voice'], ['Speaking mode', 'Auto'], ['Arabic voice', 'Live'],
    ['Quiet before translating', '1.5 s'], ['Quiet after an unfinished sentence', 'Off'],
    ['Quiet in Auto mode', '1.2 s'], ['Gemini turn ending', 'Adaptive'],
    ['Even out volume', 'Off'], ['GPT Voice speaker', 'Marin'],
  ];
  let before = await stored(page);
  for (const [name, option] of steps) {
    await pick(name, option);
    const after = await stored(page);
    // Exactly one stored value moved, and nothing else in the same record.
    const changed = (['settings', 'tuning', 'voice'] as const).filter(key => JSON.stringify(before[key]) !== JSON.stringify(after[key]));
    expect(changed, name).toHaveLength(1);
    if (changed[0] !== 'voice') {
      const a = before[changed[0]] ?? { tapQuietMs: 2500, tapUnfinishedMs: 4000, autoQuietMs: 600, geminiTail: 'fixed', levelVolume: 'on', gptVoice: 'gleam' }, b = after[changed[0]];
      expect(Object.keys(b).filter(key => a[key] !== b[key]), name).toHaveLength(1);
    }
    before = after;
  }
  expect(before.settings).toEqual({ provider: 'gpt-live', a: 'ar', b: 'en', mode: 'auto' });
  expect(before.tuning).toEqual({ tapQuietMs: 1500, tapUnfinishedMs: 0, autoQuietMs: 1200, geminiTail: 'adaptive', levelVolume: 'off', gptVoice: 'marin' });
  expect(before.voice).toBe('live');

  await page.reload();
  for (const [name, option] of steps) await expect(group(name).getByRole('button', { name: option, exact: true })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Restore default timing', exact: true }).click();
  const reset = await stored(page);
  // Restoring timing leaves the sound choices alone.
  expect(reset.tuning).toEqual({ tapQuietMs: 2500, tapUnfinishedMs: 4000, autoQuietMs: 600, geminiTail: 'fixed', levelVolume: 'off', gptVoice: 'marin' });
  expect(reset.settings).toEqual(before.settings);
  expect(reset.voice).toBe('live');
  expect(blockedNetwork).toEqual([]);
});

test('a tampered saved value falls back for that choice only, and GPT is offered for a pair it supports', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('alo.locale', 'ar');
    localStorage.setItem('alo.settings.v2', JSON.stringify({ provider: 'gemini', a: 'en', b: 'fr', mode: 'hold' }));
    localStorage.setItem('alo.tuning.v1', JSON.stringify({ tapQuietMs: 1, tapUnfinishedMs: 5000, autoQuietMs: '<img>', geminiTail: 'adaptive' }));
  });
  await page.route('**/api/access', route => route.fulfill({ json: { access: true, providers: { openai: true, gemini: true, 'gpt-live': false } } }));
  await page.goto('/settings');
  await expect(page.locator('main')).toHaveAttribute('dir', 'rtl');
  const group = (name: string) => page.getByRole('group', { name, exact: true });
  await expect(group('السكوت قبل الترجمة').getByRole('button', { name: '2.5 ث', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(group('السكوت بعد جملة غير مكتملة').getByRole('button', { name: '5 ث', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(group('السكوت في الوضع التلقائي').getByRole('button', { name: '0.6 ث', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const service = group('خدمة الترجمة');
  await expect(service.getByRole('button', { name: 'GPT Voice', exact: true })).toBeDisabled();
  await service.getByRole('button', { name: 'GPT', exact: true }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('alo.settings.v2')!))).toEqual({ provider: 'openai', a: 'en', b: 'fr', mode: 'hold' });
});
