import { test, expect } from './browser-fixtures';

for (const example of [
  { locale: 'ar', header: '600', seconds: 600 },
  { locale: 'en', header: '3600', seconds: 3600 },
  { locale: 'en', header: '-1', seconds: 600 },
  { locale: 'en', header: null, seconds: 600 },
] as const) test(`access ${example.locale} waits for ${example.header ?? 'missing'} Retry-After before a manual retry`, async ({ page, blockedNetwork }) => {
  const ar = example.locale === 'ar';
  let posts = 0;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-11-13T00:00:00Z') });
  await page.addInitScript(locale => localStorage.setItem('alo.locale', locale), example.locale);
  await page.route('**/api/access', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { access: false, providers: { openai: true, gemini: true } } });
    posts++;
    return route.fulfill({ status: posts === 1 ? 429 : 401, headers: example.header ? { 'Retry-After': example.header } : {}, json: { error: posts === 1 ? 'rate_limited' : 'invalid_passcode' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: ar ? 'ابدأ المحادثة' : 'Start conversation', exact: true }).click();
  await page.clock.pauseAt(new Date('2026-11-13T00:01:00Z'));
  const input = page.getByLabel(ar ? 'رمز الدخول' : 'Passcode', { exact: true });
  const submit = page.getByRole('button', { name: ar ? 'دخول' : 'Continue', exact: true });
  await input.fill('fixture-only');
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(page.locator('form').getByRole('alert')).toHaveText(example.seconds === 3600 ? 'Access attempt limit reached. Try in one hour.' : ar ? 'محاولات كثيرة. حاول بعد ١٠ دقائق.' : 'Too many attempts. Try in 10 minutes.');
  // Even an explicitly dispatched submit event cannot bypass the disabled UI.
  await page.locator('form').dispatchEvent('submit');
  await input.press('Enter');
  await page.clock.fastForward((example.seconds - 1) * 1000);
  await expect(submit).toBeDisabled();
  expect(posts).toBe(1);
  await page.clock.fastForward(1000);
  await expect(submit).toBeEnabled();
  expect(posts).toBe(1); // No automatic request at expiry.
  await submit.click();
  await expect(page.locator('form').getByRole('alert')).toHaveText(ar ? 'رمز الدخول غير صحيح.' : 'Incorrect passcode.');
  expect(posts).toBe(2);
  await expect(submit).toBeEnabled();
  expect(blockedNetwork).toEqual([]);
});

test('Back remains available during an access cooldown and leaves no automatic retry', async ({ page, blockedNetwork }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-11-13T00:00:00Z') });
  let posts = 0;
  await page.route('**/api/access', route => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { access: false, providers: { openai: true, gemini: true } } });
    posts++;
    return route.fulfill({ status: 429, headers: { 'Retry-After': '600' }, json: { error: 'rate_limited' } });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'ابدأ المحادثة', exact: true }).click();
  await page.clock.pauseAt(new Date('2026-11-13T00:01:00Z'));
  await page.getByLabel('رمز الدخول', { exact: true }).fill('fixture-only');
  await page.getByRole('button', { name: 'دخول', exact: true }).click();
  await expect(page.getByRole('button', { name: 'دخول', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'رجوع', exact: true }).click();
  await expect(page.locator('.access-form')).toHaveCount(0);
  await page.clock.fastForward(600000);
  await expect(page.getByRole('button', { name: 'ابدأ المحادثة', exact: true })).toBeVisible();
  expect(posts).toBe(1);
  expect(blockedNetwork).toEqual([]);
});

test('404 puts the selected language first and retains both recovery translations', async ({ page, blockedNetwork }) => {
  await page.addInitScript(() => localStorage.setItem('alo.locale', 'en'));
  await page.goto('/missing-design-fixture');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  await expect(page.locator('.recovery-secondary')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('.recovery-secondary').getByRole('heading')).toHaveText('الصفحة غير موجودة');
  await expect(page.getByRole('link', { name: 'الرئيسية / Home', exact: true })).toHaveAttribute('href', '/');
  expect(blockedNetwork).toEqual([]);
});
