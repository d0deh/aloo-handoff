import { expect, test, type Page } from './browser-fixtures';
import { installFixture, hold, ready } from './conversation-fixture';
import { mkdir, readFile } from 'node:fs/promises';
import { SETTINGS_STORAGE_KEY } from '../src/core/settings';
import { CONSENT_STORAGE_KEY } from '../src/browser/storage';
test.use({ viewport: { width: 375, height: 812 }, video: { mode: 'on', size: { width: 375, height: 812 } } });

test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));});

test.describe('motion recordings', () => {
  test.skip(process.env.UPDATE_MOTION !== '1', 'Explicit recording refresh only.');


  async function recordingHome(page: Page, consent = true) {
    const fixture = await installFixture(page);
    await page.addInitScript(({ key, consentKey, consent }) => {
      localStorage.setItem('alo.locale', 'en');
      localStorage.setItem(key, JSON.stringify({ provider: 'gemini', a: 'en', b: 'ar', mode: 'hold' }));
      if (consent) localStorage.setItem(consentKey, 'yes');
    }, { key: SETTINGS_STORAGE_KEY, consentKey: CONSENT_STORAGE_KEY, consent });
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Start conversation', exact: true })).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    return fixture;
  }

  async function saveClip(page: Page, name: string) {
    const video = page.video()!;
    await page.close();
    await mkdir('docs/qa/motion', { recursive: true });
    await video.saveAs(`docs/qa/motion/${name}.webm`);
  }

  test('record press feedback', async ({ page, blockedNetwork }) => {
    const fixture = await recordingHome(page);
    await page.getByRole('button', { name: 'Swap languages', exact: true }).click();
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: 'Swap languages', exact: true }).click();
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
    await ready(page);
    const button = page.getByTestId('speaker-a').getByRole('button');
    const box = await button.boundingBox();
    await fixture.voice(true);
    await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
    await page.mouse.down();
    await expect(page.getByTestId('speaker-a')).toHaveAttribute('data-listening', 'true');
    await expect.poll(() => fixture.nonzeroCount()).toBeGreaterThan(0);
    await page.waitForTimeout(1100);
    await fixture.voice(false);
    await page.mouse.up();
    fixture.translate('ar', 'Hello.', 'مرحبًا.', 'en', 0.5);
    await ready(page);
    await page.getByRole('button', { name: 'Mute translated audio', exact: true }).click();
    await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page.waitForTimeout(400);
    expect(blockedNetwork).toEqual([]);
    await saveClip(page, 'press-feedback');
  });

  test('record full spoken fixture turn', async ({ page, blockedNetwork }) => {
    const fixture = await recordingHome(page);
    await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
    await ready(page);
    const speech = (await readFile('tests/fixtures/speech/en.wav')).toString('base64');
    const translation = await readFile('tests/fixtures/speech/ar-live.wav');
    // The retained Live-fix PCM fixture has the canonical 44-byte WAV header.
    expect(translation.subarray(36, 40).toString()).toBe('data');
    expect(translation.readUInt32LE(40)).toBe(translation.length - 44);
    await hold(page, page.getByTestId('speaker-a').getByRole('button'));
    await page.evaluate(async wav => {
      const fixture = window.__aloFixtureAudio;
      fixture.microphoneSources.at(-1)!.disconnect();
      const context = fixture.microphoneContexts.at(-1)!;
      const source = context.createBufferSource();
      source.buffer = await context.decodeAudioData(Uint8Array.from(atob(wav), char => char.charCodeAt(0)).buffer);
      source.connect(fixture.microphoneGains.at(-1)!);
      await new Promise<void>(resolve => { source.onended = () => resolve(); source.start(); });
    }, speech);
    fixture.source('ar', 'Where is the entrance?', 'en');
    await fixture.voice(false);
    await page.keyboard.up('Space');
    fixture.translate('ar', '', 'فين المدخل؟', 'en', translation.subarray(44).toString('base64'), translation.readUInt32LE(24));
    await expect(page.getByTestId('speaker-b')).toHaveAttribute('data-speaking', 'true');
    await ready(page);
    await page.waitForTimeout(700);
    expect(blockedNetwork).toEqual([]);
    await saveClip(page, 'full-spoken-turn');
  });

  test('record Home to Conversation and back', async ({ page, blockedNetwork }) => {
    await recordingHome(page, false);
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'Agree and start', exact: true }).click();
    await ready(page);
    await page.waitForTimeout(800);
    await page.getByRole('button', { name: 'End', exact: true }).click();
    await expect(page.locator('[data-screen=home]')).toBeVisible();
    await page.waitForTimeout(600);
    expect(blockedNetwork).toEqual([]);
    await saveClip(page, 'home-conversation');
  });
});
