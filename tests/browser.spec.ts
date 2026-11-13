import { test, expect } from './browser-fixtures';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

test('browser fixtures block unmocked external HTTP and WebSocket connections', async ({ page, request, blockedNetwork }) => {
  await expect(request.get('https://example.invalid/test-network-block')).rejects.toThrow('External network is disabled');
  await page.goto('about:blank');
  await page.evaluate(async () => {
    await fetch('https://generativelanguage.googleapis.com/test-network-block').catch(() => {});
    await new Promise<void>(resolve => {
      const socket = new WebSocket('wss://generativelanguage.googleapis.com/test-network-block');
      socket.onclose = () => resolve();
      socket.onerror = () => resolve();
    });
  });
  expect(blockedNetwork).toEqual(['http', 'websocket']);
});

test('tester passcode UI obtains a secure cookie before sessions can be minted', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English', exact: true }).click();
  await page.getByRole('button', { name: 'Start conversation', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tester access' })).toBeVisible();
  await page.getByLabel('Passcode', { exact: true }).fill('wrong');
  const denied = page.waitForResponse(response => response.url().endsWith('/api/access') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  expect((await denied).status()).toBe(401);
  await expect(page.locator('form [role="alert"]')).toHaveText('Incorrect passcode.');
  await page.getByLabel('Passcode', { exact: true }).fill('local-e2e-passcode');
  const accepted = page.waitForResponse(response => response.url().endsWith('/api/access') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  expect((await accepted).status()).toBe(200);
  await expect(page.getByRole('dialog', { name: 'Before you start', exact: true })).toBeVisible();
  const cookie = (await context.cookies()).find(cookie => cookie.name === '__Host-alo-access');
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict' });
});

test('OpenAI transport delivers real loopback WebRTC audio and releases its muted player', async ({ page }) => {
  await page.goto('/');
  const source = readFileSync('src/browser/openai-transport.ts', 'utf8');
  const javascript = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  await page.addScriptTag({ content: javascript.replace('export class OpenAIWebRTCTransport', 'window.OpenAIWebRTCTransport = class OpenAIWebRTCTransport') });
  const result = await page.evaluate(async () => {
    const context = new AudioContext();
    await context.resume();
    const RealPeer = RTCPeerConnection;
    const sender = new RealPeer();
    const oscillator = context.createOscillator();
    const destination = context.createMediaStreamDestination();
    oscillator.connect(destination);
    oscillator.start();
    sender.addTrack(destination.stream.getAudioTracks()[0], destination.stream);
    const pending: RTCIceCandidate[] = [];
    window.RTCPeerConnection = class extends RealPeer {
      constructor() {
        super();
        this.addEventListener('icecandidate', event => {
          if (event.candidate) {
            if (sender.remoteDescription) void sender.addIceCandidate(event.candidate);
            else pending.push(event.candidate);
          }
        });
      }
    };
    const originalFetch = window.fetch;
    window.fetch = async (url, init) => {
      if (String(url).includes('/realtime/translations/calls')) {
        await sender.setRemoteDescription({ type: 'offer', sdp: String(init?.body) });
        for (const candidate of pending) await sender.addIceCandidate(candidate);
        await sender.setLocalDescription(await sender.createAnswer());
        // Gather candidates into the answer; the app sends no trickle signaling.
        if (sender.iceGatheringState !== 'complete') await new Promise<void>(resolve => {
          sender.addEventListener('icegatheringstatechange', () => { if (sender.iceGatheringState === 'complete') resolve(); });
        });
        return new Response(sender.localDescription!.sdp);
      }
      return originalFetch(url, init);
    };
    type Transport = { connect: (token: string, handlers: { message: () => void; audio: (frame: { samples: Float32Array }) => void; error: () => void }) => Promise<void>; close: () => void; remotePlayers: HTMLAudioElement[] };
    const Constructor = (window as unknown as { OpenAIWebRTCTransport: new (context: AudioContext) => Transport }).OpenAIWebRTCTransport;
    const transport = new Constructor(context);
    let peak = 0;
    let frames = 0;
    let failed = false;
    try {
      await transport.connect('local-loopback-only', { message() {}, audio(frame) { frames++; for (const sample of frame.samples) peak = Math.max(peak, Math.abs(sample)); }, error() { failed = true; } });
      const deadline = performance.now() + 4000;
      while (peak < 0.01 && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
      const players = [...(transport.remotePlayers ?? [])];
      transport.close();
      return { peak, frames, failed, muted: players.length === 1 && players.every(player => player.muted), released: players.every(player => player.srcObject === null && player.paused) };
    } finally {
      transport.close(); sender.close(); oscillator.stop();
      destination.stream.getTracks().forEach(track => track.stop());
      await context.close(); window.fetch = originalFetch; window.RTCPeerConnection = RealPeer;
    }
  });
  expect(result.failed).toBe(false);
  expect(result.peak).toBeGreaterThan(0.01);
  expect(result.frames).toBeGreaterThan(0);
  expect(result.muted).toBe(true);
  expect(result.released).toBe(true);
});
