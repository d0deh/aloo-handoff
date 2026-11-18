'use client';
import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent,type RefObject} from 'react';
import type { ConversationController } from '@/core/conversation';
import type { Settings, ConversationLayout } from '@/core/settings';
import type { Language, Side } from '@/providers/types';
import { languages } from '@/providers/languages';
import { panelCopy, firstTurnPrompt } from '@/core/panel-copy';
import { participantRecovery, recoveryActions, retryIn, type RecoveryAction } from '@/core/conversation-copy';
import { tapTiming } from '@/core/tap';
import { holdHaptic } from '@/browser/platform';
import { Icon } from './ui';

type Snapshot = ReturnType<ConversationController['getSnapshot']>;
type Props = { snapshot:Snapshot;settings:Settings;locale:'ar'|'en';layout:ConversationLayout;onLayoutChange:(layout:ConversationLayout)=>void;readLevels:()=>Readonly<{microphone:number;playback:number}>;controller:Pick<ConversationController,'hold'|'release'|'tapRelease'|'pause'|'replay'|'setMuted'|'recordInteraction'>;onEnd:()=>void;onResume:()=>void;onReconnect:()=>void;onManual:()=>void };
const textLanguage=(code:Language)=>languages.find(language=>language.code===code)!;
const textAttributes=(code:Language)=>({lang:code,dir:textLanguage(code).rtl?'rtl':'ltr'});
const isWaiting=(snapshot:Snapshot)=>snapshot.phase==='translating'&&(snapshot.activeSide!==null||!snapshot.captions.a.translation&&!snapshot.captions.b.translation);
function measureCaptionOverflow(scroll:HTMLElement){
  if(scroll.classList.contains('listener-text-box'))return;
  // Measure natural leading only when content or bounds change. Restore the
  // scroll position after the temporary smaller layout, including at the end.
  const position=scroll.scrollTop;
  scroll.dataset.overflow='false';
  const captions=scroll.classList.contains('captions')?Array.from(scroll.querySelectorAll<HTMLElement>(':scope > .caption-main,:scope > .caption-source')):[];
  // Arabic font ink can extend scrollHeight beyond fitting line boxes. Only
  // the facing caption paragraphs use their local layout extent here.
  const height=captions.length?Math.max(...captions.map(text=>text.offsetTop+text.offsetHeight)):scroll.scrollHeight;
  scroll.dataset.overflow=String(height>scroll.clientHeight+1);
  scroll.scrollTop=position;
}
function clipCaptions(scroll:HTMLElement){
  // Read every box first, then write: interleaving forces one layout per
  // paragraph, and the history grows through the conversation.
  const scrollTop=scroll.scrollTop,viewport=scroll.clientHeight,scrollHeight=scroll.scrollHeight;
  const clips=Array.from(scroll.querySelectorAll<HTMLElement>('.caption-main,.caption-source'),text=>{
    const top=text.offsetTop-scrollTop,height=text.offsetHeight;
    // Hide paragraphs beyond the viewport without measuring their lines, so
    // none can paint a half line before the next scroll event clips it.
    if(top>=viewport||top+height<=0)return {text,clip:'inset(50%)'};
    const line=parseFloat(getComputedStyle(text).lineHeight);
    const start=Math.max(0,Math.ceil(-top/line)*line),end=Math.min(height,Math.floor((viewport-top+.5)/line)*line);
    // A paragraph with no complete visible line must also hide its side rule.
    // A nearly empty inset can leave a fractional border strip at an edge.
    return {text,clip:end<=start?'inset(50%)':`inset(${start}px 0 ${Math.max(0,height-end)}px 0)`};
  });
  scroll.dataset.moreBefore=String(scrollTop>2);
  scroll.dataset.moreAfter=String(scrollHeight-viewport-scrollTop>2);
  for(const item of clips)if(item&&item.text.style.clipPath!==item.clip)item.text.style.clipPath=item.clip;
}
function TranslationWait({language}:{language:Language}){
  return <p className="translation-wait" role="status" {...textAttributes(language)}>{panelCopy[language].arriving}</p>;
}
function rotation(element:HTMLElement){
  const matrix=new DOMMatrix(getComputedStyle(element).transform);
  return Math.atan2(matrix.b,matrix.a)*180/Math.PI;
}
type CaptionPose={key:string;element:HTMLElement;clone:HTMLElement;frame:Keyframe};
function captionPoses(root:HTMLElement):CaptionPose[]{
  root.querySelectorAll<HTMLElement>('.caption-scroll').forEach(scroll=>{measureCaptionOverflow(scroll);clipCaptions(scroll);});
  return Array.from(root.querySelectorAll<HTMLElement>('.caption-main,.caption-source,.first-turn-prompt,.processing-notice,.speaker-language,.caption-bridge-text')).flatMap((element,index)=>{
    const box=element.getBoundingClientRect(),style=getComputedStyle(element),scroll=element.closest<HTMLElement>('.caption-scroll'),bounds=scroll?.getBoundingClientRect();
    if(!box.width||!box.height||style.visibility==='hidden'||element.closest('[inert]:not(.caption-bridge)')||element.closest<HTMLElement>('.speaker-top')?.clientWidth===1||box.bottom<=0||box.top>=innerHeight||bounds&&(box.bottom<=bounds.top||box.top>=bounds.bottom))return [];
    const id=element.dataset.testid,side=element.closest<HTMLElement>('[data-person]')?.dataset.person??element.closest<HTMLElement>('.speaker')?.dataset.testid?.slice(-1);
    const key=element.dataset.captionKey??(id==='listener-translation'?`translation-${side}`:id)??(element.closest('.first-turn')||element.classList.contains('speaker-language')?`${element.className}-${side}`:`history-${index}`);
    const clone=element.cloneNode(true) as HTMLElement;
    for(const attribute of Array.from(clone.attributes))clone.removeAttribute(attribute.name);
    clone.querySelectorAll('*').forEach(child=>{for(const attribute of Array.from(child.attributes))if(attribute.name==='id'||attribute.name==='data-testid'||attribute.name.startsWith('aria-')||attribute.name==='tabindex')child.removeAttribute(attribute.name);});
    for(const property of style)clone.style.setProperty(property,style.getPropertyValue(property));
    clone.className='caption-bridge-text';clone.dataset.captionKey=key;clone.lang=element.lang||element.closest<HTMLElement>('[lang]')?.lang||'';
    const transformed=element.classList.contains('caption-bridge-text')?element:element.closest<HTMLElement>('.speaker');
    const matrix=new DOMMatrix(transformed?getComputedStyle(transformed).transform:undefined),scaleX=Math.hypot(matrix.a,matrix.b),scaleY=Math.hypot(matrix.c,matrix.d);
    const width=element.offsetWidth*scaleX,height=element.offsetHeight*scaleY;
    const frame:Keyframe={left:`${box.x+box.width/2-width/2}px`,top:`${box.y+box.height/2-height/2}px`,width:`${width}px`,height:`${height}px`,fontSize:`${parseFloat(style.fontSize)*scaleX}px`,lineHeight:`${parseFloat(style.lineHeight)*scaleY}px`,fontWeight:style.fontWeight,color:style.color,textAlign:style.textAlign,transform:`rotate(${Math.atan2(matrix.b,matrix.a)*180/Math.PI}deg)`,clipPath:style.clipPath,opacity:style.opacity};
    Object.assign(clone.style,{position:'absolute',margin:'0',pointerEvents:'none',transformOrigin:'center',animation:'none',transition:'none',visibility:'visible',webkitTextFillColor:'currentcolor',webkitTextStrokeColor:'currentcolor'});
    return [{key,element,clone,frame}];
  });
}
function RetryCountdown({deadline,language}:{deadline:number;language:typeof languages[number]['code']}) {
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
  const format=new Intl.NumberFormat(language,{minimumIntegerDigits:2});
  return seconds>0?<span className="retry-countdown">{retryIn[language]} <bdi dir="ltr">{format.format(Math.floor(seconds/60))}:{format.format(seconds%60)}</bdi></span>:null;
}
function TalkSignal({meter,side,captureOff=false}:{meter:RefObject<HTMLSpanElement|null>;side:Side;captureOff?:boolean}) {
  return <span className="talk-signal" aria-hidden="true"><Icon name={captureOff?'mic-off':'mic'}/><span ref={meter} className="voice-meter" data-side={side}><i/><i/><i/><i/></span></span>;
}
function ExchangeText({side,source,translation,sourceLanguage,translationLanguage,settings,current=false}:Snapshot['captions'][Side]&{side:Side;settings:Settings;current?:boolean}) {
  const listener=side==='a'?'b':'a';
  return <article className={`exchange${current?' current-exchange':''}`} data-source-side={side}>
    {source&&<p className="caption-source" data-person={side} {...textAttributes(sourceLanguage??settings[side])} data-testid={current?`source-${side}`:undefined}>{source}</p>}
    {translation&&<p className="caption-main" data-person={listener} {...textAttributes(translationLanguage??settings[listener])} data-testid={current?`translation-${listener}`:undefined}>{translation}</p>}
  </article>;
}
function ListenerTranslation({text,language,onDismiss}:{text:string;language:typeof languages[number];onDismiss:()=>void}) {
  const box=useRef<HTMLDivElement>(null),words=useRef<HTMLParagraphElement>(null);
  useLayoutEffect(()=>{
    const previous=document.activeElement,reading=box.current;
    // This reader is non-modal: a late presentation must not take the next press.
    if(!previous?.matches('button,a[href],input,select,textarea,[role="button"]'))reading?.focus({preventScroll:true});
    return()=>{if(document.activeElement===reading&&previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};
  },[]);
  useLayoutEffect(()=>{
    const fit=()=>{
      if(!box.current||!words.current)return;
      const position=box.current.scrollTop;
      box.current.dataset.overflow='false';
      // Fit whole words first. Emergency breaks are only for a token that
      // cannot fit even at the readable floor, not a way to enlarge prose.
      words.current.style.overflowWrap='normal';
      let low=24,high=parseFloat(getComputedStyle(box.current).getPropertyValue('--text-show'))||96;
      while(high-low>1){const size=Math.floor((low+high)/2);words.current.style.fontSize=`${size}px`;if(words.current.scrollHeight<=box.current.clientHeight&&words.current.scrollWidth<=box.current.clientWidth)low=size;else high=size;}
      words.current.style.fontSize=`${low}px`;
      if(words.current.scrollWidth>box.current.clientWidth)words.current.style.overflowWrap='anywhere';
      box.current.dataset.overflow=String(words.current.scrollHeight>box.current.clientHeight);
      box.current.scrollTop=position;
      clipCaptions(box.current);
    };
    fit();const observer=new ResizeObserver(fit);if(box.current)observer.observe(box.current);
    void document.fonts.ready.then(fit);return()=>observer.disconnect();
  },[text]);
  return <div className="listener-view" lang={language.code} dir={language.rtl?'rtl':'ltr'} onClick={()=>{if(window.getSelection()?.isCollapsed!==false)onDismiss();}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onDismiss();}}}>
    <div className="listener-text-box caption-scroll" ref={box} tabIndex={0} role="region" aria-label={language.native} aria-live="polite" aria-keyshortcuts="Escape" onKeyDown={event=>{
      if(event.altKey||event.ctrlKey||event.metaKey||(event.shiftKey&&event.key!==' ')||window.getSelection()?.isCollapsed===false)return;
      const reading=event.currentTarget,line=parseFloat(getComputedStyle(words.current!).lineHeight),page=Math.max(line,Math.floor(reading.clientHeight/line)*line);
      const change=event.key==='ArrowDown'?line:event.key==='ArrowUp'?-line:event.key==='PageDown'?page:event.key==='PageUp'?-page:event.key===' '?page*(event.shiftKey?-1:1):event.key==='Home'?-reading.scrollHeight:event.key==='End'?reading.scrollHeight:null;
      if(change===null)return;
      // Keep focused keyboard paging and clipping in one paint. The browser's
      // smooth PageDown can otherwise keep scrolling after a new position is set.
      event.preventDefault();event.stopPropagation();reading.scrollTop+=change;clipCaptions(reading);
    }}><p className="caption-main" ref={words} {...textAttributes(language.code)} data-testid="listener-translation">{text}</p></div>
  </div>;
}
function Speaker({ side, snapshot, settings, controller,meter,layout,onPress }: Pick<Props,'snapshot'|'settings'|'controller'|'layout'> & {side:Side;meter:RefObject<HTMLSpanElement|null>;onPress:()=>void}) {
  const heldPointer=useRef<number|null>(null),heldKey=useRef<string|null>(null);
  const heldBounds=useRef<DOMRect|null>(null);
  // A short tap latches the turn open; it ends on silence, a second tap or the cap.
  const pressedAt=useRef(0),latchedRef=useRef(false);
  const [latched,setLatched]=useState(false);
  const language=languages.find(value=>value.code===settings[side])!;
  const copy=panelCopy[language.code];
  const other=side==='a'?'b':'a';
  const own=snapshot.captions[side].source;
  const incoming=snapshot.captions[other].translation;
  const listening=snapshot.micLive&&(snapshot.activeSide===side||snapshot.mode==='auto'&&(!snapshot.activeSide||layout==='upright'));
  const speaking=snapshot.phase==='speaking'&&snapshot.speakingSide===side;
  const waiting=isWaiting(snapshot)&&(snapshot.activeSide??'a')===side;
  const blocked=snapshot.phase!=='ready'&&!(snapshot.mode==='hold'&&['translating','speaking'].includes(snapshot.phase))&&!(snapshot.phase==='listening'&&snapshot.activeSide===side);
  const stoppedAuto=snapshot.mode==='auto'&&!snapshot.micLive&&snapshot.phase==='ready'&&!!(snapshot.fallback||snapshot.error);
  const status=listening?copy.listening:speaking?copy.speaking:snapshot.phase==='connecting'?copy.connecting:snapshot.phase==='paused'||snapshot.phase==='error'||stoppedAuto?copy.paused:blocked?copy.wait:copy.ready;
  const canFinish=latched&&listening;
  const label=canFinish?copy.finish:listening?copy.listening:blocked?status:copy.hold;
  const buttonText=canFinish?label:layout==='upright'||(!listening&&!blocked)?language.native:label;
  const singleAuto=layout==='upright'&&snapshot.mode==='auto'&&settings.provider!=='gpt-live';
  const detected=singleAuto&&snapshot.activeSide?languages.find(value=>value.code===settings[snapshot.activeSide!])!:null;
  const [noticeBefore,noticeAfter]=copy.notice.split('{provider}');
  const provider=settings.provider==='gemini'?'Google Gemini':'OpenAI';
  const endHold=(button:HTMLButtonElement)=>{
    const pointerId=heldPointer.current;
    const held=pointerId!==null||heldKey.current!==null;
    heldPointer.current=null;heldKey.current=null;heldBounds.current=null;
    if(held)controller.release(side);
    // Capture can disappear before the ending event, including on mobile Safari.
    if(pointerId!==null)try{if(button.hasPointerCapture(pointerId))button.releasePointerCapture(pointerId);}catch{/* Capture may already be released. */}
  };
  const quick=()=>performance.now()-pressedAt.current<tapTiming.holdMs;
  const keepOpen=(button:HTMLButtonElement)=>{
    const pointerId=heldPointer.current;
    heldPointer.current=null;heldKey.current=null;heldBounds.current=null;
    latchedRef.current=true;setLatched(true);
    if(pointerId!==null)try{if(button.hasPointerCapture(pointerId))button.releasePointerCapture(pointerId);}catch{/* Capture may already be released. */}
  };
  const closeLatch=()=>{latchedRef.current=false;setLatched(false);controller.release(side);};
  const endPointer=(event:PointerEvent<HTMLButtonElement>)=>{
    if(heldPointer.current!==event.pointerId)return;
    if(event.type==='pointerup'&&quick())keepOpen(event.currentTarget);else endHold(event.currentTarget);
  };
  const movePointer=(event:PointerEvent<HTMLButtonElement>)=>{
    if(heldPointer.current!==event.pointerId)return;
    const bounds=heldBounds.current??event.currentTarget.getBoundingClientRect();
    if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)endPointer(event);
  };
  // Clear the previous gesture during commit, before another press can arrive.
  // A deferred ready-state effect could otherwise erase that new press's owner.
  useLayoutEffect(()=>{if(!listening){heldPointer.current=null;heldKey.current=null;heldBounds.current=null;latchedRef.current=false;}},[listening]);
  const turnOpen=snapshot.phase==='listening'&&snapshot.activeSide===side;
  const {turnId}=snapshot,{tapRelease,release}=controller;
  useEffect(()=>{
    if(!latched||!turnOpen)return;
    const timer=setInterval(()=>{
      const reason=tapRelease(side,turnId);
      if(!latchedRef.current||!reason)return;
      latchedRef.current=false;setLatched(false);release(side,reason==='silent');
    },tapTiming.checkMs);
    return()=>clearInterval(timer);
  },[latched,turnOpen,turnId,side,tapRelease,release]);
  return <section className={`speaker speaker-${side}`} data-testid={`speaker-${side}`} data-listening={listening} data-speaking={speaking} data-waiting={waiting} data-translated={!!(snapshot.captions.a.translation||snapshot.captions.b.translation)} lang={language.code} dir={language.rtl?'rtl':'ltr'} aria-label={language.native}>
    <span className="voice-field" aria-hidden="true"/>
    <div className="speaker-top"><span className="speaker-language"><i aria-hidden="true"/>{language.native}</span><span className="speaker-status sr-only" role={singleAuto?undefined:'status'} aria-hidden={singleAuto||undefined} aria-label={`${status} · ${listening?copy.mic:copy.micOff}`}>{status}</span></div>
    {layout==='face-to-face'&&<div className="captions caption-scroll" data-empty={!own&&!incoming} aria-live="polite" aria-atomic="false" tabIndex={0}>
      {settings.provider==='gpt-live'&&snapshot.liveCurrent?.side===null&&<><p className="caption-main" lang="und" dir="auto">{snapshot.liveCurrent.translation}</p><p className="caption-source" lang="und" dir="auto">{snapshot.liveCurrent.source}</p></>}
      {incoming&&<p className="caption-main" {...textAttributes(snapshot.captions[other].translationLanguage??language.code)} data-testid={`translation-${side}`}>{incoming}</p>}
      {own&&<p className="caption-source" {...textAttributes(snapshot.captions[side].sourceLanguage??language.code)} data-testid={`source-${side}`}>{own}</p>}
      {waiting&&<TranslationWait language={settings[other]}/>}
      {!own&&!incoming&&snapshot.phase==='ready'&&!snapshot.error&&!snapshot.fallback&&<div className="first-turn">
        <p className="first-turn-prompt">{snapshot.mode==='hold'?copy.hold:firstTurnPrompt[language.code]}</p>
        <p className="processing-notice">{noticeBefore}<bdi dir="ltr">{provider}</bdi>{noticeAfter}</p>
      </div>}
    </div>}
    {snapshot.mode==='hold'?<button className="hold-button" data-state={listening?'listening':blocked?'blocked':'idle'} aria-disabled={blocked} aria-label={`${language.native} — ${label}`}
      onPointerDown={event=>{event.preventDefault();if(event.button!==0||heldPointer.current!==null||heldKey.current!==null)return;if(latchedRef.current){closeLatch();return;}holdHaptic(!blocked);if(blocked)return;pressedAt.current=performance.now();const pressedBounds=event.currentTarget.getBoundingClientRect();onPress();setLatched(false);heldPointer.current=event.pointerId;heldBounds.current=pressedBounds;controller.hold(side);try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* Hold still starts when browser capture is unavailable. */}}}
      onPointerMove={movePointer}
      onPointerLeave={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer} onContextMenu={event=>event.preventDefault()}
      onKeyDown={event=>{if((event.key===' '||event.key==='Enter')&&!event.repeat){event.preventDefault();if(heldPointer.current!==null||heldKey.current!==null)return;if(latchedRef.current){closeLatch();return;}holdHaptic(!blocked);if(!blocked){pressedAt.current=performance.now();onPress();setLatched(false);heldKey.current=event.key;controller.hold(side);}}}}
      onKeyUp={event=>{if(event.key===heldKey.current){event.preventDefault();if(quick())keepOpen(event.currentTarget);else endHold(event.currentTarget);}}} onBlur={event=>{if(heldKey.current!==null||!(event.relatedTarget instanceof Element&&event.relatedTarget.closest('.layout-switch')))endHold(event.currentTarget);}}>
      <TalkSignal meter={meter} side={side}/><span>{buttonText}</span>
    </button>:<div className="hold-button auto-indicator" data-state={listening?'listening':'blocked'} role={singleAuto?'status':undefined} aria-live={singleAuto?'polite':undefined} aria-atomic={singleAuto||undefined} lang={detected?.code??language.code} dir={(detected??language).rtl?'rtl':'ltr'}><TalkSignal meter={meter} side={side} captureOff={stoppedAuto}/><span>{stoppedAuto?panelCopy[(detected??language).code].paused:detected?.native??status}</span></div>}
  </section>;
}
export function ConversationView({snapshot,settings,locale,layout,onLayoutChange,readLevels,controller,onEnd,onResume,onReconnect,onManual}:Props) {
  const meterA=useRef<HTMLSpanElement>(null),meterB=useRef<HTMLSpanElement>(null);
  const surface=useRef<HTMLElement>(null);
  const transitionCleanup=useRef<(()=>void)|null>(null);
  const transfer=useRef<{source:Side;at:number;pending:boolean}|null>(null);
  const {micLive,activeSide,speakingSide,phase}=snapshot;
  const waiting=isWaiting(snapshot);
  const stopped=phase==='paused'||phase==='error'||phase==='ended';
  const [presented,setPresented]=useState<{id:number;side:Side;text:string}|null>(null);
  const [dismissed,setDismissed]=useState(0);
  const followCaptionEnd=useRef(new WeakMap<HTMLElement,boolean>());
  const captionViewport=useRef(new WeakMap<HTMLElement,{width:number;height:number}>());
  const lastContent=useRef<{id:number;captions:Snapshot['captions'];reader?:string}|null>(null);
  const from=snapshot.activeSide??(['a','b'] as const).find(side=>snapshot.captions[side].source||snapshot.captions[side].translation)??'a';
  const currentCaption=snapshot.captions[from];
  const {translation}=currentCaption;
  const listeningLanguage=activeSide?settings[activeSide]:locale;
  useEffect(()=>{
    if(phase!=='speaking'||!translation)return;
    // A playback event opens this reading surface; subsequent provider text can
    // update it. Dismissal is keyed to the turn and never controls the audio.
    const frame=requestAnimationFrame(()=>setPresented({id:snapshot.turnId,side:from==='a'?'b':'a',text:translation}));
    return()=>cancelAnimationFrame(frame);
  },[phase,translation,from,snapshot.turnId]);
  const dismiss=()=>{transitionCleanup.current?.();setDismissed(snapshot.turnId);};
  const showListener=layout==='upright'&&!stopped&&presented?.id===snapshot.turnId&&dismissed!==snapshot.turnId;
  useLayoutEffect(()=>{transitionCleanup.current?.();},[snapshot.turnId,stopped]);
  useLayoutEffect(()=>()=>transitionCleanup.current?.(),[]);
  useLayoutEffect(()=>{
    const root=surface.current;if(!root)return;
    // Clip at full line-box boundaries, not at arbitrary scroll pixels. Text
    // stays real/selectable; scrolling reveals the next complete line.
    const scrollers=Array.from(root.querySelectorAll<HTMLElement>('.caption-scroll'));
    const previous=lastContent.current;
    const newTurn=previous?.id!==snapshot.turnId;
    const newText=newTurn||previous?.captions!==snapshot.captions||previous?.reader!==presented?.text;
    lastContent.current={id:snapshot.turnId,captions:snapshot.captions,reader:presented?.text};
    const follow=followCaptionEnd.current,viewports=captionViewport.current;
    const paint=(followNewText=false)=>scrollers.forEach(scroll=>{
      measureCaptionOverflow(scroll);
      const choice=follow.get(scroll);
      const previousViewport=viewports.get(scroll);
      const width=scroll.clientWidth,height=scroll.clientHeight;
      const resized=previousViewport&&(previousViewport.width!==width||previousViewport.height!==height);
      viewports.set(scroll,{width,height});
      // Leave an opening full-size reader at its first line. Subsequent
      // arrivals follow the end until the user scrolls back. Remeasuring
      // overflow at the same viewport size must preserve the scroll position.
      const reader=scroll.classList.contains('listener-text-box');
      if((reader?followNewText&&choice!==undefined:followNewText||resized&&choice===true)&&
        (newTurn||choice!==false))scroll.scrollTop=scroll.scrollHeight;
      if(newTurn||choice===undefined)follow.set(scroll,true);
      clipCaptions(scroll);
    });
    const clip=(event:Event)=>{
      const scroll=event.currentTarget as HTMLElement;
      follow.set(scroll,scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop<=24);
      clipCaptions(scroll);
    };
    // ResizeObserver also runs before paint; another RAF would leave the old
    // clipping on a newly shortened recovery viewport for an entire frame.
    // Observing reports every current size once; repaint only on a real change.
    const observer=new ResizeObserver(entries=>{if(entries.some(({target})=>{const element=target as HTMLElement,size=viewports.get(element);return !size||size.width!==element.clientWidth||size.height!==element.clientHeight;}))paint();});
    scrollers.forEach(scroll=>{scroll.addEventListener('scroll',clip,{passive:true});observer.observe(scroll);});
    paint(newText);if(document.fonts.status!=='loaded')void document.fonts.ready.then(()=>paint());
    return()=>{observer.disconnect();scrollers.forEach(scroll=>scroll.removeEventListener('scroll',clip));};
  },[layout,snapshot.captions,snapshot.history,snapshot.turnId,showListener,presented?.text,phase,snapshot.error,snapshot.fallback]);
  function switchLayout(){
    const root=surface.current;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const elements=Array.from(root?.querySelectorAll<HTMLElement>('.speaker .hold-button,.conversation-center,.recovery-sheet,.manual-fallback')??[]);
    const before=elements.map(element=>{const matrix=new DOMMatrix(getComputedStyle(element).transform),speaker=element.closest<HTMLElement>('.speaker');return{box:element.getBoundingClientRect(),width:element.offsetWidth*Math.hypot(matrix.a,matrix.b),height:element.offsetHeight*Math.hypot(matrix.c,matrix.d),angle:rotation(element)+(speaker?rotation(speaker):0)};});
    const captions=root&&!reduced?captionPoses(root):[];
    transitionCleanup.current?.();
    onLayoutChange(layout==='upright'?'face-to-face':'upright');
    if(reduced||!root)return;
    const animations:Animation[]=[],hidden:{element:HTMLElement;visibility:string}[]=[];
    let bridge:HTMLElement|null=null,frame=0;
    const cleanup=()=>{cancelAnimationFrame(frame);animations.forEach(animation=>animation.cancel());hidden.forEach(({element,visibility})=>{element.style.visibility=visibility;});bridge?.remove();delete root.dataset.viewMoving;if(transitionCleanup.current===cleanup)transitionCleanup.current=null;};
    transitionCleanup.current=cleanup;
    root.dataset.viewMoving='true';
    frame=requestAnimationFrame(()=>{
      if(!root.isConnected){cleanup();return;}
      const style=getComputedStyle(root),motion=style.getPropertyValue('--motion-state').trim(),duration=parseFloat(motion)*(motion.endsWith('ms')?1:1000),easing=style.getPropertyValue('--ease-greeting').trim();
      // Reading surfaces differ between views. Bridge their real text in the
      // surface coordinate space; it must not inherit the Speaker's own FLIP.
      const afterCaptions=captionPoses(root),oldByKey=new Map(captions.map(pose=>[pose.key,pose])),newByKey=new Map(afterCaptions.map(pose=>[pose.key,pose]));
      bridge=document.createElement('div');bridge.className='caption-bridge';bridge.setAttribute('aria-hidden','true');bridge.inert=true;root.append(bridge);
      for(const key of new Set([...oldByKey.keys(),...newByKey.keys()])){
        const old=oldByKey.get(key),next=newByKey.get(key),copy=(next??old)!;
        if(next){hidden.push({element:next.element,visibility:next.element.style.visibility});next.element.style.visibility='hidden';}
        const start=old?.frame??{...copy.frame,opacity:0},end=next?.frame??{...copy.frame,opacity:0};
        Object.assign(copy.clone.style,end);bridge.append(copy.clone);
        animations.push(copy.clone.animate([start,end],{id:'conversation-caption',duration,easing,fill:'both'}));
      }
      elements.forEach((element,index)=>{
        const after=element.getBoundingClientRect(),old=before[index].box;
        if(!after.width||!after.height)return;
        const base=getComputedStyle(element).transform,matrix=new DOMMatrix(base),speaker=element.closest<HTMLElement>('.speaker'),parentAngle=speaker?rotation(speaker):0,radians=parentAngle*Math.PI/180;
        const dx=old.x+old.width/2-after.x-after.width/2,dy=old.y+old.height/2-after.y-after.height/2;
        animations.push(element.animate([{transform:`translate(${dx*Math.cos(radians)+dy*Math.sin(radians)+matrix.e}px,${-dx*Math.sin(radians)+dy*Math.cos(radians)+matrix.f}px) scale(${before[index].width/element.offsetWidth},${before[index].height/element.offsetHeight}) rotate(${before[index].angle-parentAngle}deg)`},{transform:base}],{id:'conversation-layout',duration,easing}));
      });
      void Promise.all(animations.map(animation=>animation.finished)).then(()=>{if(transitionCleanup.current===cleanup)cleanup();},()=>{});
    });
  }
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
        const microphone=micLive&&(activeSide===side||snapshot.mode==='auto'&&(!activeSide||layout==='upright'&&side==='a'));
        const playback=phase==='speaking'&&(speakingSide===side||settings.provider==='gpt-live'&&speakingSide===null);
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
  },[readLevels,micLive,phase,activeSide,speakingSide,snapshot.mode,snapshot.muted,waiting,layout,settings.provider]);
  const ar=locale==='ar';
  const labels=ar?{pause:'إيقاف مؤقت',resume:'متابعة',replay:'إعادة الصوت',mute:'كتم صوت الترجمة',unmute:'تشغيل صوت الترجمة',end:'إنهاء',reconnect:'إعادة الاتصال',manual:'استخدم الضغط للتحدث',home:'الرئيسية',mic:'الميكروفون يعمل',off:'الميكروفون مغلق'}:{pause:'Pause',resume:'Resume',replay:'Replay',mute:'Mute translated audio',unmute:'Unmute translated audio',end:'End',reconnect:'Reconnect',manual:'Use tap to talk',home:'Home',mic:'Microphone live',off:'Microphone off'};
  const issue=snapshot.error==='idle'?null:snapshot.error??snapshot.fallback;
  const messageCode=snapshot.error==='idle'?'idle':issue??(phase==='paused'?'paused':null);
  const noticeOnly=issue==='speech_partial'||issue==='language_mismatch'||(issue==='no_translation'&&snapshot.phase==='ready'&&snapshot.mode==='hold')||
    (issue==='long_utterance'&&(snapshot.mode==='hold'||snapshot.phase!=='ready')&&snapshot.phase!=='paused');
  const recovery=!!issue&&!noticeOnly;
  const needsHome=issue==='tester_access_required'||issue==='rate_limited'||issue==='daily_budget_exhausted';
  const action=needsHome?onEnd:snapshot.phase==='paused'?onResume:snapshot.phase==='error'?onReconnect:onManual;
  const actionLabel=needsHome?labels.home:snapshot.phase==='paused'?labels.resume:snapshot.phase==='error'?labels.reconnect:labels.manual;
  const actionKey:RecoveryAction=needsHome?'home':phase==='paused'?'resume':phase==='error'?'reconnect':'manual';
  const namedAction=recovery&&(phase!=='paused'||needsHome);
  const primaryAction=phase==='paused'?onResume:()=>controller.pause();
  const primaryLabel=phase==='paused'?labels.resume:labels.pause;
  return <main ref={surface} className="conversation" data-provider={settings.provider} data-layout={layout} data-active-side={activeSide??''} data-recovery={namedAction} data-inline-notice={!!messageCode&&!namedAction} data-mode={snapshot.mode} data-screen="conversation" data-phase={snapshot.phase} data-fields-off={stopped} data-waiting={waiting} onPointerDownCapture={()=>controller.recordInteraction()} onPointerUpCapture={()=>controller.recordInteraction()} onKeyDownCapture={()=>controller.recordInteraction()} onClickCapture={()=>controller.recordInteraction()} dir={ar?'rtl':'ltr'}>
    <span className="voice-transfer" aria-hidden="true"/>
    {layout==='upright'&&<div className="conversation-thread caption-scroll" tabIndex={0} role="log" inert={showListener} aria-hidden={showListener||undefined} aria-label={ar?'المحادثة':'Conversation'}>
      <div className="exchange-history">{snapshot.history.map(exchange=><ExchangeText key={exchange.id} {...exchange} settings={settings}/>)}{snapshot.liveHistory?.map((exchange,index)=>exchange.side?<ExchangeText key={`live-${index}`} side={exchange.side} source={exchange.source} translation={exchange.translation} translationLanguage={exchange.outputLanguage} settings={settings}/>:<article className="exchange" key={`live-${index}`}><p className="caption-source" lang="und" dir="auto">{exchange.source}</p><p className="caption-main" lang="und" dir="auto">{exchange.translation}</p></article>)}</div>
      {settings.provider==='gpt-live'&&snapshot.liveCurrent?.side===null?<article className="exchange current-exchange"><p className="caption-source" lang="und" dir="auto">{snapshot.liveCurrent.source}</p><p className="caption-main" lang="und" dir="auto">{snapshot.liveCurrent.translation}</p></article>:<ExchangeText current side={from} {...currentCaption} settings={settings}/>}
      {waiting&&<TranslationWait language={settings[from==='a'?'b':'a']}/>}
      {phase==='listening'&&!currentCaption.source&&<p className="caption-source" data-testid="listening-copy" {...textAttributes(listeningLanguage)}>{panelCopy[listeningLanguage].listening}</p>}
      {!snapshot.history.length&&!snapshot.captions.a.source&&!snapshot.captions.b.source&&!translation&&phase==='ready'&&!snapshot.error&&!snapshot.fallback&&<div className="conversation-empty">{(['a','b'] as const).map(side=>{
        const language=languages.find(value=>value.code===settings[side])!,copy=panelCopy[language.code],notice=copy.notice.split('{provider}');
        return <div className="first-turn" key={side} data-person={side} lang={language.code} dir={language.rtl?'rtl':'ltr'}><p className="first-turn-prompt">{snapshot.mode==='hold'?copy.hold:firstTurnPrompt[language.code]}</p><p className="processing-notice">{notice[0]}<bdi dir="ltr">{settings.provider==='openai'?'OpenAI':'Google Gemini'}</bdi>{notice[1]}</p></div>;
      })}</div>}
    </div>}
    <Speaker key="b" side="b" snapshot={snapshot} settings={settings} controller={controller} meter={meterB} layout={layout} onPress={dismiss}/>
    <div className="conversation-center">
      <div className="session-controls" role="toolbar" aria-label={ar?'أدوات المحادثة':'Conversation controls'}>
        <button className="end-button" aria-label={labels.end} onClick={onEnd}><Icon name="close"/></button>
        <button className="session-primary" disabled={phase==='connecting'||phase==='error'||needsHome} aria-label={primaryLabel} onClick={primaryAction}><Icon name={phase==='paused'?'play':'pause'}/></button>
        {settings.provider!=='gpt-live'&&<button className="session-replay" aria-label={labels.replay} disabled={!snapshot.canReplay||snapshot.phase!=='ready'} onClick={()=>controller.replay()}><Icon name="replay"/></button>}
        <button aria-label={snapshot.muted?labels.unmute:labels.mute} aria-pressed={snapshot.muted} onClick={()=>controller.setMuted(!snapshot.muted)}><Icon name={snapshot.muted?'speaker-off':'speaker'}/></button>
        <button className="layout-switch" aria-label={layout==='upright'?(ar?'وجهاً لوجه':'Face to face'):(ar?'عرض مستقيم':'Upright view')} aria-pressed={layout==='face-to-face'} onClick={switchLayout}><Icon name={layout==='upright'?'facing':'upright'}/></button>
      </div>
      <span className="mic-state sr-only" role="status">{snapshot.micLive?labels.mic:labels.off}</span>
    </div>
    <Speaker key="a" side="a" snapshot={snapshot} settings={settings} controller={controller} meter={meterA} layout={layout} onPress={dismiss}/>
    {snapshot.mode==='auto'&&settings.provider!=='gpt-live'&&!issue&&<button className="manual-fallback" onClick={onManual}>{labels.manual}</button>}
    {showListener&&presented&&<div className="listener-overlay" data-person={presented.side}><ListenerTranslation text={presented.text} language={textLanguage(currentCaption.translationLanguage??settings[presented.side])} onDismiss={dismiss}/></div>}
    {messageCode&&<section className="recovery-sheet" data-notice-only={noticeOnly} aria-label={ar?'حالة المحادثة':'Conversation status'}>
      <div className="session-message" role="status">{(['b','a'] as const).map(side=>{
        const language=languages.find(value=>value.code===settings[side])!;
        return <p key={side} className={`participant-message message-${side}${messageCode==='idle'?' idle-notice':''}`} data-message-side={side} lang={language.code} dir={language.rtl?'rtl':'ltr'}>{participantRecovery(language.code,messageCode)}{snapshot.retryAt&&messageCode==='rate_limited'?<RetryCountdown key={snapshot.retryAt} deadline={snapshot.retryAt} language={language.code}/>:null}</p>;
      })}</div>
      {namedAction&&<button className="sheet-action recovery-action" aria-label={actionLabel} onClick={action}><span className="recovery-labels">{(['b','a'] as const).map(side=>{const language=languages.find(value=>value.code===settings[side])!;return <span key={side} lang={language.code} dir={language.rtl?'rtl':'ltr'}>{recoveryActions[language.code][actionKey]}</span>;})}</span></button>}
    </section>}
  </main>;
}
