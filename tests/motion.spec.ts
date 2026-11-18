import { tapTiming } from '../src/core/tap';
import { expect, test, type Page } from './browser-fixtures';
import { installFixture, startEnglish, hold, ready, tone } from './conversation-fixture';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { captureCoverage, instrumentCaptureWorklet, type CaptureBoundary } from './capture-probe';

// Chromium worklet loads bypass Playwright routing. Only this measurement spec
// permits its test-only Blob wrapper; separate CSP suites keep real policy.
test.use({ bypassCSP: true });

test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));});

type PressMeasurement = { at: number; trackMs?: number; workletMs?: number; sameEvent?: boolean };
type MotionProbe = {
  presses: PressMeasurement[];
  packets: { generation: number; samples: number; rate: number; at: number }[];
  captures: { generation: number; start: number; flushRequested?: number; flushReceived?: number; boundary?: CaptureBoundary; deliveredSamples?: number; end?: number }[];
  playback: { when: number; duration: number; now: number; turn: number }[];
  rafCosts: number[];
  rafIntervals: number[];
  suppressedRaf: number;
  transitions: number;
  feedback: { pointer: string; fillChanged: boolean; firstRafMs: number }[];
  pointerTargets: string[];
};
declare global { interface Window { __aloMotionProbe: MotionProbe } }

async function instrument(page: Page, suppressMeter = false) {
  const worklet = instrumentCaptureWorklet(await readFile('public/capture-worklet.js', 'utf8'));
  // Observe timing, sample counts and AudioContext clock only; never retain PCM.
  await page.addInitScript(({ suppressMeter, worklet }) => {
    const addModule = Worklet.prototype.addModule;
    Worklet.prototype.addModule = function (url, options) {
      if (new URL(String(url), location.href).pathname !== '/capture-worklet.js') return addModule.call(this, url, options);
      const blobUrl = URL.createObjectURL(new Blob([worklet], { type: 'application/javascript' }));
      return addModule.call(this, blobUrl, options).finally(() => URL.revokeObjectURL(blobUrl));
    };
    const probe: MotionProbe = { presses: [], packets: [], captures: [], playback: [], rafCosts: [], rafIntervals: [], suppressedRaf: 0, transitions: 0, feedback: [], pointerTargets: [] };
    window.__aloMotionProbe = probe;
    let pressEvent: Event | undefined;
    const press = (event: Event) => {
      if (event instanceof PointerEvent && event.target instanceof Element) probe.pointerTargets.push(`${event.target.tagName}.${event.target.getAttribute('class') ?? ''}; view=${document.documentElement.dataset.viewMotion ?? 'none'}; animations=${document.getAnimations().filter(animation => animation.playState === 'running').length}`);
      if (!(event.target instanceof Element) || !event.target.closest('.hold-button')) return;
      if (event instanceof KeyboardEvent && ![' ', 'Enter'].includes(event.key)) return;
      probe.presses.push({ at: performance.now() });
      pressEvent = event;
      if (event instanceof PointerEvent) {
        const button = event.target.closest('button')!;
        const at = performance.now();
        const resting = getComputedStyle(button).backgroundColor;
        // Capture fills the plain control with the speaker's colour on the first frame.
        requestAnimationFrame(() => {
          const style=getComputedStyle(button);
          probe.feedback.push({ pointer: event.pointerType, fillChanged:style.backgroundColor!==resting, firstRafMs: performance.now() - at });
        });
      }
    };
    document.addEventListener('keydown', press, true);
    document.addEventListener('pointerdown', press, true);
    const enabled = Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype, 'enabled')!;
    Object.defineProperty(MediaStreamTrack.prototype, 'enabled', {
      ...enabled,
      set(value: boolean) {
        const last = probe.presses.at(-1);
        if (value && last && last.trackMs === undefined) {
          last.trackMs = performance.now() - last.at;
          last.sameEvent = pressEvent?.eventPhase !== Event.NONE;
        }
        enabled.set!.call(this, value);
      },
    });
    const NativeWorklet = window.AudioWorkletNode;
    window.AudioWorkletNode = class extends NativeWorklet {
      constructor(context: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) {
        super(context, name, options);
        if (name !== 'alo-capture') return;
        const send = this.port.postMessage.bind(this.port);
        this.port.postMessage = (message: { enabled?: boolean; generation?: number; flush?: boolean }) => {
          const last = probe.presses.at(-1);
          if (message.enabled && last && last.workletMs === undefined) last.workletMs = performance.now() - last.at;
          if (message.enabled) probe.captures.push({ generation: message.generation!, start: context.currentTime });
          else if (message.flush) {
            const capture = probe.captures.find(capture => capture.generation === message.generation);
            if (capture) capture.flushRequested = context.currentTime;
          }
          else if (message.enabled === false) {
            const capture = probe.captures.at(-1);
            if (capture && capture.end === undefined) capture.end = context.currentTime;
          }
          send(message);
        };
        this.port.addEventListener('message', event => {
          if (event.data.samples) probe.packets.push({ generation: event.data.generation, samples: event.data.samples.length, rate: event.data.sampleRate, at: performance.now() });
          if (event.data.flushed) {
            const capture = probe.captures.find(capture => capture.generation === event.data.generation);
            if (capture) {
              capture.flushReceived = context.currentTime;
              capture.boundary = event.data.captureProbe;
              // Same port ordering guarantees all packets through flush have
              // arrived. Do not include later, gated/discarded render samples.
              capture.deliveredSamples = probe.packets.filter(packet => packet.generation === capture.generation).reduce((sum, packet) => sum + packet.samples, 0);
            }
          }
        });
        this.port.start();
      }
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration?: number) {
      if (this.buffer && this.buffer.duration > 0.02 && !window.__aloFixtureAudio?.microphoneContexts.includes(this.context as AudioContext)) {
        probe.playback.push({ when, duration: duration ?? this.buffer.duration, now: this.context.currentTime, turn: probe.presses.length });
      }
      if (duration === undefined) start.call(this, when, offset);
      else start.call(this, when, offset, duration);
    };
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => {
      // The meter is the app's sole RAF loop. Keep the analyser/audio graph and
      // initial synchronous paint identical; suppress only recurring UI reads.
      if (suppressMeter && document.querySelector('.voice-meter[data-audio-source=microphone],.voice-meter[data-audio-source=playback]')) {
        probe.suppressedRaf++;
        return 0;
      }
      return raf(time => {
      const before = performance.now();
      callback(time);
      probe.rafCosts.push(performance.now() - before);
      });
    };
    if (document.startViewTransition) {
      const transition = document.startViewTransition.bind(document);
      document.startViewTransition = (...args) => { probe.transitions++; return transition(...args); };
    }
    let lastFrame = 0;
    const beat = (time: number) => {
      if (lastFrame) probe.rafIntervals.push(time - lastFrame);
      lastFrame = time;
      raf(beat);
    };
    raf(beat);
  }, { suppressMeter, worklet });
}

function summarize(probe: MotionProbe) {
  const max = (values: number[]) => values.length ? Math.max(...values) : 0;
  const sortedCosts = [...probe.rafCosts].sort((a, b) => a - b);
  return {
    presses: probe.presses,
    packetCount: probe.packets.length,
    captures: probe.captures.filter(capture => capture.end !== undefined).map(capture => {
      if (!capture.boundary || capture.deliveredSamples === undefined) throw new Error('Capture probe is missing its flushed render boundary');
      const coverage = captureCoverage(capture.boundary, capture.deliveredSamples);
      return { ...coverage, mainThreadClockSeconds: capture.end! - capture.start, mainThreadUncoveredMs: Math.max(0, capture.end! - capture.start - coverage.samplesSeconds) * 1000, flushRequestedSeconds: (capture.flushRequested ?? capture.end!) - capture.start, flushAckMs: ((capture.flushReceived ?? capture.end!) - (capture.flushRequested ?? capture.end!)) * 1000, disableAfterAckMs: (capture.end! - (capture.flushReceived ?? capture.end!)) * 1000 };
    }),
    sampleSeconds: probe.packets.reduce((sum, packet) => sum + packet.samples / packet.rate, 0),
    playbackBuffers: probe.playback.length,
    playbackGapMs: max(probe.playback.slice(1).map((packet, i) => packet.turn === probe.playback[i].turn ? Math.max(0, packet.when - probe.playback[i].when - probe.playback[i].duration) * 1000 : 0)),
    latePlaybackStarts: probe.playback.filter(packet => packet.when < packet.now).length,
    rafCallbacks: probe.rafCosts.length,
    rafCostP95Ms: sortedCosts[Math.floor(sortedCosts.length * 0.95)] ?? 0,
    rafCostMaxMs: max(probe.rafCosts),
    rafIntervalMaxMs: max(probe.rafIntervals),
    suppressedRaf: probe.suppressedRaf,
  };
}

async function measureTurns(page: Page, fixture: Awaited<ReturnType<typeof installFixture>>) {
  for (let index = 0; index < 5; index++) {
    const minimum = await page.evaluate(() => window.__aloMotionProbe.packets.length) + 10;
    await hold(page, page.getByTestId('speaker-a').getByRole('button'));
    await expect.poll(() => page.evaluate(() => window.__aloMotionProbe.packets.length), { intervals: [50] }).toBeGreaterThanOrEqual(minimum);
    await fixture.voice(false);
    await page.keyboard.up('Space');
    // The release tail and partial flush are still input. A completion sent
    // before they finish belongs to an earlier streaming generation.
    await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
    const socket = [...fixture.sessions].reverse().find(session => session.target === 'en')!.socket;
    for (let part = 0; part < 5; part++) socket.send(JSON.stringify({ serverContent: {
      modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: tone(0.1) } }] },
      ...(part === 4 ? { turnComplete: true } : {}),
    } }));
    await ready(page);
  }
  return summarize(await page.evaluate(() => window.__aloMotionProbe));
}

test('motion baseline records native capture and worklet continuity', async ({ page, blockedNetwork }) => {
  test.skip(process.env.MOTION_BASELINE !== '1', 'Explicit pre-motion baseline only.');
  await instrument(page);
  const fixture = await installFixture(page);
  await startEnglish(page);
  const result = await measureTurns(page, fixture);
  await test.info().attach('motion-timing', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
  expect(result.presses).toHaveLength(5);
  expect(result.presses.every(press => press.sameEvent && press.trackMs! < 16.7 && press.workletMs! < 16.7)).toBe(true);
  expect(result.captures.every(capture => capture.uncoveredClockMs < 10)).toBe(true);
  for (const capture of result.captures) {
    expect(capture.capturedSamples).toBeGreaterThan(0);
    expect(capture.deliveredSamples).toBe(capture.capturedSamples);
    expect(capture.missingInputSamples).toBe(0);
    expect(capture.interiorEmptySamples).toBe(0);
  }
  expect(result.playbackBuffers).toBe(25);
  expect(result.latePlaybackStarts).toBe(0);
  expect(blockedNetwork).toEqual([]);
  await page.getByRole('button', { name: 'End', exact: true }).click();
  await mkdir('docs/qa/motion', { recursive: true });
  await writeFile('docs/qa/motion/baseline.json', JSON.stringify({ revision: '4f2f6e1', context: 'Desktop Chromium production build; synthetic microphone, mocked Gemini; timing metadata only', ...result }, null, 2) + '\n');
});

for (const enabled of [false, true]) test(`motion capture and audio continuity with meter RAF ${enabled ? 'on' : 'off'}`, async ({ page, blockedNetwork }) => {
  await instrument(page, !enabled);
  const fixture = await installFixture(page);
  await startEnglish(page);
  const result = await measureTurns(page, fixture);
  await test.info().attach('motion-timing', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
  const baseline = JSON.parse(await readFile('docs/qa/motion/baseline.json', 'utf8')) as { presses: PressMeasurement[] };
  const baselineMax = Math.max(...baseline.presses.map(press => press.workletMs!));
  expect(result.presses).toHaveLength(5);
  // Same event is the hard no-deferral invariant; allow 1 ms clock/scheduling
  // noise around the original 0.5 ms measurement, never an extra animation frame.
  for (const press of result.presses) {
    expect(press.sameEvent).toBe(true);
    expect(press.trackMs).toBeLessThanOrEqual(baselineMax + 1);
    expect(press.workletMs).toBeLessThanOrEqual(baselineMax + 1);
  }
  expect(result.captures).toHaveLength(5);
  expect(result.captures.every(capture => capture.uncoveredClockMs < 10)).toBe(true);
  for (const capture of result.captures) {
    expect(capture.capturedSamples).toBeGreaterThan(0);
    expect(capture.deliveredSamples).toBe(capture.capturedSamples);
    // Source-unavailable edge quanta are reported separately. Every sample
    // from first to last real input must still be captured and delivered.
    expect(capture.missingInputSamples).toBe(0);
    expect(capture.interiorEmptySamples).toBe(0);
  }
  expect(result.playbackBuffers).toBe(25);
  expect(result.playbackGapMs).toBeLessThan(0.001);
  expect(result.latePlaybackStarts).toBe(0);
  if (enabled) expect(result.rafCallbacks).toBeGreaterThan(0);
  else expect(result.suppressedRaf).toBeGreaterThan(0);
  expect(blockedNetwork).toEqual([]);
  await page.getByRole('button', { name: 'End', exact: true }).click();
  if (process.env.UPDATE_MOTION === '1') await writeFile(`docs/qa/motion/meter-${enabled ? 'on' : 'off'}.json`, JSON.stringify({ context: 'Same production build/audio graph; only recurring meter RAF enabled/disabled by test instrumentation', ...result }, null, 2) + '\n');
});

const level = (page: Page, side: 'a' | 'b') => page.locator(`.voice-meter[data-side=${side}]`).evaluate(element => Number((element as HTMLElement).style.getPropertyValue('--voice-level')));

test('mouse and touch begin signature feedback by the first RAF without deferring capture', async ({ page, context, blockedNetwork }) => {
  await instrument(page);
  await installFixture(page);
  await startEnglish(page);
  const button = page.getByTestId('speaker-a').getByRole('button');
  const point = async () => { const box = (await button.boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
  const mouse = await point();
  await page.mouse.move(mouse.x, mouse.y);
  await page.mouse.down();
  await expect.poll(() => page.evaluate(() => ({ feedback: window.__aloMotionProbe.feedback.length, targets: window.__aloMotionProbe.pointerTargets }))).toMatchObject({ feedback: 1 });
  await page.waitForTimeout(tapTiming.holdMs + 30);
  await page.mouse.up();
  await ready(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  const touch = await point();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...touch, id: 1 }] });
  await expect.poll(() => page.evaluate(() => window.__aloMotionProbe.feedback.length)).toBe(2);
  await page.waitForTimeout(tapTiming.holdMs + 30);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await ready(page);
  const probe = await page.evaluate(() => window.__aloMotionProbe);
  expect(probe.feedback.map(feedback => feedback.pointer)).toEqual(['mouse', 'touch']);
  for (const feedback of probe.feedback) expect(feedback.fillChanged).toBe(true);
  expect(probe.presses).toHaveLength(2);
  expect(probe.presses.every(press => press.sameEvent)).toBe(true);
  probe.presses.forEach((press, index) => expect(press.workletMs).toBeLessThanOrEqual(probe.feedback[index].firstRafMs));
  expect(blockedNetwork).toEqual([]);
  await cdp.detach();
  await page.getByRole('button', { name: 'End', exact: true }).click();
});

test('real sample levels drive the correct panel and clear after mute or pause', async ({ page, blockedNetwork }) => {
  const fixture = await installFixture(page);
  await startEnglish(page);
  await expect.poll(() => level(page, 'a')).toBe(0);
  await hold(page, page.getByTestId('speaker-a').getByRole('button'));
  await page.evaluate(() => { window.__aloFixtureAudio.microphoneGains.at(-1)!.gain.value = 0.01; });
  // Wait for the analyser/RAF to reflect the quieter source, not the previous
  // loud frame that can still be painted immediately after changing the gain.
  await expect.poll(async () => { const value=await level(page,'a');return value>0.1&&value<0.5; }).toBe(true);
  const quiet = await level(page, 'a');
  await page.evaluate(() => { window.__aloFixtureAudio.microphoneGains.at(-1)!.gain.value = 0.2; });
  await expect.poll(() => level(page, 'a')).toBeGreaterThan(quiet + 0.2);
  await expect.poll(()=>page.getByTestId('speaker-a').evaluate(element=>Number((element as HTMLElement).style.getPropertyValue('--voice-level')))).toBeGreaterThan(quiet + 0.2);
  await expect.poll(() => level(page, 'b')).toBe(0);
  await fixture.voice(false);
  await expect.poll(() => level(page, 'a')).toBe(0);
  await page.keyboard.up('Space');
  fixture.translate('en', 'أين المدخل؟', 'Where is the entrance?', 'ar', 3);
  await expect(page.locator('.caption-main')).toHaveCSS('opacity', '1');
  await expect(page.getByTestId('speaker-b')).toHaveAttribute('data-speaking', 'true');
  await expect.poll(() => level(page, 'b')).toBeGreaterThan(0.1);
  await expect.poll(() => level(page, 'a')).toBe(0);
  await page.getByRole('button', { name: 'Mute translated audio', exact: true }).click();
  await expect.poll(() => level(page, 'b')).toBe(0);
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('.voice-meter[data-audio-source=none]')).toHaveCount(2);
  await expect.poll(() => level(page, 'a')).toBe(0);
  await expect.poll(() => level(page, 'b')).toBe(0);
  for(const field of await page.locator('.voice-field').all())await expect(field).toHaveCSS('opacity','0');
  expect(blockedNetwork).toEqual([]);
});

test('transfer stays pending through provider wait and scheduled silent output until actual playback',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await startEnglish(page);
  const surface=page.locator('.conversation');
  await hold(page,page.getByTestId('speaker-a').getByRole('button'));
  await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(0);
  await fixture.voice(false);await page.keyboard.up('Space');
  await expect(surface).toHaveAttribute('data-phase','translating');
  await expect(surface).toHaveAttribute('data-transfer-active','true');
  await expect(surface).toHaveAttribute('data-transfer-from','a');
  await expect.poll(()=>surface.evaluate(element=>Number((element as HTMLElement).style.getPropertyValue('--transfer-progress')))).toBeGreaterThan(.65);
  await expect(surface).toHaveAttribute('data-transfer-active','true');
  // A scheduled buffer is not yet sound: the first 700 ms is exactly zero PCM.
  const silenceThenVoice=Buffer.concat([Buffer.alloc(24_000*2*.7),Buffer.from(tone(1.5),'base64')]).toString('base64');
  fixture.translate('en','مرحبا','Hello','ar',silenceThenVoice);
  await expect(surface).toHaveAttribute('data-phase','speaking');
  await expect(surface).toHaveAttribute('data-transfer-active','true');
  await expect.poll(()=>level(page,'b')).toBeGreaterThan(0);
  await expect(surface).toHaveAttribute('data-transfer-active','false');
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await expect(surface).toHaveAttribute('data-transfer-active','false');
  expect(blockedNetwork).toEqual([]);
});

test('reduced motion removes transitions and uses stationary voice bars', async ({ page, blockedNetwork }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await instrument(page);
  const fixture = await installFixture(page);
  await startEnglish(page);
  await hold(page, page.getByTestId('speaker-a').getByRole('button'));
  await expect.poll(() => level(page, 'a')).toBeGreaterThan(0);
  const moving = await page.evaluate(() => Array.from(document.querySelectorAll('*')).flatMap(element => ['', '::before', '::after'].filter(pseudo => {
    const style = getComputedStyle(element, pseudo || null);
    return style.animationName !== 'none' || style.transitionDuration.split(',').some(duration => parseFloat(duration) > 0);
  }).map(pseudo => `${element.tagName}${pseudo}`)));
  expect(moving).toEqual([]);
  for (const bar of await page.locator('.voice-meter i').all()) await expect(bar).toHaveCSS('transform', 'none');
  await fixture.voice(false);
  await page.keyboard.up('Space');
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en', 'أين المدخل؟', 'Where is the entrance?', 'ar', 0.5);
  await expect(page.getByTestId('translation-b')).toHaveText('Where is the entrance?');
  await ready(page);
  expect(await page.evaluate(() => window.__aloMotionProbe.transitions)).toBe(0);
  expect(await page.evaluate(() => document.getAnimations().filter(animation => animation.playState === 'running').length)).toBe(0);
  expect(blockedNetwork).toEqual([]);
});
