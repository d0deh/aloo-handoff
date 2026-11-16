import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioFrame } from '../src/providers/types';
import type { BrowserAudio } from '../src/browser/audio';
import { DEFAULT_SETTINGS } from '../src/core/settings';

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
    setCapture: vi.fn(), releaseMicrophone: vi.fn(), stopPlayback: vi.fn(), close: vi.fn(), setMuted: vi.fn(), beginReply: vi.fn(),
    preparePlayback: (value:AudioFrame) => value, play: vi.fn(),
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
    const frame = {samples:new Float32Array([0.2]),sampleRate:24000}; f.frame(frame); expect(connection.sendAudio).toHaveBeenCalledWith(frame);
    handlers.audio(frame); expect(connection.setInputMuted).toHaveBeenLastCalledWith(true); expect(f.audio.setCapture).toHaveBeenLastCalledWith(false);
    f.drain(); vi.advanceTimersByTime(250); expect(connection.setInputMuted).toHaveBeenLastCalledWith(false);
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
});
