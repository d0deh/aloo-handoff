import { expect, type Locator, type Page, type WebSocketRoute } from './browser-fixtures';
import { tapTiming } from '../src/core/tap';
// Browser integration fixtures only. These tests do not measure model quality,
// provider latency, acoustic echo, Safari hardware, or a real provider connection.
type FixtureAudio = {
  microphoneContexts: AudioContext[];
  microphones: MediaStream[];
  microphoneGains: GainNode[];
  microphoneSources: AudioNode[];
  gains: GainNode[];
  voice: (enabled: boolean) => void;
};
declare global { interface Window { __aloFixtureAudio: FixtureAudio } }

export function tone(seconds = 1.2): string {
  const samples = Math.round(24_000 * seconds);
  const bytes = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) bytes.writeInt16LE(Math.round(Math.sin(i * Math.PI * 2 * 440 / 24_000) * 5000), i * 2);
  return bytes.toString('base64');
}

export async function installFixture(page: Page, options: { denied?: boolean; defaultArabicVoice?: boolean } = {}) {
  await page.route('**/api/access', route => route.fulfill({ json: { access: true, providers: {openai:true,gemini:true} } }));
  const sessions: { socket: WebSocketRoute; target: string; audioFrames: number; nonzeroFrames: number; setup?: Record<string, unknown> }[] = [];
  if (!options.defaultArabicVoice) await page.addInitScript(()=>{
    if (localStorage.getItem('alo.arabic-voice')===null) localStorage.setItem('alo.arabic-voice','live');
  });
  const credentials = new Map<string, string>();
  let requests = 0;
  await page.addInitScript(({ denied }) => {
    const fixture: FixtureAudio = {
      microphoneContexts: [], microphones: [], microphoneGains: [], microphoneSources: [], gains: [],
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
      fixture.microphoneSources.push(oscillator);
      fixture.microphones.push(destination.stream);
      return destination.stream;
    };
  }, { denied: options.denied ?? false });
  await page.route('**/api/session', async route => {
    const settings = route.request().postDataJSON() as { a: string; b: string; provider: string; side?: 'a' | 'b' };
    requests++;
    const clientNow=await page.evaluate(()=>Date.now());
    const credential = (target: string) => {
      const token = `auth_tokens/fixture-${requests}-${target}`;
      credentials.set(token, target);
      return { token, target, expiresAt: clientNow + 60_000 };
    };
    await route.fulfill({ json: settings.side === 'a' ? {toB:credential(settings.b)} : settings.side === 'b' ? {toA:credential(settings.a)} : {toA:credential(settings.a),toB:credential(settings.b)} });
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
    translate: (target: string, source: string, translation: string, languageCode: string, seconds: number | string = 1.2, sampleRate = 24_000) => {
      latest(target).socket.send(JSON.stringify({ serverContent: {
        inputTranscription: { text: source, languageCode },
        outputTranscription: { text: translation, languageCode: target },
        modelTurn: { parts: [{ inlineData: { mimeType: `audio/pcm;rate=${sampleRate}`, data: typeof seconds === 'number' ? tone(seconds) : seconds } }] },
        turnComplete: true,
      } }));
    },
    disconnect: (target: string) => latest(target).socket.close({ code: 1011, reason: 'Fixture connection failure' }),
  };
}

export async function configureGemini(page: Page, pair = { a: 'ar', b: 'en' }) {
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Gemini', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveAttribute('aria-pressed', 'true');
  if(await page.getByRole('button', { name: 'English', exact: true }).isVisible())await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  for(const side of ['a','b'] as const){
    await page.locator(`.language-tile[data-side=${side}]`).click();
    await page.getByTestId(`language-option-${pair[side]}`).click();
  }
  await expect(page.getByRole('button', { name: 'Gemini', exact: true })).toHaveCount(0);
}

/** The mode choice lives in Settings; Home has one way to talk. */
export async function chooseAuto(page: Page, ar = false) {
  await page.goto('/settings');
  await page.getByRole('button', { name: ar ? 'تلقائي' : 'Auto', exact: true }).click();
  await page.goto('/');
  await expect(page.locator('.home-start')).toBeEnabled();
}

export async function startEnglish(page: Page, auto = false) {
  await configureGemini(page);
  if (auto) await chooseAuto(page);
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Agree and start', exact: true }).click();
  await expect(page.locator('.conversation')).toBeVisible();
  await expect(page.locator('.speaker-status').first()).toHaveText(auto?'Listening':'Ready');
}

export async function hold(page: Page, button: Locator) {
  await page.evaluate(()=>window.__aloFixtureAudio.voice(true));
  await expect(button).toBeEnabled();
  await button.focus();
  await page.keyboard.down('Space');
  await expect(page.locator('.mic-state')).toHaveText(/^(Microphone live|الميكروفون يعمل)$/);
  // This helper deliberately uses Hold; short presses now latch as taps.
  await page.waitForTimeout(tapTiming.holdMs + 30);
}

export async function ready(page: Page) {
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
  await expect(page.getByTestId('speaker-a').getByRole('button')).toBeEnabled();
  await expect(page.getByTestId('speaker-b').getByRole('button')).toBeEnabled();
}
