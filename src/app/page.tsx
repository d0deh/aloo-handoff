'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { languages, outputLanguages } from '@/providers/languages';
import type { Language, Mode, ProviderId, Side } from '@/providers/types';
import { GeminiProvider } from '@/providers/gemini';
import { OpenAIProvider } from '@/providers/openai';
import { createBrowserSocketTransport } from '@/browser/socket-transport';
import { OpenAIWebRTCTransport } from '@/browser/openai-transport';
import { BrowserAudio } from '@/browser/audio';
import { requestCredentials } from '@/browser/session';
import {CONSENT_STORAGE_KEY,readStoredValue} from '@/browser/storage';
import {finishViewTransition,transitionView} from '@/browser/motion';
import { ConversationController } from '@/core/conversation';
import { MAX_METRICS, METRICS_STORAGE_KEY, parseMetrics } from '@/core/metrics';
import { Icon } from './ui';
import {Brand} from './brand';
import { usePageMetadata } from './page-metadata';
import { useLocale } from './locale';
import { InstallControl } from './install-control';
import { AccessForm } from './access-form';
import { ConversationView } from './conversation-view';
import { messageFor } from '@/core/messages';
import { APP_NAME_AR, APP_NAME_EN, DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, LEGACY_SETTINGS_STORAGE_KEY, readSettings, type Settings } from '@/core/settings';

type Snapshot = ReturnType<ConversationController['getSnapshot']>;
const zeroLevels = {microphone:0,playback:0};
const copy={
  ar:{name:APP_NAME_AR,languageA:'لغة الشخص الأول',languageB:'لغة الشخص الثاني',mode:'طريقة التحدث',hold:'اضغط للتحدث',auto:'تلقائي',start:'ابدأ المحادثة',connecting:'جارٍ الاتصال…',swap:'تبديل اللغتين',privacy:'الخصوصية',consentTitle:'قبل أن تبدأ',consent:['تعالج OpenAI أو Google صوتكما خارج المملكة العربية السعودية.','لا نخزن الصوت أو النصوص على خادمنا.','قد تخطئ الترجمة؛ لا تعتمد عليها في القرارات الطبية أو القانونية أو حالات الطوارئ.'],agree:'أوافق وأبدأ',cancel:'رجوع',unavailable:(provider:string)=>`خدمة ${provider} غير مهيأة لهذا التطبيق.`,changeProvider:'تغيير الخدمة'},
  en:{name:APP_NAME_EN,languageA:'Person A’s language',languageB:'Person B’s language',mode:'Speaking mode',hold:'Hold to talk',auto:'Auto',start:'Start conversation',connecting:'Connecting…',swap:'Swap languages',privacy:'Privacy',consentTitle:'Before you start',consent:['OpenAI or Google processes your audio outside Saudi Arabia.','We do not store audio or transcripts on our server.','Translations can be wrong. Do not rely on them for medical, legal or emergency decisions.'],agree:'Agree and start',cancel:'Go back',unavailable:(provider:string)=>`${provider} is not configured for this app.`,changeProvider:'Change provider'},
};
function safeWrite(key:string,value:string){try{localStorage.setItem(key,value);}catch{/* Private browsing/storage full: the session still works. */}}
function errorText(code:string|null|undefined,t:typeof copy.en){return messageFor(code,t===copy.ar?'ar':'en');}

export default function Home(){
  const [locale,setLocale]=useLocale();
  const [settings,setSettings]=useState<Settings>(DEFAULT_SETTINGS);
  const [settingsLoaded,setSettingsLoaded]=useState(false);
  const [consent,setConsent]=useState(false);
  const [openingScreen,setOpeningScreen]=useState(false);
  const [swapPhase,setSwapPhase]=useState(0);
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [homeError,setHomeError]=useState<string>();
  const [access,setAccess]=useState<'loading'|'allowed'|'required'>('loading');
  const [providers,setProviders]=useState<Record<ProviderId,boolean>|null>(null);
  const [accessForm,setAccessForm]=useState(false);
  const controller=useRef<ConversationController|null>(null);
  const audioRef=useRef<BrowserAudio|null>(null);
  const readAudioLevels=useCallback(()=>audioRef.current?.readLevels()??zeroLevels,[]);
  const starting=useRef(false);
  const sessionId=useRef(0);
  const wake=useRef<WakeLockSentinel|null>(null);
  const t=copy[locale];
  const providerAvailable=providers?.[settings.provider]===true;
  const providerUnavailable=providers!==null&&!providers[settings.provider];
  usePageMetadata(snapshot&&snapshot.phase!=='ended'?'conversation':accessForm?'access':'home',locale);
  useEffect(()=>{
    const abort=new AbortController();
    let mounted=true;
    const timeout=setTimeout(()=>abort.abort(),15000);
    fetch('/api/access',{signal:abort.signal}).then(async response=>{
      const data=await response.json();
      if(!mounted)return;
      setAccess(response.ok&&data.access?'allowed':'required');
      if(response.ok&&typeof data.providers?.openai==='boolean'&&typeof data.providers?.gemini==='boolean')setProviders({openai:data.providers.openai,gemini:data.providers.gemini});
      else setHomeError(data.error??'connection_failed');
    }).catch(()=>{if(mounted){setAccess('required');setHomeError('connection_failed');}}).finally(()=>clearTimeout(timeout));
    return()=>{mounted=false;clearTimeout(timeout);abort.abort();};
  },[]);
  useEffect(()=>{if(snapshot?.phase==='paused'||snapshot?.phase==='error'){void wake.current?.release();wake.current=null;}},[snapshot?.phase]);
  useEffect(()=>{
    try{
      // Browser-only preferences are hydrated after the server-rendered defaults.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSettings(readSettings(readStoredValue(SETTINGS_STORAGE_KEY),readStoredValue(LEGACY_SETTINGS_STORAGE_KEY)));
      // Wait until browser preferences are read before persisting initial state.
      setSettingsLoaded(true);
    }catch{}
    const hidden=()=>{if(document.hidden)controller.current?.pause();};
    const offline=()=>controller.current?.pause();
    const pagehide=()=>controller.current?.end();
    document.addEventListener('visibilitychange',hidden);window.addEventListener('offline',offline);window.addEventListener('pagehide',pagehide);
    return()=>{controller.current?.end();void wake.current?.release();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('offline',offline);window.removeEventListener('pagehide',pagehide);};
  },[]);
  useEffect(()=>{if(settingsLoaded)safeWrite(SETTINGS_STORAGE_KEY,JSON.stringify(settings));},[settings,settingsLoaded]);
  async function lockScreen(){try{if('wakeLock'in navigator)wake.current=await navigator.wakeLock.request('screen');}catch{/* Optional API: denied/unsupported is not a session failure. */}}
  async function begin(){
    if(starting.current||!providerAvailable)return;
    starting.current=true;
    setOpeningScreen(true);
    const id=++sessionId.current;
    setHomeError(undefined);
    controller.current?.end();
    try{
      const audio=new BrowserAudio();
      audioRef.current=audio;
      const current=new ConversationController({
        settings,audio,
        createProvider:()=>settings.provider==='openai'?new OpenAIProvider(new OpenAIWebRTCTransport(audio.context)):new GeminiProvider(createBrowserSocketTransport()),
        getCredentials:()=>requestCredentials(settings),
        onMetric:metric=>{try{const values=parseMetrics(readStoredValue(METRICS_STORAGE_KEY));safeWrite(METRICS_STORAGE_KEY,JSON.stringify([...values,metric].slice(-MAX_METRICS)));}catch{}},
      });
      controller.current=current;
      // start synchronously unlocks audio and requests the microphone in this tap.
      const started=current.start();
      // Only rendering waits for the browser's snapshot. Provider/audio state
      // continues normally; read the latest snapshot when the screen appears.
      transitionView(()=>{
        if(sessionId.current!==id||controller.current!==current)return;
        if(current.getSnapshot().phase==='ended'){setOpeningScreen(false);return;}
        current.subscribe(state=>{if(sessionId.current===id)setSnapshot({...state});});
        setConsent(false);setOpeningScreen(false);setSnapshot({...current.getSnapshot()});
      },'forward');
      await started;
      if(sessionId.current===id&&current.getSnapshot().phase==='ready')await lockScreen();
    }catch(error){
      if(sessionId.current===id){controller.current?.end();controller.current=null;audioRef.current=null;finishViewTransition();setConsent(false);setOpeningScreen(false);setSnapshot(null);setHomeError(error instanceof Error?error.message:'connection_failed');}
    }finally{if(sessionId.current===id)starting.current=false;}
  }
  function start(){if(!providerAvailable)return;if(access!=='allowed'){transitionView(()=>setAccessForm(true),'forward');return;}try{if(readStoredValue(CONSENT_STORAGE_KEY)==='yes'){void begin();return;}}catch{}transitionView(()=>setConsent(true),'forward');}
  function end(){++sessionId.current;controller.current?.end();controller.current=null;audioRef.current=null;void wake.current?.release();wake.current=null;starting.current=false;setOpeningScreen(false);transitionView(()=>setSnapshot(null),'back');}
  function resume(){void controller.current?.resume().then(()=>{if(controller.current?.getSnapshot().phase==='ready')void lockScreen();});}
  const active=snapshot&&snapshot.phase!=='ended';
  if(active)return <ConversationView snapshot={snapshot} settings={settings} locale={locale} readLevels={readAudioLevels} controller={{recordInteraction:()=>controller.current?.recordInteraction(),hold:side=>controller.current?.hold(side),release:side=>controller.current?.release(side),pause:()=>controller.current?.pause(),replay:()=>controller.current?.replay(),setMuted:muted=>controller.current?.setMuted(muted)}} onEnd={end} onResume={resume} onReconnect={()=>void begin()} onManual={()=>{void controller.current?.setMode('hold');setSettings(value=>({...value,mode:'hold'}));}}/>;
  if(accessForm)return <main className="home access-page" data-screen="access" dir={locale==='ar'?'rtl':'ltr'}><AccessForm locale={locale} onAccess={()=>transitionView(()=>{setAccess('allowed');setAccessForm(false);setConsent(true);},'forward')} onCancel={()=>transitionView(()=>setAccessForm(false),'back')}/></main>;
  return <main className="home" data-screen="home" inert={openingScreen} dir={locale==='ar'?'rtl':'ltr'}>
    <header className="home-header" inert={consent}><h1><span className="sr-only">{t.name}</span><Brand locale={locale} decorative/></h1><button className="locale-switch" onClick={()=>setLocale(locale==='ar'?'en':'ar')} lang={locale==='ar'?'en':'ar'}>{locale==='ar'?'English':'العربية'}</button></header>
    <div className="home-content" inert={consent}>
      <div className="language-pair" data-swap-phase={swapPhase}>
        {(['a','b'] as Side[]).map((side,index)=><div className="language-row" data-side={side} key={side}>
          {index===1&&<div className="swap-row"><button className="swap-button" aria-label={t.swap} onClick={()=>{setSettings(value=>({...value,a:value.b,b:value.a}));setSwapPhase(value=>value===1?2:1);}}><Icon name="swap"/></button></div>}
          <label className="language-field"><span>{side==='a'?t.languageA:t.languageB}</span><select aria-label={side==='a'?t.languageA:t.languageB} value={settings[side]} onChange={event=>{const next=event.target.value as Language;const other=side==='a'?'b':'a';setSettings({...settings,[side]:next,...(next===settings[other]?{[other]:settings[side]}:{})});setHomeError(undefined);}}>
            {languages.filter(language=>outputLanguages[settings.provider].includes(language.code)).map(language=><option key={language.code} value={language.code}>{language.native}</option>)}
          </select><Icon name="chevron"/></label>
        </div>)}
      </div>
      <fieldset><legend>{t.mode}</legend><div className="segmented">{(['hold','auto'] as Mode[]).map(mode=><button key={mode} type="button" aria-pressed={settings.mode===mode} onClick={()=>setSettings({...settings,mode})}>{mode==='hold'?t.hold:t.auto}</button>)}</div></fieldset>
      {homeError&&<p className="home-error" role="alert">{errorText(homeError,t)}</p>}
      {providerUnavailable&&<div id="provider-unavailable" className="provider-notice" role="alert"><p className="home-error">{t.unavailable(settings.provider==='openai'?'OpenAI':'Gemini')}</p><Link className="recovery-action" href="/debug">{t.changeProvider}</Link></div>}
      <button className="start-button" disabled={access==='loading'||openingScreen||!providerAvailable} aria-describedby={providerUnavailable?'provider-unavailable':undefined} onClick={start}>{access==='loading'||openingScreen?t.connecting:t.start}<Icon name="play"/></button>
    </div>
    {!consent&&<InstallControl locale={locale}/>}
    <footer inert={consent}><Link href="/privacy">{t.privacy}</Link><Link href="/terms">{locale==='ar'?'الشروط':'Terms'}</Link></footer>
    {consent&&<div className="consent-backdrop" data-screen="consent"><section className="consent task-panel" role="dialog" aria-modal="true" aria-labelledby="consent-title" onKeyDown={event=>{if(event.key==='Escape')transitionView(()=>setConsent(false),'back');if(event.key==='Tab'){const buttons=event.currentTarget.querySelectorAll('button');const first=buttons[0],last=buttons[buttons.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}}}><div className="task-heading"><Brand locale={locale}/><h2 id="consent-title">{t.consentTitle}</h2></div><div className="consent-facts">{t.consent.map(fact=><p key={fact}>{fact}</p>)}</div><button className="start-button" autoFocus disabled={openingScreen} onClick={()=>{safeWrite(CONSENT_STORAGE_KEY,'yes');void begin();}}>{openingScreen?t.connecting:t.agree}</button><button className="text-button" disabled={openingScreen} onClick={()=>transitionView(()=>setConsent(false),'back')}>{t.cancel}</button></section></div>}
  </main>;
}
