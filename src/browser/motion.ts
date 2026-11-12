import {flushSync} from 'react-dom';

type MotionKind = 'forward' | 'back' | 'swap' | 'state';
type Pending = {commit:()=>void;transition:ViewTransition;root:HTMLElement};
let pending:Pending|null = null;

// Only visual state belongs here. Start microphone/audio/clipboard operations in
// the original event handler, before asking the browser to capture a transition.
export function finishViewTransition() {
  const previous = pending;
  pending = null;
  if (!previous) return;
  previous.commit();
  previous.transition.skipTransition();
  delete previous.root.dataset.viewMotion;
}

export function transitionView(change:()=>void,kind:MotionKind='state') {
  finishViewTransition();
  if (typeof document==='undefined' || typeof document.startViewTransition!=='function' ||
      (typeof matchMedia==='function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    change();
    return;
  }
  const root = document.documentElement;
  let committed = false;
  const commit = () => {
    if (committed) return;
    committed = true;
    flushSync(change);
  };
  root.dataset.viewMotion = kind;
  try {
    const transition = document.startViewTransition(commit);
    const current = {commit,transition,root};
    pending = current;
    // A hidden document or a competing transition can skip animation; the
    // state change still runs, and rejected animation promises are not errors.
    void transition.ready.catch(()=>{});
    void transition.finished.catch(()=>{}).finally(()=>{
      if (pending!==current) return;
      pending = null;
      delete root.dataset.viewMotion;
    });
  } catch {
    commit();
    delete root.dataset.viewMotion;
  }
}
