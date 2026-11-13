'use client';
import {useEffect,useRef,useState,type PointerEvent,type RefObject} from 'react';
import type { ConversationController } from '@/core/conversation';
import type { Settings } from '@/core/settings';
import type { Side } from '@/providers/types';
import { languages } from '@/providers/languages';
import { panelCopy, firstTurnPrompt } from '@/core/panel-copy';
import { participantRecovery, recoveryActions, retryIn, type RecoveryAction } from '@/core/conversation-copy';
import { holdHaptic } from '@/browser/platform';
import { Icon } from './ui';

type Snapshot = ReturnType<ConversationController['getSnapshot']>;
type Props = { snapshot:Snapshot;settings:Settings;locale:'ar'|'en';readLevels:()=>Readonly<{microphone:number;playback:number}>;controller:Pick<ConversationController,'hold'|'release'|'pause'|'replay'|'setMuted'|'recordInteraction'>;onEnd:()=>void;onResume:()=>void;onReconnect:()=>void;onManual:()=>void };
const isWaiting=(snapshot:Snapshot)=>snapshot.phase==='translating'&&(snapshot.activeSide!==null||!snapshot.captions.a.translation&&!snapshot.captions.b.translation);
function RetryCountdown({deadline,language}:{deadline:number;language:typeof languages[number]['code']}) {
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
  const format=new Intl.NumberFormat(language,{minimumIntegerDigits:2});
  return seconds>0?<span className="retry-countdown">{retryIn[language]} <bdi dir="ltr">{format.format(Math.floor(seconds/60))}:{format.format(seconds%60)}</bdi></span>:null;
}
function TalkSignal({meter,side}:{meter:RefObject<HTMLSpanElement|null>;side:Side}) {
  return <span className="talk-signal" aria-hidden="true"><Icon name="mic"/><span ref={meter} className="voice-meter" data-side={side}><i/><i/><i/><i/></span></span>;
}
function Speaker({ side, snapshot, settings, controller,meter }: Pick<Props,'snapshot'|'settings'|'controller'> & {side:Side;meter:RefObject<HTMLSpanElement|null>}) {
  const heldPointer=useRef<number|null>(null),heldKey=useRef<string|null>(null);
  const language=languages.find(value=>value.code===settings[side])!;
  const copy=panelCopy[language.code];
  const other=side==='a'?'b':'a';
  const own=snapshot.captions[side].source;
  const incoming=snapshot.captions[other].translation;
  const listening=snapshot.micLive&&(snapshot.activeSide===side||snapshot.mode==='auto'&&!snapshot.activeSide);
  const speaking=snapshot.phase==='speaking'&&snapshot.speakingSide===side;
  const waiting=isWaiting(snapshot);
  const blocked=snapshot.phase!=='ready'&&!(snapshot.phase==='listening'&&snapshot.activeSide===side);
  const status=listening?copy.listening:speaking?copy.speaking:snapshot.phase==='connecting'?copy.connecting:snapshot.phase==='paused'||snapshot.phase==='error'?copy.paused:blocked?copy.wait:copy.ready;
  const label=listening?copy.listening:blocked?status:copy.hold;
  const [noticeBefore,noticeAfter]=copy.notice.split('{provider}');
  const provider=settings.provider==='openai'?'OpenAI':'Google Gemini';
  const endHold=(button:HTMLButtonElement)=>{
    const pointerId=heldPointer.current;
    const held=pointerId!==null||heldKey.current!==null;
    heldPointer.current=null;heldKey.current=null;
    if(held)controller.release(side);
    // Capture can disappear before the ending event, including on mobile Safari.
    if(pointerId!==null)try{if(button.hasPointerCapture(pointerId))button.releasePointerCapture(pointerId);}catch{/* Capture may already be released. */}
  };
  const endPointer=(event:PointerEvent<HTMLButtonElement>)=>{
    if(heldPointer.current===event.pointerId)endHold(event.currentTarget);
  };
  useEffect(()=>{if(!listening){heldPointer.current=null;heldKey.current=null;}},[listening]);
  return <section className={`speaker speaker-${side}`} data-testid={`speaker-${side}`} data-listening={listening} data-speaking={speaking} data-waiting={waiting} data-translated={!!(snapshot.captions.a.translation||snapshot.captions.b.translation)} lang={language.code} dir={language.rtl?'rtl':'ltr'} aria-label={language.native}>
    <span className="voice-field" aria-hidden="true"/>
    <div className="speaker-top"><span className="speaker-language"><i aria-hidden="true"/>{language.native}</span><span className="speaker-status sr-only" role="status" aria-label={`${status} · ${listening?copy.mic:copy.micOff}`}>{status}</span></div>
    <div className="captions" data-empty={!own&&!incoming} aria-live="polite" aria-atomic="false" tabIndex={0}>
      {incoming&&<p className="caption-main" lang={language.code} data-testid={`translation-${side}`}>{incoming}<span key={incoming} className="caption-arrival" aria-hidden="true"/></p>}
      {own&&<p className="caption-source" lang={language.code} data-testid={`source-${side}`}>{own}<span key={own} className="caption-arrival" aria-hidden="true"/></p>}
      {!own&&!incoming&&!waiting&&snapshot.phase!=='paused'&&<div className="first-turn">
        <p className="first-turn-prompt">{snapshot.mode==='hold'?copy.hold:firstTurnPrompt[language.code]}</p>
        <p className="processing-notice">{noticeBefore}<bdi dir="ltr">{provider}</bdi>{noticeAfter}</p>
      </div>}
    </div>
    {snapshot.mode==='hold'?<button className="hold-button" data-state={listening?'listening':blocked?'blocked':'idle'} aria-disabled={blocked} aria-label={label}
      onPointerDown={event=>{event.preventDefault();if(event.button!==0||heldPointer.current!==null||heldKey.current!==null)return;holdHaptic(!blocked);if(blocked)return;heldPointer.current=event.pointerId;controller.hold(side);try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* Hold still starts when browser capture is unavailable. */}}}
      onPointerMove={event=>{if(heldPointer.current!==event.pointerId)return;const bounds=event.currentTarget.getBoundingClientRect();if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)endPointer(event);}}
      onPointerLeave={endPointer} onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer} onContextMenu={event=>event.preventDefault()}
      onKeyDown={event=>{if((event.key===' '||event.key==='Enter')&&!event.repeat){event.preventDefault();if(heldPointer.current!==null||heldKey.current!==null)return;holdHaptic(!blocked);if(!blocked){heldKey.current=event.key;controller.hold(side);}}}}
      onKeyUp={event=>{if(event.key===heldKey.current){event.preventDefault();endHold(event.currentTarget);}}} onBlur={event=>endHold(event.currentTarget)}>
      <TalkSignal meter={meter} side={side}/><span>{label}</span>
    </button>:<div className="hold-button auto-indicator" data-state={listening?'listening':'blocked'}><TalkSignal meter={meter} side={side}/><span>{status}</span></div>}
  </section>;
}
export function ConversationView({snapshot,settings,locale,readLevels,controller,onEnd,onResume,onReconnect,onManual}:Props) {
  const meterA=useRef<HTMLSpanElement>(null),meterB=useRef<HTMLSpanElement>(null);
  const surface=useRef<HTMLElement>(null);
  const transfer=useRef<{source:Side;at:number;pending:boolean}|null>(null);
  const {micLive,activeSide,speakingSide,phase}=snapshot;
  const waiting=isWaiting(snapshot);
  const stopped=phase==='paused'||phase==='error'||phase==='ended';
  useEffect(()=>{
    const meters=[meterA.current,meterB.current];
    const panels=meters.map(meter=>meter?.closest<HTMLElement>('.speaker'));
    const root=surface.current;
    const reset=()=>meters.forEach((meter,index)=>{if(meter){meter.style.setProperty('--voice-level','0');meter.dataset.audioSource='none';panels[index]?.style.setProperty('--voice-level','0');}});
    if(waiting&&activeSide&&(!transfer.current?.pending||transfer.current.source!==activeSide))transfer.current={source:activeSide,at:performance.now(),pending:true};
    if(!waiting&&phase!=='speaking')transfer.current=null;
    if(root){root.dataset.transferActive=String(!!transfer.current?.pending);root.dataset.transferFrom=transfer.current?.source??'';}
    if(!micLive&&phase!=='speaking'&&!transfer.current?.pending){reset();return;}
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    // These are the same surface-motion tokens used by the CSS, not audio timers.
    const motion=root?getComputedStyle(root).getPropertyValue('--motion-launch').trim():'640ms';
    const duration=(parseFloat(motion)||640)*(motion.endsWith('ms')?1:1000);
    let frame=0;
    const paint=()=>{
      const levels=readLevels();
      meters.forEach((meter,index)=>{
        if(!meter)return;
        const side=index===0?'a':'b';
        // Before Auto knows the language, both existing listening indicators
        // share the single microphone level; never invent a detected speaker.
        const microphone=micLive&&(activeSide===side||snapshot.mode==='auto'&&!activeSide);
        const playback=phase==='speaking'&&speakingSide===side;
        const raw=microphone?levels.microphone:playback?levels.playback:0;
        const amplitude=Math.sqrt(Math.min(1,Math.max(0,raw)*8));
        const value=(reduced.matches?Math.ceil(amplitude*3)/3:amplitude).toFixed(3);
        if(meter.style.getPropertyValue('--voice-level')!==value){meter.style.setProperty('--voice-level',value);panels[index]?.style.setProperty('--voice-level',value);}
        const source=microphone?'microphone':playback?'playback':'none';
        if(meter.dataset.audioSource!==source)meter.dataset.audioSource=source;
      });
      const travelling=transfer.current;
      if(root&&travelling?.pending){
        // `speaking` means buffers were scheduled. Hand over on an observed
        // post-gain playback sample; muted output has no audible onset to await.
        if(phase==='speaking'&&(levels.playback>0||snapshot.muted)){
          travelling.pending=false;root.dataset.transferActive='false';root.style.setProperty('--transfer-progress','1');
        }else{
          // Approach the listener while waiting; only playback or cancellation
          // ends the state, regardless of how long the provider takes.
          const progress=reduced.matches?1:Math.min(.9,1-Math.exp(-(performance.now()-travelling.at)/(duration*2)));
          root.style.setProperty('--transfer-progress',progress.toFixed(3));
        }
      }
      frame=requestAnimationFrame(paint);
    };
    paint();
    return()=>{cancelAnimationFrame(frame);reset();};
  },[readLevels,micLive,phase,activeSide,speakingSide,snapshot.mode,snapshot.muted,waiting]);
  const ar=locale==='ar';
  const labels=ar?{pause:'إيقاف مؤقت',resume:'متابعة',replay:'إعادة الصوت',mute:'كتم صوت الترجمة',unmute:'تشغيل صوت الترجمة',end:'إنهاء',reconnect:'إعادة الاتصال',manual:'استخدم الضغط للتحدث',home:'الرئيسية',mic:'الميكروفون يعمل',off:'الميكروفون مغلق'}:{pause:'Pause',resume:'Resume',replay:'Replay',mute:'Mute translated audio',unmute:'Unmute translated audio',end:'End',reconnect:'Reconnect',manual:'Use hold to talk',home:'Home',mic:'Microphone live',off:'Microphone off'};
  const issue=snapshot.error==='idle'?null:snapshot.error??snapshot.fallback;
  const messageCode=snapshot.error==='idle'?'idle':issue??(phase==='paused'?'paused':null);
  const noticeOnly=(issue==='no_translation'&&snapshot.phase==='ready'&&snapshot.mode==='hold')||
    (issue==='long_utterance'&&(snapshot.mode==='hold'||snapshot.phase!=='ready')&&snapshot.phase!=='paused');
  const recovery=!!issue&&!noticeOnly;
  const needsHome=issue==='tester_access_required'||issue==='rate_limited'||issue==='daily_budget_exhausted';
  const action=needsHome?onEnd:snapshot.phase==='paused'?onResume:snapshot.phase==='error'?onReconnect:onManual;
  const actionLabel=needsHome?labels.home:snapshot.phase==='paused'?labels.resume:snapshot.phase==='error'?labels.reconnect:labels.manual;
  const actionKey:RecoveryAction=needsHome?'home':phase==='paused'?'resume':phase==='error'?'reconnect':'manual';
  const namedAction=recovery||phase==='paused';
  const primaryAction=recovery?action:phase==='paused'?onResume:()=>controller.pause();
  const primaryLabel=recovery?actionLabel:phase==='paused'?labels.resume:labels.pause;
  return <main ref={surface} className="conversation" data-screen="conversation" data-phase={snapshot.phase} data-fields-off={stopped} data-waiting={waiting} onPointerDownCapture={()=>controller.recordInteraction()} onPointerUpCapture={()=>controller.recordInteraction()} onKeyDownCapture={()=>controller.recordInteraction()} onClickCapture={()=>controller.recordInteraction()} dir={ar?'rtl':'ltr'}>
    <span className="voice-transfer" aria-hidden="true"/>
    <Speaker side="b" snapshot={snapshot} settings={settings} controller={controller} meter={meterB}/>
    <div className="conversation-center" data-expanded={!!messageCode}>
      {messageCode&&<div className="session-message" data-notice-only={noticeOnly} role="status">{(['b','a'] as const).map(side=>{
        const language=languages.find(value=>value.code===settings[side])!;
        return <p key={side} className={`participant-message message-${side}${messageCode==='idle'?' idle-notice':''}`} data-message-side={side} lang={language.code} dir={language.rtl?'rtl':'ltr'}>{participantRecovery(language.code,messageCode)}{snapshot.retryAt&&messageCode==='rate_limited'?<RetryCountdown key={snapshot.retryAt} deadline={snapshot.retryAt} language={language.code}/>:null}</p>;
      })}</div>}
      <div className="session-controls" data-recovery={namedAction}>
        <button className={`session-primary${namedAction?' recovery-action':''}`} disabled={phase==='connecting'||phase==='error'&&!recovery} aria-label={primaryLabel} onClick={primaryAction}><Icon name={namedAction?(needsHome?'back':actionKey==='manual'?'mic':phase==='paused'?'play':'replay'):'pause'}/>{namedAction?<span className="recovery-labels">{(['b','a'] as const).map(side=>{const language=languages.find(value=>value.code===settings[side])!;return <span key={side} lang={language.code} dir={language.rtl?'rtl':'ltr'}>{recoveryActions[language.code][phase==='paused'&&!recovery?'resume':actionKey]}</span>;})}<span className="sr-only">{primaryLabel}</span></span>:<span className="sr-only">{primaryLabel}</span>}</button>
        <button className="session-replay" aria-label={labels.replay} disabled={!snapshot.canReplay||snapshot.phase!=='ready'} onClick={()=>controller.replay()}><Icon name="replay"/></button>
        <button aria-label={snapshot.muted?labels.unmute:labels.mute} aria-pressed={snapshot.muted} onClick={()=>controller.setMuted(!snapshot.muted)}><Icon name={snapshot.muted?'speaker-off':'speaker'}/></button>
        <button className="end-button" aria-label={labels.end} onClick={onEnd}><Icon name="close"/></button>
      </div>
      <span className="mic-state sr-only" role="status">{snapshot.micLive?labels.mic:labels.off}</span>
      {snapshot.mode==='auto'&&!issue&&<button className="manual-fallback" onClick={onManual}>{labels.manual}</button>}
    </div>
    <Speaker side="a" snapshot={snapshot} settings={settings} controller={controller} meter={meterA}/>
  </main>;
}
