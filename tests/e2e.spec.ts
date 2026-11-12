import { expect, test, type Locator, type Page, type WebSocketRoute } from './browser-fixtures';
import { mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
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
declare global { interface Window { __aloFixtureAudio: FixtureAudio } }

function tone(seconds = 1.2): string {
  const samples = Math.round(24_000 * seconds);
  const bytes = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) bytes.writeInt16LE(Math.round(Math.sin(i * Math.PI * 2 * 440 / 24_000) * 5000), i * 2);
  return bytes.toString('base64');
}

async function installFixture(page: Page, options: { denied?: boolean } = {}) {
  await page.route('**/api/access', route => route.fulfill({ json: { access: true } }));
  const sessions: { socket: WebSocketRoute; target: string; audioFrames: number; nonzeroFrames: number; setup?: Record<string, unknown> }[] = [];
  const credentials = new Map<string, string>();
  let requests = 0;
  await page.addInitScript(({ denied }) => {
    const fixture: FixtureAudio = {
      microphoneContexts: [], microphones: [], microphoneGains: [], gains: [],
      voice(enabled) { for (const gain of this.microphoneGains) gain.gain.value = enabled ? 0.2 : 0; },
    };
    window.__aloFixtureAudio = fixture;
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
    const clientNow=await page.evaluate(()=>Date.now());
    const credential = (target: string) => {
      const token = `auth_tokens/fixture-${requests}-${target}`;
      credentials.set(token, target);
      return { token, target, expiresAt: clientNow + 60_000 };
    };
    await route.fulfill({ json: { toA: credential(settings.a), toB: credential(settings.b) } });
  });
  await page.routeWebSocket(/wss:\/\/generativelanguage\.googleapis\.com\//, socket => {
    const token = new URL(socket.url()).searchParams.get('access_token') ?? '';
    const session = { socket, target: credentials.get(token) ?? 'unknown', audioFrames: 0, nonzeroFrames: 0, setup: undefined as Record<string, unknown> | undefined };
    sessions.push(session);
    socket.onMessage(message => {
      const data = JSON.parse(typeof message === 'string' ? message : message.toString());
      if (data.setup) { session.setup = data.setup; socket.send(JSON.stringify({ setupComplete: {} })); }
      if (data.realtimeInput?.audio) {
        session.audioFrames++;
        if (Buffer.from(data.realtimeInput.audio.data, 'base64').some(byte => byte !== 0)) session.nonzeroFrames++;
      }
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
    nonzeroCount: () => sessions.reduce((total, session) => total + session.nonzeroFrames, 0),
    countTarget: (target: string) => latest(target).audioFrames,
    voice: (enabled: boolean) => page.evaluate(value => window.__aloFixtureAudio.voice(value), enabled),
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
  if(await page.getByRole('button', { name: 'English', exact: true }).isVisible())await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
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
  await expect(page.locator('.speaker-status').first()).toHaveText(auto?'Listening':'Ready');
}

async function hold(page: Page, button: Locator) {
  await page.evaluate(()=>window.__aloFixtureAudio.voice(true));
  await expect(button).toBeEnabled();
  await button.focus();
  await page.keyboard.down('Space');
  await expect(page.locator('.mic-state')).toHaveText(/^(Microphone live|الميكروفون يعمل)$/);
}

async function ready(page: Page) {
  await expect(page.getByTestId('speaker-a').getByRole('button')).toBeEnabled();
  await expect(page.getByTestId('speaker-b').getByRole('button')).toBeEnabled();
}

test('Home defaults to OpenAI with supported languages and provider choice lives in debug', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'ألو', exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'لغة الشخص الأول' })).toHaveValue('en');
  await expect(page.getByRole('combobox', { name: 'لغة الشخص الثاني' })).toHaveValue('zh');
  await expect(page.getByRole('button', { name: 'OpenAI', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveCount(0);
  await mkdir('test-results/legacy-qa', { recursive: true });
  await page.screenshot({ path: 'test-results/legacy-qa/home-ar-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.getByRole('heading', { name: 'Alo', exact: true })).toBeVisible();
  await expect(page).toHaveTitle('Voice conversation · Alo');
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
  await expect(page.getByRole('heading', { name: 'Alo', exact: true })).toBeVisible();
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
  await expect(page.getByTestId('speaker-b').getByRole('button')).toHaveAccessibleName('按住说话 · 中文');
  await expect(page.getByTestId('speaker-b').locator('.processing-notice')).toHaveText('OpenAI 或 Google 将在沙特阿拉伯境外处理您的语音。');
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

async function assertLayout(page:Page, conversation=false){
  const viewport=page.viewportSize()!;
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth)).toBe(true);
  if(conversation){
    const controls=page.locator('.session-controls button');
    await expect(controls).toHaveCount(4);
    for(const control of await controls.all()){
      await expect(control).toHaveText('');
      await expect(control).toHaveAttribute('aria-label',/.+/);
    }
    const buttons=page.locator('.conversation button');
    for(let index=0;index<await buttons.count();index++){
      const box=await buttons.nth(index).boundingBox();expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(-1);expect(box!.x+box!.width).toBeLessThanOrEqual(viewport.width+1);
      expect(box!.y).toBeGreaterThanOrEqual(-1);expect(box!.y+box!.height).toBeLessThanOrEqual(viewport.height+1);
      expect(box!.height).toBeGreaterThanOrEqual(48);
    }
    for(const side of ['a','b']){
      const button=page.getByTestId(`speaker-${side}`).locator('.hold-button');
      const box=await button.boundingBox();expect(box!.height).toBeGreaterThanOrEqual(72);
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
        return route.fulfill({json:{access:!locked}});
      });
      const directory='docs/qa/overhaul';await mkdir(directory,{recursive:true});
      const shot=async(name:string,conversation=false)=>{
        await page.evaluate(async()=>{await Promise.all(Array.from(document.fonts,face=>face.load()));await document.fonts.ready;});await assertLayout(page,conversation);
        expect(await page.evaluate(()=>Array.from(document.fonts).filter(font=>font.status==='loaded').length)).toBeGreaterThanOrEqual(4);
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
      expect(await caption.evaluate(element=>parseFloat(getComputedStyle(element).lineHeight)/parseFloat(getComputedStyle(element).fontSize))).toBeCloseTo(1.7);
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
    const path=`docs/qa/overhaul/compact-error-en-${viewport.width}x${viewport.height}.png`;
    if(process.env.UPDATE_QA==='1'||!existsSync(path))await page.screenshot({path});
  });
}

test('custom not found screen contains Arabic and English and returns Home',async({page})=>{
  await page.goto('/no-such-alo-page');
  await expect(page.getByRole('heading',{name:'الصفحة غير موجودة',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Page not found',exact:true})).toBeVisible();
  if(process.env.UPDATE_QA==='1'||!existsSync('docs/qa/overhaul/not-found.png'))await page.screenshot({path:'docs/qa/overhaul/not-found.png'});
  await page.getByRole('link',{name:'الرئيسية / Home',exact:true}).click();await expect(page.locator('.home')).toBeVisible();
});


test('idle pause shows each participant a native notice and resumes only on demand',async({page})=>{
  await page.clock.install();
  const fixture=await installFixture(page);await startEnglish(page);
  await page.clock.fastForward(180000);
  await expect(page.getByTestId('speaker-a').locator('.idle-notice')).toHaveText('توقفت المحادثة لعدم النشاط. اضغط متابعة.');
  await expect(page.getByTestId('speaker-b').locator('.idle-notice')).toHaveText('Paused due to inactivity. Tap Resume.');
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await expect(page.locator('.session-message')).toHaveCount(0);
  await page.screenshot({path:'test-results/idle-notice.png'});
  await page.clock.fastForward(600000);expect(fixture.requests).toBe(1);
  await page.getByRole('button',{name:'Mute translated audio',exact:true}).click();
  expect(fixture.requests).toBe(1);await expect(page.getByRole('button',{name:'Resume',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(page);
  expect(fixture.requests).toBe(2);await expect(page.locator('.idle-notice')).toHaveCount(0);
  await page.getByRole('button',{name:'End',exact:true}).click();
});

test('tester gate distinguishes hourly global exhaustion from the per-IP wait',async({page})=>{
  await page.route('**/api/access',route=>route.request().method()==='GET'?route.fulfill({json:{access:false}}):route.fulfill({status:429,headers:{'Retry-After':'3600'},json:{error:'global_access_rate_limited'}}));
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
  await page.route('**/api/access',route=>route.fulfill({json:{access:true}}));
  await page.goto('/');
  const shot=async(name:string)=>{await page.evaluate(()=>document.fonts.ready);await assertLayout(page);const path=`docs/qa/overhaul/${name}-${locale}-${viewport.width}x${viewport.height}.png`;if(process.env.UPDATE_QA==='1'||!existsSync(path))await page.screenshot({path,fullPage:true});};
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
 await import('node:fs/promises').then(fs=>fs.writeFile('docs/qa/overhaul/installability.json',JSON.stringify({engine:'Chromium',context:'localhost production build, not a physical phone',manifestErrors:manifest.errors,installabilityErrors:result.installabilityErrors},null,2)+'\n'));
});

});


for(const locale of ['ar','en'] as const)for(const viewport of [{width:375,height:812},{width:1280,height:800}]){
 test(`terms and localized metadata ${locale} ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport);await page.addInitScript(locale=>localStorage.setItem('alo.locale',locale),locale);
  const response=await page.goto('/terms');expect(await response!.text()).toContain('شروط الاستخدام / Terms');
  await expect(page).toHaveTitle(locale==='ar'?'شروط الاستخدام · ألو':'Terms · Alo');
  await expect(page.locator('meta[name=description]')).toHaveAttribute('content',locale==='ar'?'قواعد استخدام نسخة الاختبار وحدود الترجمة الصوتية.':'Use of the test version and limits of voice translation.');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','index, follow');
  await page.evaluate(()=>document.fonts.ready);await assertLayout(page);const path=`docs/qa/overhaul/terms-${locale}-${viewport.width}x${viewport.height}.png`;if(process.env.UPDATE_QA==='1'||!existsSync(path))await page.screenshot({path,fullPage:true});
  await page.getByRole('button',{name:locale==='ar'?'English':'العربية',exact:true}).click();await expect(page).toHaveTitle(locale==='ar'?'Terms · Alo':'شروط الاستخدام · ألو');
  await page.goto('/debug');await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex, nofollow');
 });
}

test('public crawler files exclude debug/API and passcode is noindex',async({page})=>{
 const sitemap=await(await page.request.get('/sitemap.xml')).text();expect(sitemap.match(/<loc>/g)).toHaveLength(3);expect(sitemap).toContain('/privacy</loc>');expect(sitemap).toContain('/terms</loc>');expect(sitemap).not.toMatch(/debug|api|offline/);
 const robots=await(await page.request.get('/robots.txt')).text();expect(robots).toContain('Disallow: /api/');expect(robots).toContain('Disallow: /debug');expect(robots).toContain('Sitemap: http://localhost:3000/sitemap.xml');
 await page.route('**/api/access',route=>route.fulfill({json:{access:false}}));await page.goto('/');
 await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex, nofollow');await expect(page).toHaveTitle('دخول المختبرين · ألو');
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
    await route.fulfill({ json: { access: allowed } });
  });
  const directory = 'docs/qa/brand';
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
  await expect(page.getByRole('button', { name: 'Connecting…', exact: true })).toBeDisabled();
  await shot('home-pending');
  pendingAccess = false;
  releaseAccess();
  const start = page.getByRole('button', { name: 'Start conversation', exact: true });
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
  await expect(page.getByRole('button', { name: 'Export CSV', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Clear', exact: true })).toBeDisabled();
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

  await page.getByRole('button', { name: 'Auto', exact: true }).click();
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await expect(page.locator('.speaker-status').first()).toHaveText('Listening');
  await expect(page.locator('.auto-indicator')).toHaveCount(2);
  await shot('conversation-auto', true);
  await page.getByRole('button', { name: 'End', exact: true }).click();
  expect(blockedNetwork).toEqual([]);
});
