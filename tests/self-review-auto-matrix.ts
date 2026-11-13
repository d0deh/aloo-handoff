import { expect } from './browser-fixtures';
import type { MatrixHarness } from './redesign-matrix.spec';

// Supplement the full shell/Hold matrix with Auto's distinct listening and
// playback controls, using the same real audio graph and intercepted packets.
export async function runAutoMatrix({ page, fixture, options, capture }: MatrixHarness) {
  const ar = options.locale === 'ar';
  const conversation = page.locator('.conversation');
  const shot = (state: string) => capture(`auto-${state}`, { fullPage: false });
  const phase = (value: string) => expect(conversation).toHaveAttribute('data-phase', value);
  await page.goto('/');
  await expect(page.locator('.home-start')).toBeEnabled();
  await page.getByRole('button', { name: ar ? 'تلقائي' : 'Auto', exact: true }).click();
  await page.locator('.home-start').click();
  await page.getByRole('button', { name: ar ? 'أوافق وأبدأ' : 'Agree and start', exact: true }).click();
  await phase('ready');
  await expect(page.locator('.auto-indicator')).toHaveCount(2);
  await shot('idle');
  await fixture.voice(true);
  await expect.poll(() => fixture.nonzeroCount()).toBeGreaterThan(0);
  fixture.source('en', 'أين المدخل؟', 'ar');
  await phase('listening');
  await expect(page.getByTestId('source-a')).toHaveText('أين المدخل؟');
  await shot('listening');
  await fixture.voice(false);
  fixture.translate('en', '', 'Where is the entrance?', 'ar', 8);
  await phase('speaking');
  await expect(page.getByTestId('translation-b')).toHaveText('Where is the entrance?');
  await expect.poll(() => page.locator('.voice-meter[data-side=b]').evaluate(element => Number((element as HTMLElement).style.getPropertyValue('--voice-level')))).toBeGreaterThan(.05);
  await shot('playing');
  await page.getByRole('button', { name: ar ? 'إيقاف مؤقت' : 'Pause', exact: true }).click();
  await phase('paused');
  await shot('paused');
  await page.getByRole('button', { name: ar ? 'إنهاء' : 'End', exact: true }).click();
  await expect(page.locator('.home-start')).toBeFocused();
}
