'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { languages, outputLanguages, supportsPair } from '@/providers/languages';
import type { Language, Mode, ProviderId, Side } from '@/providers/types';
import { GeminiProvider } from '@/providers/gemini';
import { OpenAIProvider } from '@/providers/openai';
import { createBrowserSocketTransport } from '@/browser/socket-transport';
import { OpenAIWebRTCTransport } from '@/browser/openai-transport';
import { BrowserAudio } from '@/browser/audio';
import { ConversationController } from '@/core/conversation';
import { MAX_METRICS, METRICS_STORAGE_KEY, parseMetrics } from '@/core/metrics';
import { Icon } from './ui';

type Locale = 'ar'|'en';
type Settings = {provider:ProviderId;a:Language;b:Language;mode:Mode};
type Snapshot = ReturnType<ConversationController['getSnapshot']>;
const defaults:Settings={provider:'gemini',a:'ar',b:'en',mode:'hold'};
const copy={
  ar:{name:'ترجمك',intro:'تحدّثا بلغتين، على هاتف واحد.',languageA:'لغة الشخص الأول',languageB:'لغة الشخص الثاني',provider:'خدمة الترجمة',mode:'طريقة التحدث',hold:'اضغط للتحدث',auto:'تلقائي',start:'ابدأ المحادثة',connecting:'جارٍ الاتصال…',listening:'يستمع',translating:'يترجم',speaking:'يتحدث',ready:'جاهز',paused:'متوقف مؤقتًا',pause:'إيقاف مؤقت',resume:'متابعة',end:'إنهاء',replay:'إعادة الصوت',mute:'كتم الصوت',unmute:'تشغيل الصوت',mic:'الميكروفون يعمل',micOff:'الميكروفون مغلق',holdButton:'اضغط مطولًا للتحدث',empty:'تحدث عندما تكون مستعدًا',wait:'انتظر الترجمة',reconnect:'إعادة الاتصال',fallback:'استخدم الضغط للتحدث',uncertain:'لم يتضح المتحدث.',consentTitle:'قبل أن تبدأ',consent:'يُعالَج صوتك لدى خدمة ذكاء اصطناعي خارج المملكة العربية السعودية. قد تخطئ الترجمة؛ لا تعتمد عليها في القرارات الطبية أو القانونية أو حالات الطوارئ.',agree:'أوافق وأبدأ',cancel:'رجوع',openaiLimit:'خدمة OpenAI المختارة لا تدعم الترجمة الصوتية إلى العربية.',notConfigured:'خدمة الترجمة لم تُفعّل بعد. أضف مفتاح الخدمة في إعدادات الاستضافة.',denied:'اسمح باستخدام الميكروفون من إعدادات المتصفح، ثم أعد المحاولة.',unavailable:'تعذّر الاتصال بخدمة الترجمة. حاول مرة أخرى.',unsupported:'هذا الزوج من اللغات غير مدعوم.',noAudio:'لم يصل صوت مترجم. حاول التحدث مجددًا.',audioUnsupported:'هذا المتصفح لا يدعم الصوت المطلوب. افتح التطبيق في Safari أو Chrome محدث.',error:'انقطع الاتصال',swap:'تبديل اللغتين'},
  en:{name:'Tarjimak',intro:'Two languages. One shared phone.',languageA:'Person A’s language',languageB:'Person B’s language',provider:'Translation service',mode:'Speaking mode',hold:'Hold to talk',auto:'Auto',start:'Start conversation',connecting:'Connecting…',listening:'Listening',translating:'Translating',speaking:'Speaking',ready:'Ready',paused:'Paused',pause:'Pause',resume:'Resume',end:'End',replay:'Replay',mute:'Mute',unmute:'Unmute',mic:'Microphone live',micOff:'Microphone off',holdButton:'Hold to talk',empty:'Speak when you’re ready',wait:'Wait for translation',reconnect:'Reconnect',fallback:'Use hold to talk',uncertain:'Speaker not identified.',consentTitle:'Before you start',consent:'Your audio is processed by a third-party AI service outside Saudi Arabia. Translations can be wrong. Do not rely on them for medical, legal, or emergency decisions.',agree:'Agree and start',cancel:'Go back',openaiLimit:'This OpenAI model cannot translate speech into Arabic.',notConfigured:'Translation is not configured yet. Add this provider’s key in the hosting settings.',denied:'Allow microphone access in your browser settings, then try again.',unavailable:'Could not connect to the translation service. Try again.',unsupported:'This language pair is not supported.',noAudio:'No translated audio arrived. Try speaking again.',audioUnsupported:'This browser does not support the required audio. Open a current Safari or Chrome browser.',error:'Connection lost',swap:'Swap languages'},
};
function safeWrite(key:string,value:string){try{localStorage.setItem(key,value);}catch{/* Private browsing/storage full: the session still works. */}}
function errorText(code:string|null|undefined,t:typeof copy.en){
  if(code==='provider_not_configured')return t.notConfigured;
  if(code?.includes('permission')||code==='NotAllowedError'||code==='microphone_denied'||code==='mic_denied')return t.denied;
  if(code==='unsupported_pair')return t.unsupported;
  if(code?.includes('unsupported')||code==='NotFoundError')return t.audioUnsupported;
  if(code==='no_output'||code==='translation_timeout'||code==='no_translation')return t.noAudio;
  return t.unavailable;
}

export default function Home(){
  const [locale,setLocale]=useState<Locale>('ar');
  const [settings,setSettings]=useState<Settings>(defaults);
  const [consent,setConsent]=useState(false);
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [homeError,setHomeError]=useState<string>();
  const controller=useRef<ConversationController|null>(null);
  const starting=useRef(false);
  const sessionId=useRef(0);
  const wake=useRef<WakeLockSentinel|null>(null);
  const t=copy[locale];
  useEffect(()=>{
    try{
      const stored=JSON.parse(localStorage.getItem('tarjimak.settings')||'null');
      // Browser-only preferences are hydrated after the server-rendered Arabic defaults.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if(stored && (stored.provider==='openai'||stored.provider==='gemini') && supportsPair(stored.provider,stored.a,stored.b) && ['auto','hold'].includes(stored.mode))setSettings(stored);
      const language=localStorage.getItem('tarjimak.locale'); if(language==='en')setLocale('en');
    }catch{}
    if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
    const hidden=()=>{if(document.hidden)controller.current?.pause();};
    const offline=()=>controller.current?.pause();
    const pagehide=()=>controller.current?.end();
    document.addEventListener('visibilitychange',hidden);window.addEventListener('offline',offline);window.addEventListener('pagehide',pagehide);
    return()=>{controller.current?.end();void wake.current?.release();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('offline',offline);window.removeEventListener('pagehide',pagehide);};
  },[]);
  useEffect(()=>{document.documentElement.lang=locale;document.documentElement.dir=locale==='ar'?'rtl':'ltr';safeWrite('tarjimak.locale',locale);},[locale]);
  useEffect(()=>{safeWrite('tarjimak.settings',JSON.stringify(settings));},[settings]);
  async function lockScreen(){try{if('wakeLock'in navigator)wake.current=await navigator.wakeLock.request('screen');}catch{/* Optional API: denied/unsupported is not a session failure. */}}
  function changeProvider(provider:ProviderId){
    const allowed=outputLanguages[provider];
    const a=allowed.includes(settings.a)?settings.a:allowed[0];
    const b=allowed.includes(settings.b)&&settings.b!==a?settings.b:allowed.find(l=>l!==a)!;
    setSettings({...settings,provider,a,b});setHomeError(undefined);
  }
  async function begin(){
    if(starting.current)return;
    starting.current=true;
    const id=++sessionId.current;
    setConsent(false);setHomeError(undefined);
    controller.current?.end();
    try{
      const audio=new BrowserAudio();
      // Called in the tap handler before any network await, required by mobile Safari.
      const unlocked=audio.unlock();
      const current=new ConversationController({
        settings,audio,
        createProvider:()=>settings.provider==='openai'?new OpenAIProvider(new OpenAIWebRTCTransport(audio.context)):new GeminiProvider(createBrowserSocketTransport()),
        getCredentials:async()=>{
          const response=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(settings)});
          const result=await response.json(); if(!response.ok)throw new Error(result.error||'connection_failed');
          return {a:result.toB,b:result.toA};
        },
        onMetric:metric=>{try{const values=parseMetrics(localStorage.getItem(METRICS_STORAGE_KEY));safeWrite(METRICS_STORAGE_KEY,JSON.stringify([...values,metric].slice(-MAX_METRICS)));}catch{}},
      });
      controller.current=current;
      current.subscribe(state=>{if(sessionId.current===id)setSnapshot({...state});});
      setSnapshot({...current.getSnapshot()});
      await unlocked;
      await current.start();
      if(sessionId.current===id)await lockScreen();
    }catch(error){
      if(sessionId.current===id){controller.current?.end();controller.current=null;setSnapshot(null);setHomeError(error instanceof Error?error.message:'connection_failed');}
    }finally{starting.current=false;}
  }
  function start(){try{if(localStorage.getItem('tarjimak.consent.v1')==='yes'){void begin();return;}}catch{}setConsent(true);}
  function end(){++sessionId.current;controller.current?.end();controller.current=null;setSnapshot(null);void wake.current?.release();wake.current=null;starting.current=false;}
  function resume(){void controller.current?.resume();void lockScreen();}
  const active=snapshot&&snapshot.phase!=='ended';
  if(active){
    const blocked=['connecting','translating','speaking','paused','error'].includes(snapshot.phase);
    const panel=(side:Side)=>{
      const other=side==='a'?'b':'a';const lang=languages.find(l=>l.code===settings[side])!;
      const own=snapshot.captions[side].source;const incoming=snapshot.captions[other].translation;
      const outgoing=snapshot.captions[side].translation;
      const status=snapshot.phase==='listening'&&snapshot.activeSide===side?t.listening:snapshot.phase==='speaking'&&snapshot.speakingSide===side?t.speaking:snapshot.phase==='translating'?t.translating:snapshot.phase==='paused'?t.paused:snapshot.phase==='connecting'?t.connecting:t.ready;
      return <section className={`speaker speaker-${side}`} data-testid={`speaker-${side}`} aria-label={locale==='ar'?lang.ar:lang.en} dir={lang.rtl?'rtl':'ltr'}>
        <div className="speaker-top"><span className="speaker-language">{lang.native}</span><span className="speaker-status" role="status"><i className={snapshot.micLive?'dot live':'dot'}/>{status}</span></div>
        <div className="captions" aria-live="polite" aria-atomic="false">
          {incoming?<p className="caption-main" lang={settings[side]} data-testid={`translation-${side}`}>{incoming}</p>:own?<p className="caption-main" lang={settings[side]} data-testid={`source-${side}`}>{own}</p>:<p className="caption-empty">{snapshot.phase==='connecting'?t.connecting:snapshot.mode==='auto'?t.empty:t.holdButton}</p>}
          {(incoming?snapshot.captions[other].source:outgoing)&&<p className="caption-secondary" dir="auto" lang={settings[other]}>{incoming?snapshot.captions[other].source:outgoing}</p>}
        </div>
        {snapshot.mode==='hold'&&<button className={`hold-button ${snapshot.activeSide===side&&snapshot.phase==='listening'?'holding':''}`} disabled={blocked || (snapshot.activeSide!==null&&snapshot.activeSide!==side&&snapshot.phase==='listening')} aria-label={`${t.holdButton} · ${lang.native}`}
          onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);controller.current?.hold(side);}}
          onPointerUp={()=>controller.current?.release(side)} onPointerCancel={()=>controller.current?.release(side)} onLostPointerCapture={()=>controller.current?.release(side)} onContextMenu={e=>e.preventDefault()}
          onKeyDown={e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();controller.current?.hold(side);}}}
          onKeyUp={e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();controller.current?.release(side);}}} onBlur={()=>controller.current?.release(side)}>
          <Icon name="mic"/><span>{snapshot.activeSide===side&&snapshot.phase==='listening'?t.listening:t.hold}</span>
        </button>}
        {snapshot.mode==='auto'&&<div className="auto-indicator" aria-label={snapshot.micLive?t.mic:t.micOff}><Icon name={snapshot.micLive?'mic':'mic-off'}/><span>{snapshot.micLive?t.mic:t.micOff}</span></div>}
      </section>;
    };
    return <main className="conversation" dir={locale==='ar'?'rtl':'ltr'}>
      {panel('b')}
      <div className="conversation-center">
        {(snapshot.error||snapshot.fallback)&&<div className="session-message" role="status">
          <span>{snapshot.error?errorText(snapshot.error,t):t.uncertain}</span>
          {snapshot.phase==='error'?<button onClick={()=>void begin()}>{t.reconnect}</button>:snapshot.fallback?<button onClick={()=>{controller.current?.setMode('hold');setSettings(s=>({...s,mode:'hold'}));}}>{t.fallback}</button>:null}
        </div>}
        <div className="session-controls">
          <button disabled={snapshot.phase==='connecting'||snapshot.phase==='error'} aria-label={snapshot.phase==='paused'?t.resume:t.pause} onClick={()=>snapshot.phase==='paused'?resume():controller.current?.pause()}><Icon name={snapshot.phase==='paused'?'play':'pause'}/><span>{snapshot.phase==='paused'?t.resume:t.pause}</span></button>
          <button aria-label={t.replay} disabled={!snapshot.canReplay||snapshot.phase==='listening'||snapshot.phase==='paused'||snapshot.phase==='error'} onClick={()=>controller.current?.replay()}><Icon name="replay"/><span>{t.replay}</span></button>
          <button aria-label={snapshot.muted?t.unmute:t.mute} onClick={()=>controller.current?.setMuted(!snapshot.muted)}><Icon name={snapshot.muted?'volume-off':'volume'}/><span>{snapshot.muted?t.unmute:t.mute}</span></button>
          <button className="end-button" aria-label={t.end} onClick={end}><Icon name="close"/><span>{t.end}</span></button>
        </div>
        <span className="mic-state"><i className={snapshot.micLive?'dot live':'dot'}/>{snapshot.micLive?t.mic:t.micOff}</span>
        {snapshot.mode==='auto'&&!snapshot.fallback&&<button className="manual-fallback" onClick={()=>{controller.current?.setMode('hold');setSettings(s=>({...s,mode:'hold'}));}}>{t.fallback}</button>}
      </div>
      {panel('a')}
    </main>;
  }
  return <main className="home">
    <header className="home-header" inert={consent}><Link href="/" className="brand" aria-label="Tarjimak"><Icon name="mark"/><span>{t.name}</span></Link><button className="locale-switch" onClick={()=>setLocale(locale==='ar'?'en':'ar')} lang={locale==='ar'?'en':'ar'}>{locale==='ar'?'English':'العربية'}</button></header>
    <div className="home-content" inert={consent}>
      <div className="introduction"><div className="conversation-mark" aria-hidden="true"><span>أ</span><Icon name="swap"/><span>A</span></div><h1>{t.name}</h1><p>{t.intro}</p></div>
      <div className="language-pair">
        {(['a','b'] as Side[]).map(side=><label key={side} className={`language-field language-${side}`}><span>{side==='a'?t.languageA:t.languageB}</span><select aria-label={side==='a'?t.languageA:t.languageB} value={settings[side]} onChange={e=>{const next=e.target.value as Language;const other=side==='a'?'b':'a';setSettings({...settings,[side]:next,...(next===settings[other]?{[other]:settings[side]}:{})});setHomeError(undefined);}}>
          {languages.filter(l=>outputLanguages[settings.provider].includes(l.code)).map(l=><option key={l.code} value={l.code}>{l.native}{locale==='ar'&&l.code!=='ar'?` — ${l.ar}`:locale==='en'&&l.code!=='en'?` — ${l.en}`:''}</option>)}
        </select><Icon name="chevron"/></label>)}
        <button className="swap-button" aria-label={t.swap} onClick={()=>setSettings({...settings,a:settings.b,b:settings.a})}><Icon name="swap"/></button>
      </div>
      <fieldset><legend>{t.provider}</legend><div className="segmented" dir="ltr">{(['openai','gemini'] as ProviderId[]).map(p=><button key={p} type="button" aria-pressed={settings.provider===p} onClick={()=>changeProvider(p)}>{p==='openai'?'OpenAI':'Gemini'}</button>)}</div></fieldset>
      {settings.provider==='openai'&&<p className="configuration-note" role="status">{t.openaiLimit}</p>}
      <fieldset><legend>{t.mode}</legend><div className="segmented">{(['hold','auto'] as Mode[]).map(m=><button key={m} type="button" aria-pressed={settings.mode===m} onClick={()=>setSettings({...settings,mode:m})}><Icon name={m==='hold'?'mic':'wave'}/>{m==='hold'?t.hold:t.auto}</button>)}</div></fieldset>
      {homeError&&<p className="home-error" role="alert">{errorText(homeError,t)}</p>}
      <button className="start-button" onClick={start}><Icon name="mic"/>{t.start}</button>
    </div>
    {consent&&<div className="consent-backdrop"><section className="consent" role="dialog" aria-modal="true" aria-labelledby="consent-title" onKeyDown={e=>{if(e.key==='Escape')setConsent(false);if(e.key==='Tab'){const buttons=e.currentTarget.querySelectorAll('button');const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}}><h2 id="consent-title">{t.consentTitle}</h2><p>{t.consent}</p><button className="start-button" autoFocus onClick={()=>{safeWrite('tarjimak.consent.v1','yes');void begin();}}>{t.agree}</button><button className="consent-cancel" onClick={()=>setConsent(false)}>{t.cancel}</button></section></div>}
  </main>;
}
