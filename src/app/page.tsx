'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { Language, ProviderId, Side } from '@/providers/types';
import { GeminiProvider } from '@/providers/gemini';
import { OpenAIProvider } from '@/providers/openai';
import { createBrowserSocketTransport } from '@/browser/socket-transport';
import { OpenAIWebRTCTransport } from '@/browser/openai-transport';
import { BrowserAudio } from '@/browser/audio';
import { GptLiveController } from '@/browser/gpt-live-controller';
import { requestCredentials } from '@/browser/session';
import { saudiLimitReached, speakSaudiArabic } from '@/browser/arabic-speech';
import {CONSENT_STORAGE_KEY,readStoredValue} from '@/browser/storage';
import {finishViewTransition,transitionView} from '@/browser/motion';
import { ConversationController } from '@/core/conversation';
import { MAX_METRICS, METRICS_STORAGE_KEY, parseMetrics } from '@/core/metrics';
import { Icon } from './ui';
import {Brand} from './brand';
import { usePageMetadata } from './page-metadata';
import { useLocale } from './locale';
import { InstallControl } from './install-control';
import { LanguagePicker,LanguageTile } from './language-picker';
import { ThemeControl } from './theme-control';
import { AccessForm } from './access-form';
import { ConversationView } from './conversation-view';
import { messageFor } from '@/core/messages';
import { TUNING_STORAGE_KEY, DEFAULT_TUNING, readTuning } from '@/core/tuning';
import { APP_NAME_AR, APP_NAME_EN, DEFAULT_SETTINGS, SETTINGS_STORAGE_KEY, LEGACY_SETTINGS_STORAGE_KEY, LAYOUT_STORAGE_KEY, ARABIC_VOICE_STORAGE_KEY, readSettings, readConversationLayout, readArabicVoice, providerNames, type Settings, type ConversationLayout } from '@/core/settings';

type Snapshot = ReturnType<ConversationController['getSnapshot']>;
const zeroLevels = {microphone:0,playback:0};
const GPT_LIVE_CONSENT_KEY = 'alo.gpt-live-consent.v1';
const copy={
  ar:{name:APP_NAME_AR,languageA:'لغة الشخص الأول',languageB:'لغة الشخص الثاني',start:'ابدأ المحادثة',connecting:'جارٍ الاتصال…',swap:'تبديل اللغتين',privacy:'الخصوصية',consentTitle:'قبل أن تبدأ',consent:['تعالج OpenAI أو Google صوتكما خارج المملكة العربية السعودية.','يرسل الصوت السعودي النص العربي المترجم إلى نموذج ثانٍ من Google ليقرأه. لا نخزن الصوت أو النصوص.','قد تخطئ الترجمة؛ لا تعتمد عليها في القرارات الطبية أو القانونية أو حالات الطوارئ.'],agree:'أوافق وأبدأ',cancel:'رجوع',unavailable:(provider:string)=>`خدمة ${provider} غير مهيأة لهذا التطبيق.`,changeProvider:'تغيير الخدمة'},
  en:{name:APP_NAME_EN,languageA:'Person A’s language',languageB:'Person B’s language',start:'Start conversation',connecting:'Connecting…',swap:'Swap languages',privacy:'Privacy',consentTitle:'Before you start',consent:['OpenAI or Google processes your audio outside Saudi Arabia.','Saudi voice sends translated Arabic text to a second Google model to read aloud. We do not store audio or transcripts.','Translations can be wrong. Do not rely on them for medical, legal or emergency decisions.'],agree:'Agree and start',cancel:'Go back',unavailable:(provider:string)=>`${provider} is not configured for this app.`,changeProvider:'Change provider'},
};
function safeWrite(key:string,value:string){try{localStorage.setItem(key,value);}catch{/* Private browsing/storage full: the session still works. */}}
function errorText(code:string|null|undefined,t:typeof copy.en){return messageFor(code,t===copy.ar?'ar':'en');}

export default function Home(){
  const [locale,setLocale]=useLocale();
  const [settings,setSettings]=useState<Settings>(DEFAULT_SETTINGS);
  const [layout,setLayout]=useState<ConversationLayout>('upright');
  const [settingsLoaded,setSettingsLoaded]=useState(false);
  const [consent,setConsent]=useState(false);
  const [openingScreen,setOpeningScreen]=useState(false);
  const [picker,setPicker]=useState<Side|null>(null);
  const pickerTrigger=useRef<HTMLButtonElement>(null);
  const pair=useRef<HTMLDivElement>(null);
  const animateSwap=useRef(false);
  const tileOrigins=useRef<DOMRect[]>([]);
  const screen=useRef<HTMLDivElement>(null);
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [homeError,setHomeError]=useState<string>();
  const [access,setAccess]=useState<'loading'|'allowed'|'required'>('loading');
  const [providers,setProviders]=useState<Record<ProviderId,boolean>|null>(null);
  const [accessForm,setAccessForm]=useState(false);
  const gate=useRef<HTMLDialogElement>(null);
  const returnFocus=useRef<HTMLElement|null>(null);
  const gateWasOpen=useRef(false);
  const startButton=useRef<HTMLButtonElement>(null);
  const focusAfterEnd=useRef(false);
  const controller=useRef<ConversationController|GptLiveController|null>(null);
  const audioRef=useRef<BrowserAudio|null>(null);
  const readAudioLevels=useCallback(()=>audioRef.current?.readLevels()??zeroLevels,[]);
  const releaseTalk=useCallback<ConversationController['release']>((side,notify)=>controller.current?.release(side,notify),[]);
  const tapRelease=useCallback<ConversationController['tapRelease']>((side,turnId)=>controller.current?.tapRelease(side,turnId)??null,[]);
  const starting=useRef(false);
  const sessionId=useRef(0);
  const t=copy[locale];
  const providerAvailable=providers?.[settings.provider]===true;
  const providerUnavailable=providers!==null&&!providers[settings.provider];
  const gateOpen=accessForm||consent;
  const active=snapshot&&snapshot.phase!=='ended';
  usePageMetadata(snapshot&&snapshot.phase!=='ended'?'conversation':accessForm?'access':'home',locale);
  useLayoutEffect(()=>{
    if(gateOpen&&gate.current){
      gateWasOpen.current=true;
      if(!gate.current.open)gate.current.showModal();
      gate.current.querySelector<HTMLElement>(accessForm?'input':'button')?.focus({preventScroll:true});
    }else if(gateWasOpen.current){
      gateWasOpen.current=false;
      if(!active&&returnFocus.current?.isConnected)returnFocus.current.focus({preventScroll:true});
      returnFocus.current=null;
    }
  },[gateOpen,accessForm,active]);
  useLayoutEffect(()=>{
    if(!active&&focusAfterEnd.current&&startButton.current){
      focusAfterEnd.current=false;
      startButton.current.focus({preventScroll:true});
    }
  },[active]);
  useLayoutEffect(()=>{
    if(!picker&&pickerTrigger.current?.isConnected){
      pickerTrigger.current.focus({preventScroll:true});
      pickerTrigger.current=null;
    }
  },[picker]);
  useLayoutEffect(()=>{
    if(!animateSwap.current||!pair.current)return;
    animateSwap.current=false;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const tiles=Array.from(pair.current.querySelectorAll<HTMLElement>('.language-tile'));
    if(tiles.length!==2||typeof tiles[0].animate!=='function')return;
    const styles=getComputedStyle(pair.current);
    const motion=styles.getPropertyValue('--motion-state').trim();
    const duration=parseFloat(motion)*(motion.endsWith('ms')?1:1000);
    const easing=styles.getPropertyValue('--ease-greeting').trim();
    const inline=tiles[1].offsetLeft-tiles[0].offsetLeft;
    const block=tiles[1].offsetTop-tiles[0].offsetTop;
    tiles.forEach((tile,index)=>{
      tile.getAnimations().forEach(animation=>animation.cancel());
      const sign=index===0?1:-1;
      tile.animate([{transform:`translate(${sign*inline}px,${sign*block}px)`},{transform:'translate(0,0)'}],{duration,easing});
    });
  },[settings.a,settings.b]);
  useLayoutEffect(()=>{
    const origins=tileOrigins.current;
    tileOrigins.current=[];
    if(!active||origins.length!==2||!screen.current||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const targets=Array.from(screen.current.querySelectorAll<HTMLElement>(layout==='upright'?'.speaker .hold-button':'.speaker .voice-field'));
    const root=getComputedStyle(document.documentElement);
    const motion=root.getPropertyValue('--motion-state').trim();
    const duration=parseFloat(motion)*(motion.endsWith('ms')?1:1000);
    const easing=root.getPropertyValue('--ease-greeting').trim();
    const animations=targets.map(target=>{
      const panel=target.closest<HTMLElement>('.speaker');
      if(!panel||typeof target.animate!=='function')return;
      const from=origins[panel.classList.contains('speaker-a')?0:1], to=target.getBoundingClientRect();
      if(!to.width||!to.height)return;
      const sign=layout==='face-to-face'&&panel.classList.contains('speaker-b')?-1:1;
      const inline=sign*(from.x+from.width/2-to.x-to.width/2);
      const block=sign*(from.y+from.height/2-to.y-to.height/2);
      return target.animate([
        {transform:`translate(${inline}px,${block}px) scale(${from.width/to.width},${from.height/to.height})`},
        {transform:getComputedStyle(target).transform},
      ],{duration,easing,id:`home-to-talk-${panel.classList.contains('speaker-a')?'a':'b'}`});
    });
    return()=>animations.forEach(animation=>animation?.cancel());
  },[active,layout]);
  useEffect(()=>{
    let mounted=true,loaded=false;
    let request:AbortController|undefined;
    const load=()=>{
      if(loaded||request||!mounted)return;
      const abort=new AbortController();request=abort;
      const timeout=setTimeout(()=>abort.abort(),15000);
      fetch('/api/access',{signal:abort.signal}).then(async response=>{
        const data=await response.json();
        if(!mounted||request!==abort)return;
        setAccess(response.ok&&data.access?'allowed':'required');
        if(response.ok&&typeof data.providers?.openai==='boolean'&&typeof data.providers?.gemini==='boolean'){
          loaded=true;setHomeError(undefined);setProviders({openai:data.providers.openai,gemini:data.providers.gemini,'gpt-live':data.providers['gpt-live']===true});
        }
        else setHomeError(data.error??'connection_failed');
      }).catch(()=>{if(mounted&&request===abort){setAccess('required');setHomeError('connection_failed');}}).finally(()=>{
        clearTimeout(timeout);if(request===abort)request=undefined;
      });
    };
    const cancel=()=>{const active=request;request=undefined;active?.abort();};
    window.addEventListener('offline',cancel);
    window.addEventListener('online',load);if(navigator.onLine)load();
    return()=>{mounted=false;window.removeEventListener('online',load);window.removeEventListener('offline',cancel);cancel();};
  },[]);
  const keepScreenOn = snapshot?.phase === 'ready' || snapshot?.phase === 'listening' ||
    snapshot?.phase === 'translating' || snapshot?.phase === 'speaking';
  useEffect(() => {
    if (!keepScreenOn || !('wakeLock' in navigator)) return;
    let finished = false;
    let lock: WakeLockSentinel | undefined;
    void navigator.wakeLock.request('screen').then(granted => {
      if (finished) return granted.release();
      lock = granted;
    }).catch(() => { /* Continuing without a screen lock is supported. */ });
    return () => {
      finished = true;
      void lock?.release().catch(() => {});
    };
  }, [keepScreenOn]);
  useEffect(()=>{
    try{
      // A view preference never changes the provider, languages or audio session.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLayout(readConversationLayout(readStoredValue(LAYOUT_STORAGE_KEY)));
    }catch{/* Denied storage retains the upright default for this visit. */}
    try{
      // Browser-only preferences are hydrated after the server-rendered defaults.
      setSettings(readSettings(readStoredValue(SETTINGS_STORAGE_KEY),readStoredValue(LEGACY_SETTINGS_STORAGE_KEY)));
      // Wait until browser preferences are read before persisting initial state.
      setSettingsLoaded(true);
    }catch{}
    const hidden=()=>{if(document.hidden)controller.current?.pause();};
    const offline=()=>{
      gate.current?.close();setAccessForm(false);setConsent(false);setPicker(null);
      const current=controller.current;
      if(current&&current.getSnapshot().phase!=='error')current.pause('offline');
    };
    const pagehide=()=>controller.current?.end();
    document.addEventListener('visibilitychange',hidden);window.addEventListener('offline',offline);window.addEventListener('pagehide',pagehide);
    return()=>{controller.current?.end();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('offline',offline);window.removeEventListener('pagehide',pagehide);};
  },[]);
  useEffect(()=>{if(settingsLoaded)safeWrite(SETTINGS_STORAGE_KEY,JSON.stringify(settings));},[settings,settingsLoaded]);
  async function begin(continuing=false){
    if(starting.current||!providerAvailable)return;
    starting.current=true;
    setOpeningScreen(true);
    const id=++sessionId.current;
    setHomeError(undefined);
    const previous=continuing?controller.current?.getSnapshot():undefined;
    const initialHistory=previous?previous.history.map(exchange=>({...exchange})):[];
    const sourceSide=previous?.activeSide??(['a','b'] as const).find(side=>previous?.captions[side].source||previous?.captions[side].translation);
    const currentCaption=sourceSide&&previous?.captions[sourceSide];
    if(previous?.turnId&&sourceSide&&currentCaption&&(currentCaption.source||currentCaption.translation)&&!initialHistory.some(exchange=>exchange.id===previous.turnId)){
      initialHistory.push({id:previous.turnId,side:sourceSide,...currentCaption});
    }
    controller.current?.end();
    let speakArabic: typeof speakSaudiArabic | undefined = speakSaudiArabic;
    try {
      if (readArabicVoice(readStoredValue(ARABIC_VOICE_STORAGE_KEY)) === 'live' || saudiLimitReached()) speakArabic = undefined;
    } catch { /* Storage can be unavailable; the Saudi voice stays on. */ }
    let tuning=DEFAULT_TUNING;
    try { tuning=readTuning(readStoredValue(TUNING_STORAGE_KEY)); } catch { /* Defaults. */ }
    try{
      const audio=new BrowserAudio({level:tuning.levelVolume==='on'});
      audioRef.current=audio;
      const current=settings.provider==='gpt-live'?new GptLiveController(settings,audio,initialHistory,tuning.gptVoice):new ConversationController({
        settings,audio,initialHistory,tuning,
        speakArabic,
        createProvider:()=>settings.provider==='openai'?new OpenAIProvider(new OpenAIWebRTCTransport(audio.context)):new GeminiProvider(createBrowserSocketTransport(),undefined,tuning.geminiTail),
        getCredentials:side=>requestCredentials(settings,side),
        onMetric:metric=>{try{const values=parseMetrics(readStoredValue(METRICS_STORAGE_KEY));safeWrite(METRICS_STORAGE_KEY,JSON.stringify([...values,metric].slice(-MAX_METRICS)));}catch{}},
      });
      controller.current=current;
      // start synchronously unlocks audio and requests the microphone in this tap.
      const started=current.start();
      tileOrigins.current=Array.from(pair.current?.querySelectorAll('.language-tile')??[],tile=>tile.getBoundingClientRect());
      // Only rendering waits for the browser's snapshot. Provider/audio state
      // continues normally; read the latest snapshot when the screen appears.
      transitionView(()=>{
        if(sessionId.current!==id||controller.current!==current)return;
        if(current.getSnapshot().phase==='ended'){setOpeningScreen(false);return;}
        current.subscribe(state=>{if(sessionId.current===id)setSnapshot({...state});});
        setConsent(false);setOpeningScreen(false);setSnapshot({...current.getSnapshot()});
      },'forward');
      await started;
    }catch(error){
      if(sessionId.current===id){controller.current?.end();controller.current=null;audioRef.current=null;finishViewTransition();setConsent(false);setOpeningScreen(false);setSnapshot(null);setHomeError(error instanceof Error?error.message:'connection_failed');}
    }finally{if(sessionId.current===id)starting.current=false;}
  }
  function start(trigger:HTMLButtonElement){
    if(!providerAvailable)return;
    returnFocus.current=trigger;
    if(access!=='allowed'){setAccessForm(true);return;}
    try{if(readStoredValue(settings.provider==='gpt-live'?GPT_LIVE_CONSENT_KEY:CONSENT_STORAGE_KEY)==='yes'){void begin();return;}}catch{}
    setConsent(true);
  }
  function closeGate(){
    if(openingScreen)return;
    gate.current?.close();setAccessForm(false);setConsent(false);
  }
  function end(){
    if (controller.current?.getSnapshot().error === 'tester_access_required') setAccess('required');
    focusAfterEnd.current=true;++sessionId.current;controller.current?.end();controller.current=null;audioRef.current=null;starting.current=false;setOpeningScreen(false);transitionView(()=>setSnapshot(null),'back');
  }
  function resume(){void controller.current?.resume();}
  function selectLanguage(value:Language){
    if(!picker)return;
    const other=picker==='a'?'b':'a';
    if(value!==settings[picker]){
      animateSwap.current=value===settings[other];
      setSettings({...settings,[picker]:value,...(value===settings[other]?{[other]:settings[picker]}:{})});
    }
    setHomeError(undefined);setPicker(null);
  }
  function swapLanguages(){
    animateSwap.current=true;
    setSettings(value=>({...value,a:value.b,b:value.a}));
  }
  function changeLayout(value:ConversationLayout){setLayout(value);safeWrite(LAYOUT_STORAGE_KEY,value);}
  if(active)return <div ref={screen}><ConversationView snapshot={snapshot} settings={settings} layout={layout} onLayoutChange={changeLayout} locale={locale} readLevels={readAudioLevels} controller={{recordInteraction:()=>controller.current?.recordInteraction(),hold:side=>controller.current?.hold(side),release:releaseTalk,tapRelease:tapRelease,pause:()=>controller.current?.pause(),replay:()=>controller.current?.replay(),setMuted:muted=>controller.current?.setMuted(muted)}} onEnd={end} onResume={resume} onReconnect={()=>void begin(true)} onManual={()=>{void controller.current?.setMode('hold');setSettings(value=>({...value,mode:'hold'}));}}/></div>;
  return <main className="home" data-screen="home" inert={openingScreen} dir={locale==='ar'?'rtl':'ltr'}>
    <header className="home-header" inert={gateOpen}><h1><span className="sr-only">{t.name}</span><Brand locale={locale} decorative/></h1>
      <div className="home-controls">
        <button className="locale-switch square-control" aria-label={locale==='ar'?'English':'العربية'} onClick={()=>setLocale(locale==='ar'?'en':'ar')} lang={locale==='ar'?'en':'ar'} dir={locale==='ar'?'ltr':'rtl'}>{locale==='ar'?'En':'ع'}</button>
        <ThemeControl locale={locale}/>
        <Link className="square-control" href="/settings" aria-label={locale==='ar'?'الإعدادات':'Settings'}><Icon name="settings"/></Link>
      </div>
    </header>
    <div className="home-content" inert={gateOpen}>
      <div className="language-pair" ref={pair}>
        <LanguageTile locale={locale} side="a" value={settings.a} label={t.languageA} onOpen={element=>{pickerTrigger.current=element;setPicker('a');}}/>
        <button type="button" className="swap-button" aria-label={t.swap} onClick={swapLanguages}><Icon name="swap"/></button>
        <LanguageTile locale={locale} side="b" value={settings.b} label={t.languageB} onOpen={element=>{pickerTrigger.current=element;setPicker('b');}}/>
      </div>

      {homeError&&<p className="home-error" role="alert">{errorText(homeError,t)}</p>}
      {providerUnavailable&&<div id="provider-unavailable" className="provider-notice" role="alert"><p className="home-error">{t.unavailable(providerNames[settings.provider])}</p><Link className="recovery-action" href="/settings">{t.changeProvider}</Link></div>}
      <button ref={startButton} className="start-button home-start" disabled={access==='loading'||openingScreen||!providerAvailable} aria-busy={access==='loading'||openingScreen} aria-haspopup={access==='required'?'dialog':undefined} aria-describedby={providerUnavailable?'provider-unavailable':undefined} onClick={event=>start(event.currentTarget)}>{openingScreen?t.connecting:t.start}<Icon name="play"/></button>
    </div>
    <footer inert={gateOpen}>{!gateOpen&&<InstallControl locale={locale}/>}<Link href="/privacy">{t.privacy}</Link><Link href="/terms">{locale==='ar'?'الشروط':'Terms'}</Link></footer>
    {picker&&<LanguagePicker locale={locale} side={picker} provider={settings.provider} value={settings[picker]} label={picker==='a'?t.languageA:t.languageB} onChange={selectLanguage} onClose={()=>setPicker(null)}/>}
    {gateOpen&&<dialog ref={gate} className="consent-backdrop" data-screen={accessForm?'access':'consent'} aria-labelledby={accessForm?'access-title':'consent-title'} onCancel={event=>{event.preventDefault();closeGate();}}>
      {accessForm?<AccessForm locale={locale} onAccess={()=>{setAccess('allowed');setAccessForm(false);setConsent(true);}} onCancel={closeGate}/>:<section className="consent task-panel"><div className="task-heading"><Brand locale={locale}/><h2 id="consent-title">{t.consentTitle}</h2></div><div className="consent-facts">{(settings.provider==='gpt-live'?(locale==='ar'?['تعالج OpenAI صوتكما خارج المملكة العربية السعودية وقد تحتفظ بسجلات مراقبة إساءة الاستخدام لمدة تصل إلى 30 يومًا.','لا نخزن الصوت أو النصوص. قد تخطئ الترجمة؛ لا تعتمد عليها في القرارات الطبية أو القانونية أو حالات الطوارئ.']:['OpenAI processes your audio outside Saudi Arabia and may retain abuse-monitoring logs for up to 30 days.','We do not store audio or transcripts. Translations can be wrong; do not rely on them for medical, legal or emergency decisions.']):t.consent).map(fact=><p key={fact}>{fact.split(/(OpenAI|Google)/).map(part=>part==='OpenAI'||part==='Google'?<bdi key={part} dir="ltr">{part}</bdi>:part)}</p>)}</div><button className="start-button" autoFocus disabled={openingScreen} onClick={()=>{safeWrite(settings.provider==='gpt-live'?GPT_LIVE_CONSENT_KEY:CONSENT_STORAGE_KEY,'yes');void begin();}}>{openingScreen?t.connecting:t.agree}</button><button className="text-button" disabled={openingScreen} onClick={closeGate}>{t.cancel}</button></section>}
    </dialog>}
  </main>;
}
