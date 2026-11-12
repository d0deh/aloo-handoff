'use client';
import type { ConversationController } from '@/core/conversation';
import type { Settings } from '@/core/settings';
import type { Side } from '@/providers/types';
import { languages } from '@/providers/languages';
import { panelCopy } from '@/core/panel-copy';
import { messageFor } from '@/core/messages';
import { holdHaptic } from '@/browser/platform';
import { Icon } from './ui';

type Snapshot = ReturnType<ConversationController['getSnapshot']>;
type Props = { snapshot:Snapshot;settings:Settings;locale:'ar'|'en';controller:Pick<ConversationController,'hold'|'release'|'pause'|'replay'|'setMuted'|'recordInteraction'>;onEnd:()=>void;onResume:()=>void;onReconnect:()=>void;onManual:()=>void };
function Speaker({ side, snapshot, settings, controller }: Pick<Props,'snapshot'|'settings'|'controller'> & {side:Side}) {
  const language=languages.find(value=>value.code===settings[side])!;
  const copy=panelCopy[language.code];
  const other=side==='a'?'b':'a';
  const own=snapshot.captions[side].source;
  const incoming=snapshot.captions[other].translation;
  const listening=snapshot.micLive&&(snapshot.activeSide===side||snapshot.mode==='auto'&&!snapshot.activeSide);
  const speaking=snapshot.phase==='speaking'&&snapshot.speakingSide===side;
  const blocked=snapshot.phase!=='ready'&&!(snapshot.phase==='listening'&&snapshot.activeSide===side);
  const status=listening?copy.listening:speaking?copy.speaking:snapshot.phase==='connecting'?copy.connecting:snapshot.phase==='paused'||snapshot.phase==='error'?copy.paused:blocked?copy.wait:copy.ready;
  const label=listening?copy.listening:blocked?status:copy.hold;
  return <section className={`speaker speaker-${side}`} data-testid={`speaker-${side}`} data-listening={listening} data-speaking={speaking} lang={language.code} dir={language.rtl?'rtl':'ltr'} aria-label={language.native}>
    <div className="speaker-top"><span>{language.native}</span><span className="microphone-indicator" aria-label={listening?copy.mic:copy.micOff}><Icon name={listening?'mic':'mic-off'}/></span><span className="speaker-status sr-only" role="status">{status}</span></div>
    <div className="captions" aria-live="polite" aria-atomic="false" tabIndex={0}>
      {snapshot.error==='idle'&&<p className="idle-notice" role="status">{copy.idle}</p>}
      {incoming&&<p className="caption-main" lang={language.code} data-testid={`translation-${side}`}>{incoming}</p>}
      {own&&<p className="caption-source" lang={language.code} data-testid={`source-${side}`}>{own}</p>}
      {!own&&!incoming&&snapshot.error!=='idle'&&<p className="processing-notice">{copy.notice}</p>}
    </div>
    {snapshot.mode==='hold'?<button className="hold-button" data-state={listening?'listening':blocked?'blocked':'idle'} aria-disabled={blocked} aria-label={`${copy.hold} · ${language.native}`}
      onPointerDown={event=>{event.preventDefault();holdHaptic(!blocked);if(blocked)return;event.currentTarget.setPointerCapture(event.pointerId);controller.hold(side);}}
      onPointerUp={()=>controller.release(side)} onPointerCancel={()=>controller.release(side)} onLostPointerCapture={()=>controller.release(side)} onContextMenu={event=>event.preventDefault()}
      onKeyDown={event=>{if((event.key===' '||event.key==='Enter')&&!event.repeat){event.preventDefault();holdHaptic(!blocked);if(!blocked)controller.hold(side);}}}
      onKeyUp={event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();controller.release(side);}}} onBlur={()=>controller.release(side)}>
      <Icon name={listening?'wave':blocked?'mic-off':'mic'}/><span>{label}</span>
    </button>:<div className="hold-button auto-indicator" data-state={listening?'listening':'blocked'}><Icon name={listening?'wave':'mic-off'}/><span>{status}</span></div>}
  </section>;
}
export function ConversationView({snapshot,settings,locale,controller,onEnd,onResume,onReconnect,onManual}:Props) {
  const ar=locale==='ar';
  const labels=ar?{pause:'إيقاف مؤقت',resume:'متابعة',replay:'إعادة الصوت',mute:'كتم صوت الترجمة',unmute:'تشغيل صوت الترجمة',end:'إنهاء',reconnect:'إعادة الاتصال',manual:'استخدم الضغط للتحدث',continue:'متابعة',home:'الرئيسية',mic:'الميكروفون يعمل',off:'الميكروفون مغلق'}:{pause:'Pause',resume:'Resume',replay:'Replay',mute:'Mute translated audio',unmute:'Unmute translated audio',end:'End',reconnect:'Reconnect',manual:'Use hold to talk',continue:'Continue',home:'Home',mic:'Microphone live',off:'Microphone off'};
  const issue=snapshot.error==='idle'?null:snapshot.error??snapshot.fallback;
  const needsHome=issue==='tester_access_required'||issue==='rate_limited'||issue==='daily_budget_exhausted';
  const action=needsHome?onEnd:snapshot.phase==='paused'?onResume:snapshot.phase==='error'?onReconnect:onManual;
  const actionLabel=needsHome?labels.home:snapshot.phase==='paused'?labels.resume:snapshot.phase==='error'?labels.reconnect:snapshot.fallback==='long_utterance'?labels.continue:labels.manual;
  return <main className="conversation" onPointerDownCapture={()=>controller.recordInteraction()} onPointerUpCapture={()=>controller.recordInteraction()} onKeyDownCapture={()=>controller.recordInteraction()} onClickCapture={()=>controller.recordInteraction()} dir={ar?'rtl':'ltr'}>
    <Speaker side="b" snapshot={snapshot} settings={settings} controller={controller}/>
    <div className="conversation-center">
      {issue&&<div className="session-message" role="status"><p>{messageFor(issue,locale)}</p><button onClick={action}>{actionLabel}</button></div>}
      <div className="session-controls">
        <button disabled={snapshot.phase==='connecting'||snapshot.phase==='error'||!!issue&&snapshot.phase==='paused'} aria-label={snapshot.phase==='paused'?labels.resume:labels.pause} onClick={()=>snapshot.phase==='paused'?onResume():controller.pause()}><Icon name={snapshot.phase==='paused'?'play':'pause'}/></button>
        <button aria-label={labels.replay} disabled={!snapshot.canReplay||snapshot.phase!=='ready'} onClick={()=>controller.replay()}><Icon name="replay"/></button>
        <button aria-label={snapshot.muted?labels.unmute:labels.mute} aria-pressed={snapshot.muted} onClick={()=>controller.setMuted(!snapshot.muted)}><Icon name={snapshot.muted?'speaker-off':'speaker'}/></button>
        <button className="end-button" aria-label={labels.end} onClick={onEnd}><Icon name="close"/></button>
      </div>
      <span className="mic-state sr-only" role="status">{snapshot.micLive?labels.mic:labels.off}</span>
      {snapshot.mode==='auto'&&!issue&&<button className="manual-fallback" onClick={onManual}>{labels.manual}</button>}
    </div>
    <Speaker side="a" snapshot={snapshot} settings={settings} controller={controller}/>
  </main>;
}
