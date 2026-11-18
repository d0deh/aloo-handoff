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

for (const closer of ['client','provider'] as const) test(`GPT-Live sends the microphone track directly and releases the connection when the ${closer} closes it`, async ({page}) => {
  await page.goto('/');
  const source=readFileSync('src/browser/openai-transport.ts','utf8');
  const javascript=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  await page.addScriptTag({content:javascript.replace('export class OpenAIWebRTCTransport','window.OpenAIWebRTCTransport = class OpenAIWebRTCTransport')});
  const result=await page.evaluate(async(closer)=>{
    const context=new AudioContext(); await context.resume();
    const RealPeer=RTCPeerConnection; const remote=new RealPeer();
    const oscillator=context.createOscillator(), destination=context.createMediaStreamDestination(); oscillator.connect(destination); oscillator.start(); remote.addTrack(destination.stream.getAudioTracks()[0],destination.stream);
    let closeRequests=0,remoteGotMic=false;
    let remoteChannel!: RTCDataChannel;
    remote.ontrack=()=>{remoteGotMic=true;};
    remote.ondatachannel=event=>{
      remoteChannel=event.channel;
      remoteChannel.onopen=()=>remoteChannel.send(JSON.stringify({type:'session.started'}));
      remoteChannel.onmessage=event=>{
        if(JSON.parse(event.data).type==='session.close'){
          closeRequests++;
          remoteChannel.send(JSON.stringify({type:'session.closed'}));
        }
      };
    };
    const oldFetch=window.fetch;let requests=0,offerHasPair=false;
    window.fetch=async(url,init)=>{
      if(String(url)==='/api/gpt-live'){
        requests++;const offer=JSON.parse(String(init?.body));offerHasPair=offer.a==='en'&&offer.b==='ar'&&offer.sdp.startsWith('v=0');
        await remote.setRemoteDescription({type:'offer',sdp:offer.sdp});await remote.setLocalDescription(await remote.createAnswer());
        if(remote.iceGatheringState!=='complete')await new Promise<void>(resolve=>remote.addEventListener('icegatheringstatechange',()=>{if(remote.iceGatheringState==='complete')resolve();}));
        return Response.json({sdp:remote.localDescription!.sdp});
      } return oldFetch(url,init);
    };
    type Transport={connect:(token:string,handlers:{message:(event:{type:string})=>void;audio:(frame:{samples:Float32Array})=>void;error:()=>void})=>Promise<void>;setInputMuted:(muted:boolean)=>void;close:()=>void};
    const Constructor=(window as unknown as {OpenAIWebRTCTransport:new(context:AudioContext,pair:{a:string;b:string},direct:{microphone:MediaStreamTrack;output:AudioNode})=>Transport}).OpenAIWebRTCTransport;
    const mic=context.createOscillator(),micOut=context.createMediaStreamDestination();mic.connect(micOut);mic.start();const microphone=micOut.stream.getAudioTracks()[0];
    const output=context.createAnalyser();output.fftSize=2048;const played=new Float32Array(2048);let playedPeak=0;
    const transport=new Constructor(context,{a:'en',b:'ar'},{microphone,output});let peak=0,failed=false;
    try{
      await transport.connect('',{message(event){if(event.type==='session.closed')transport.close();},audio(frame){for(const value of frame.samples)peak=Math.max(peak,Math.abs(value));},error(){failed=true;}});
      const deadline=performance.now()+4000;while((peak<0.01||playedPeak<0.01)&&performance.now()<deadline){await new Promise(resolve=>setTimeout(resolve,50));output.getFloatTimeDomainData(played);for(const value of played)playedPeak=Math.max(playedPeak,Math.abs(value));}
      transport.setInputMuted(true);const micMuted=!microphone.enabled;
      const closed=new Promise<void>(resolve=>remoteChannel.addEventListener('close',()=>resolve(),{once:true}));
      if(closer==='client')transport.close();
      else remoteChannel.send(JSON.stringify({type:'session.closed'}));
      await closed;
      return {requests,offerHasPair,peak,playedPeak,remoteGotMic,micMuted,micStillLive:microphone.readyState==='live',failed,closeRequests};
    }finally{transport.close();remote.close();oscillator.stop();mic.stop();microphone.stop();destination.stream.getTracks().forEach(track=>track.stop());await context.close();window.fetch=oldFetch;window.RTCPeerConnection=RealPeer;}
  },closer);
  expect(result.requests).toBe(1);expect(result.offerHasPair).toBe(true);expect(result.failed).toBe(false);expect(result.peak).toBeGreaterThan(0.01);expect(result.closeRequests).toBe(closer==='client'?1:0);
  // The reply reaches the output node in the audio graph, and the conversation keeps ownership of the microphone.
  expect(result.playedPeak).toBeGreaterThan(0.01);expect(result.remoteGotMic).toBe(true);expect(result.micMuted).toBe(true);expect(result.micStillLive).toBe(true);
});

test('GPT-Live preserves a daily-limit refusal for the recovery message', async ({page}) => {
  await page.goto('/');
  const source=readFileSync('src/browser/openai-transport.ts','utf8');
  const javascript=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
  await page.addScriptTag({content:javascript.replace('export class OpenAIWebRTCTransport','window.OpenAIWebRTCTransport = class OpenAIWebRTCTransport')});
  const result=await page.evaluate(async()=>{
    const context=new AudioContext();await context.resume();const original=window.fetch;
    window.fetch=async(url,init)=>String(url)==='/api/gpt-live'?Response.json({error:'daily_budget_exhausted'},{status:429}):original(url,init);
    type Transport={connect:(token:string,handlers:{message:()=>void;audio:()=>void;error:()=>void})=>Promise<void>;close:()=>void};
    const Constructor=(window as unknown as {OpenAIWebRTCTransport:new(context:AudioContext,pair:{a:string;b:string})=>Transport}).OpenAIWebRTCTransport;
    const transport=new Constructor(context,{a:'en',b:'ar'});
    try{await transport.connect('',{message(){},audio(){},error(){}});return 'unexpected_success';}
    catch(error){return error instanceof Error?error.message:'unknown';}
    finally{transport.close();window.fetch=original;await context.close();}
  });
  expect(result).toBe('daily_budget_exhausted');
});
