import { expect, test, type Locator, type Page, type WebSocketRoute } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { METRICS_STORAGE_KEY } from '../src/core/metrics';
import { SETTINGS_STORAGE_KEY, LEGACY_SETTINGS_STORAGE_KEY } from '../src/core/settings';

// Browser integration fixtures only. These tests do not measure model quality,
// provider latency, acoustic echo, Safari hardware, or a real provider connection.
type FixtureAudio = {
  microphoneContexts: AudioContext[];
  microphones: MediaStream[];
  microphoneGains: GainNode[];
  gains: GainNode[];
  voice: (enabled: boolean) => void;
};
declare global { interface Window { __tarjimakFixtureAudio: FixtureAudio } }

function tone(seconds = 1.2): string {
  const samples = Math.round(24_000 * seconds);
  const bytes = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) bytes.writeInt16LE(Math.round(Math.sin(i * Math.PI * 2 * 440 / 24_000) * 5000), i * 2);
  return bytes.toString('base64');
}

async function installFixture(page: Page, options: { denied?: boolean } = {}) {
  await page.route('**/api/access', route => route.fulfill({ json: { access: true } }));
  const sessions: { socket: WebSocketRoute; target: string; audioFrames: number; setup?: Record<string, unknown> }[] = [];
  const credentials = new Map<string, string>();
  let requests = 0;
  await page.addInitScript(({ denied }) => {
    const fixture: FixtureAudio = {
      microphoneContexts: [], microphones: [], microphoneGains: [], gains: [],
      voice(enabled) { for (const gain of this.microphoneGains) gain.gain.value = enabled ? 0.2 : 0; },
    };
    window.__tarjimakFixtureAudio = fixture;
    const originalGain = AudioContext.prototype.createGain;
    AudioContext.prototype.createGain = function () {
      const gain = originalGain.call(this);
      fixture.gains.push(gain);
      return gain;
    };
    navigator.mediaDevices.getUserMedia = async () => {
      if (denied) throw new DOMException('Fixture permission denied', 'NotAllowedError');
      // A controlled, non-acoustic microphone runs through the real app capture
      // worklet. It is intentionally distinct from real-device acceptance.
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const destination = context.createMediaStreamDestination();
      oscillator.frequency.value = 310;
      gain.gain.value = 0;
      oscillator.connect(gain).connect(destination);
      oscillator.start();
      await context.resume();
      fixture.microphoneContexts.push(context);
      fixture.microphoneGains.push(gain);
      fixture.microphones.push(destination.stream);
      return destination.stream;
    };
  }, { denied: options.denied ?? false });
  await page.route('**/api/session', async route => {
    const settings = route.request().postDataJSON() as { a: string; b: string; provider: string };
    requests++;
    const credential = (target: string) => {
      const token = `auth_tokens/fixture-${requests}-${target}`;
      credentials.set(token, target);
      return { token, target, expiresAt: Date.now() + 60_000 };
    };
    await route.fulfill({ json: { toA: credential(settings.a), toB: credential(settings.b) } });
  });
  await page.routeWebSocket(/wss:\/\/generativelanguage\.googleapis\.com\//, socket => {
    const token = new URL(socket.url()).searchParams.get('access_token') ?? '';
    const session = { socket, target: credentials.get(token) ?? 'unknown', audioFrames: 0, setup: undefined as Record<string, unknown> | undefined };
    sessions.push(session);
    socket.onMessage(message => {
      const data = JSON.parse(typeof message === 'string' ? message : message.toString());
      if (data.setup) { session.setup = data.setup; socket.send(JSON.stringify({ setupComplete: {} })); }
      if (data.realtimeInput?.audio) session.audioFrames++;
    });
  });
  const latest = (target: string) => {
    const session = [...sessions].reverse().find(value => value.target === target);
    if (!session) throw new Error(`No fixture session for ${target}`);
    return session;
  };
  return {
    sessions,
    get requests() { return requests; },
    count: () => sessions.reduce((total, session) => total + session.audioFrames, 0),
    countTarget: (target: string) => latest(target).audioFrames,
    voice: (enabled: boolean) => page.evaluate(value => window.__tarjimakFixtureAudio.voice(value), enabled),
    source: (target: string, text: string, languageCode: string) => latest(target).socket.send(JSON.stringify({ serverContent: { inputTranscription: { text, languageCode } } })),
    translate: (target: string, source: string, translation: string, languageCode: string, seconds = 1.2) => {
      latest(target).socket.send(JSON.stringify({ serverContent: {
        inputTranscription: { text: source, languageCode },
        outputTranscription: { text: translation, languageCode: target },
        modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: tone(seconds) } }] },
        turnComplete: true,
      } }));
    },
    disconnect: (target: string) => latest(target).socket.close({ code: 1011, reason: 'Fixture connection failure' }),
  };
}

async function configureGemini(page: Page, pair = { a: 'ar', b: 'en' }) {
  await page.goto('/debug');
  await page.getByRole('button', { name: 'Gemini', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('combobox', { name: 'Person A’s language' }).selectOption(pair.a);
  await page.getByRole('combobox', { name: 'Person B’s language' }).selectOption(pair.b);
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveCount(0);
}

async function startEnglish(page: Page, auto = false) {
  await configureGemini(page);
  if (auto) await page.getByRole('button', { name: 'Auto', exact: true }).click();
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Agree and start', exact: true }).click();
  await expect(page.locator('.conversation')).toBeVisible();
  await expect(page.locator('.speaker-status').first()).toHaveText('Ready');
}

async function hold(page: Page, button: Locator) {
  await page.evaluate(()=>window.__tarjimakFixtureAudio.voice(true));
  await expect(button).toBeEnabled();
  await button.focus();
  await page.keyboard.down('Space');
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
}

async function ready(page: Page) {
  await expect(page.getByTestId('speaker-a').getByRole('button')).toBeEnabled();
  await expect(page.getByTestId('speaker-b').getByRole('button')).toBeEnabled();
}

test('Home defaults to OpenAI with supported languages and provider choice lives in debug', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'ترجمك', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'لغة الشخص الأول' })).toHaveValue('en');
  await expect(page.getByRole('combobox', { name: 'لغة الشخص الثاني' })).toHaveValue('zh');
  await expect(page.getByRole('button', { name: 'OpenAI', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveCount(0);
  await mkdir('test-results/legacy-qa', { recursive: true });
  await page.screenshot({ path: 'test-results/legacy-qa/home-ar-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Tarjimak', exact: true })).toBeVisible();
  await expect(page).toHaveTitle(/ترجمك/);
  const a = page.getByRole('combobox', { name: 'Person A’s language' });
  const b = page.getByRole('combobox', { name: 'Person B’s language' });
  await expect(a.locator('option')).toHaveCount(6);
  await expect(a.locator('option[value="ar"]')).toHaveCount(0);
  await a.selectOption('fr');
  await b.selectOption('es');
  await page.reload();
  await expect(a).toHaveValue('fr');
  await expect(b).toHaveValue('es');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('openai');
  await page.goto('/debug');
  await expect(page.getByRole('button', { name: 'OpenAI', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Gemini', exact: true }).click();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(a.locator('option')).toHaveCount(10);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Tarjimak', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveCount(0);
  await page.reload();
  await expect(a.locator('option')).toHaveCount(10);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('gemini');
});

test('legacy Gemini default migrates to OpenAI until an explicit debug choice', async ({ page }) => {
  await page.addInitScript(key => {
    localStorage.setItem(key, JSON.stringify({ provider: 'gemini', a: 'ar', b: 'en', mode: 'hold' }));
  }, LEGACY_SETTINGS_STORAGE_KEY);
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: 'لغة الشخص الأول' })).toHaveValue('en');
  await expect(page.getByRole('combobox', { name: 'لغة الشخص الثاني' })).toHaveValue('zh');
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('openai');
  await configureGemini(page);
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Person A’s language' })).toHaveValue('ar');
  await expect(page.getByRole('combobox', { name: 'Person B’s language' })).toHaveValue('en');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').provider, SETTINGS_STORAGE_KEY)).toBe('gemini');
});

test('hold fixture: both directions, caption sides, playback/replay gates, pause/resume, mute and end', async ({ page }) => {
  const fixture = await installFixture(page);
  await startEnglish(page);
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
  const duringPlayback = fixture.count();
  await page.waitForTimeout(350);
  expect(fixture.count()).toBe(duringPlayback);
  await ready(page);
  await page.getByRole('button', { name: 'Replay', exact: true }).click();
  await expect(page.locator('.speaker-status').filter({ hasText: /^Speaking$/ })).toHaveCount(1);
  await page.waitForTimeout(250);
  expect(fixture.count()).toBe(duringPlayback);
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await ready(page);

  await page.getByRole('button', { name: 'Mute translated audio', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Unmute translated audio', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__tarjimakFixtureAudio.gains.some(gain => !window.__tarjimakFixtureAudio.microphoneContexts.includes(gain.context as AudioContext) && gain.gain.value === 0))).toBe(true);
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
  const pausedCount = fixture.count();
  await page.waitForTimeout(200);
  expect(fixture.count()).toBe(pausedCount);
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await ready(page);
  expect(fixture.requests).toBe(2);
  await page.getByRole('button', { name: 'Unmute translated audio', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mute translated audio', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'End', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Start conversation', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__tarjimakFixtureAudio.microphones.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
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
  await expect(page.getByRole('button', { name: 'Reconnect', exact: true })).toBeVisible();
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await page.getByRole('button', { name: 'Reconnect', exact: true }).click();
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
  const sent = fixture.count();
  await page.waitForTimeout(300);
  expect(fixture.count()).toBe(sent);
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await fixture.voice(true);
  await expect.poll(() => fixture.count()).toBeGreaterThan(sent);
  fixture.source('en', 'bonjour', 'fr-FR');
  await expect(page.getByText('Speaker not identified.', { exact: true })).toBeVisible();
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await page.getByRole('button', { name: 'Use hold to talk', exact: true }).click();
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
