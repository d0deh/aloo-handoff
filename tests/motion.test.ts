import {afterEach,expect,it,vi} from 'vitest';
import {finishViewTransition,transitionView} from '../src/browser/motion';

afterEach(()=>{finishViewTransition();vi.unstubAllGlobals();});
function browser(reduced=false) {
  const callbacks:Array<()=>void> = [];
  const transitions:Array<{skipTransition:ReturnType<typeof vi.fn>;finish:()=>void}> = [];
  const document = {
    documentElement:{dataset:{} as Record<string,string>},
    startViewTransition:vi.fn((callback:()=>void)=>{
      callbacks.push(callback);
      let finish!:()=>void;
      const finished = new Promise<void>(resolve=>{finish=resolve;});
      const transition={ready:Promise.resolve(),finished,skipTransition:vi.fn()};
      transitions.push({...transition,finish});
      return transition;
    }),
  };
  vi.stubGlobal('document',document);
  vi.stubGlobal('matchMedia',vi.fn(()=>({matches:reduced})));
  return {document,callbacks,transitions};
}

it('applies state immediately when view transitions are unavailable',()=>{
  vi.stubGlobal('document',{});
  const change=vi.fn();transitionView(change,'forward');
  expect(change).toHaveBeenCalledOnce();
});

it('skips native animation entirely under reduced motion',()=>{
  const {document}=browser(true);const change=vi.fn();
  transitionView(change,'swap');
  expect(change).toHaveBeenCalledOnce();
  expect(document.startViewTransition).not.toHaveBeenCalled();
  expect(document.documentElement.dataset.viewMotion).toBeUndefined();
});

it('commits a native visual change once and clears its direction after completion',async()=>{
  const b=browser();const change=vi.fn();
  transitionView(change,'back');
  expect(b.document.documentElement.dataset.viewMotion).toBe('back');
  expect(change).not.toHaveBeenCalled();
  b.callbacks[0]();b.callbacks[0]();
  expect(change).toHaveBeenCalledOnce();
  b.transitions[0].finish();await Promise.resolve();await Promise.resolve();
  expect(b.document.documentElement.dataset.viewMotion).toBeUndefined();
});

it('preserves ordered changes on rapid interactions without replaying a stale callback',()=>{
  const b=browser();const changes:string[]=[];
  transitionView(()=>changes.push('open'),'forward');
  transitionView(()=>changes.push('close'),'back');
  expect(changes).toEqual(['open']);
  expect(b.transitions[0].skipTransition).toHaveBeenCalledOnce();
  b.callbacks[1]();b.callbacks[0]();
  expect(changes).toEqual(['open','close']);
});

it('falls back once if native capture throws, including after it committed',()=>{
  const b=browser();const change=vi.fn();
  b.document.startViewTransition.mockImplementation(callback=>{callback();throw new Error('unsupported capture');});
  transitionView(change,'forward');
  expect(change).toHaveBeenCalledOnce();
  expect(b.document.documentElement.dataset.viewMotion).toBeUndefined();
});
