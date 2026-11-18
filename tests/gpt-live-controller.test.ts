import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioFrame } from '../src/providers/types';
import type { BrowserAudio } from '../src/browser/audio';
import { DEFAULT_SETTINGS } from '../src/core/settings';
import { participantRecovery } from '../src/core/conversation-copy';

const fixture = vi.hoisted(() => ({ current: null as null | { handlers?: {message:(value:unknown)=>void;audio:(frame:AudioFrame)=>void;error:(code:string)=>void}; close:ReturnType<typeof vi.fn>; setInputMuted:ReturnType<typeof vi.fn>; sendAudio:ReturnType<typeof vi.fn> } }));
vi.mock('../src/browser/openai-transport', () => ({ OpenAIWebRTCTransport: class {
  handlers?: {message:(value:unknown)=>void;audio:(frame:AudioFrame)=>void;error:(code:string)=>void};
  close = vi.fn(); setInputMuted = vi.fn(); sendAudio = vi.fn();
  constructor() { fixture.current = this; }
  async connect(_token:string, handlers:NonNullable<typeof this.handlers>) { this.handlers = handlers; }
} }));
import { GptLiveController } from '../src/browser/gpt-live-controller';

function audioFixture() {
  let frame: (value:AudioFrame)=>void = () => {}, drain = () => {};
  const audio = {
    context: {}, unlock: vi.fn().mockResolvedValue(undefined), initialize: vi.fn().mockResolvedValue(undefined),
    onFrame: (cb: typeof frame) => { frame = cb; }, onDrain: (cb: typeof drain) => { drain = cb; }, onError: vi.fn(), onInterruption: vi.fn(),
    setCapture: vi.fn(), releaseMicrophone: vi.fn(), stopPlayback: vi.fn(), close: vi.fn(), setMuted: vi.fn(), play: vi.fn(),
    microphoneTrack: () => ({}), externalOutput: () => ({}), setExternalPlayback: vi.fn(),
  };
  return { audio, frame:(value:AudioFrame)=>frame(value), drain:()=>drain() };
}
beforeEach(() => { vi.useFakeTimers(); fixture.current = null; });
afterEach(() => vi.useRealTimers());
describe('GPT-Live conversation lifecycle', () => {
  it('uses one session, gates playback, pauses and ignores old callbacks', async () => {
    const f = audioFixture(); const controller = new GptLiveController({...DEFAULT_SETTINGS,provider:'gpt-live'}, f.audio as unknown as BrowserAudio);
    await controller.start(); const connection = fixture.current!; const handlers = connection.handlers!;
    expect(controller.getSnapshot().micLive).toBe(true);
    const frame = {samples:new Float32Array(480).fill(0.2),sampleRate:24000}, quiet = {samples:new Float32Array(480),sampleRate:24000};
    handlers.audio(frame); expect(connection.setInputMuted).toHaveBeenLastCalledWith(true); expect(f.audio.setCapture).toHaveBeenLastCalledWith(false);
    expect(f.audio.setExternalPlayback).toHaveBeenLastCalledWith(true); expect(f.audio.play).not.toHaveBeenCalled();
    // The reply plays from WebRTC directly; quiet frames time the end, and only one drain starts the tail.
    for (let i = 0; i < 14; i++) handlers.audio(quiet); vi.advanceTimersByTime(250); expect(connection.setInputMuted).toHaveBeenLastCalledWith(true);
    handlers.audio(quiet); expect(f.audio.setExternalPlayback).toHaveBeenLastCalledWith(false);
    for (let i = 0; i < 20; i++) { handlers.audio(quiet); vi.advanceTimersByTime(20); }
    vi.advanceTimersByTime(250); expect(connection.setInputMuted).toHaveBeenLastCalledWith(false); expect(controller.getSnapshot().micLive).toBe(true);
    handlers.message({type:'session.input_transcript.delta',delta:'hello',start_ms:1,end_ms:20});
    expect(controller.getSnapshot().liveCurrent?.source).toBe('hello');
    handlers.message({type:'session.delegation.created'}); expect(controller.getDelegationCount()).toBe(1);
    controller.pause(); expect(connection.close).toHaveBeenCalledOnce(); expect(f.audio.releaseMicrophone).toHaveBeenCalledOnce();
    handlers.message({type:'session.output_transcript.delta',delta:'late',start_ms:30,end_ms:50});
    expect(controller.getSnapshot().phase).toBe('paused'); expect(controller.getSnapshot().liveCurrent).toBeUndefined();
    controller.end(); expect(f.audio.close).toHaveBeenCalledOnce();
  });
  it('pauses after one minute without speech and resumes only when requested', async () => {
    const f = audioFixture(); const controller = new GptLiveController({...DEFAULT_SETTINGS,provider:'gpt-live'}, f.audio as unknown as BrowserAudio);
    await controller.start(); const first = fixture.current!;
    vi.advanceTimersByTime(60000); expect(controller.getSnapshot().phase).toBe('paused'); expect(first.close).toHaveBeenCalledOnce();
    await controller.resume(); expect(fixture.current).not.toBe(first); expect(controller.getSnapshot().micLive).toBe(true);
    controller.end();
  });
  it('reports the five-minute cap rather than claiming inactivity', async () => {
    const f = audioFixture(); const controller = new GptLiveController({...DEFAULT_SETTINGS,provider:'gpt-live'}, f.audio as unknown as BrowserAudio);
    await controller.start();
    for(let i=0;i<9;i++){vi.advanceTimersByTime(30000);fixture.current!.handlers!.message({type:'session.input_transcript.delta',delta:'x',start_ms:i*1000,end_ms:i*1000+1});}
    vi.advanceTimersByTime(30000);
    expect(controller.getSnapshot()).toMatchObject({phase:'paused',error:'session_limit'});
    controller.end();
  });
  it('reports a dropped connection instead of a generic setup error', async () => {
    const f = audioFixture(); const controller = new GptLiveController({...DEFAULT_SETTINGS,provider:'gpt-live'}, f.audio as unknown as BrowserAudio);
    await controller.start(); fixture.current!.handlers!.error('connection_lost');
    expect(controller.getSnapshot()).toMatchObject({phase:'paused',error:'gpt_live_connection_lost'});
    controller.end();
  });
  it('releases the mic when the provider closes a session before the data channel closes', async () => {
    const f = audioFixture();
    const controller = new GptLiveController(DEFAULT_SETTINGS, f.audio as unknown as BrowserAudio);
    await controller.start();
    expect(f.audio.initialize).toHaveBeenCalledWith('direct');
    fixture.current!.handlers!.message({type:'session.closed'});
    expect(controller.getSnapshot()).toMatchObject({phase:'paused', micLive:false});
    expect(f.audio.releaseMicrophone).toHaveBeenCalledOnce();
    controller.end();
  });
  it('gives both participants actionable messages for the cap, refusal and drop', () => {
    expect(participantRecovery('en','session_limit')).toMatch(/five-minute.*Resume/);
    expect(participantRecovery('ar','session_limit')).toMatch(/خمس دقائق.*متابعة/);
    expect(participantRecovery('en','daily_budget_exhausted')).toMatch(/limit.*tomorrow/i);
    expect(participantRecovery('ar','daily_budget_exhausted')).toMatch(/حد.*غدًا/);
    expect(participantRecovery('en','gpt_live_connection_lost')).toMatch(/lost.*Resume/);
    expect(participantRecovery('ar','gpt_live_connection_lost')).toMatch(/انقطع.*متابعة/);
  });
});
