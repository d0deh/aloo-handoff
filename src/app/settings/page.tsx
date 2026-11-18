'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {DEFAULT_SETTINGS,SETTINGS_STORAGE_KEY,LEGACY_SETTINGS_STORAGE_KEY,ARABIC_VOICE_STORAGE_KEY,providerNames,readSettings,readArabicVoice,type ArabicVoice,type Settings} from '@/core/settings';
import {DEFAULT_TUNING,SOUND_KEYS,TIMING_KEYS,TUNING_STORAGE_KEY,changeTuning,readTuning,tuningOptions,type Tuning} from '@/core/tuning';
import {APP_VERSION} from '@/core/version';
import {supportsPair} from '@/providers/languages';
import type {ProviderId} from '@/providers/types';
import {readStoredValue} from '@/browser/storage';
import {usePageMetadata} from '../page-metadata';
import {useLocale} from '../locale';
import {Icon} from '../ui';

const providers:ProviderId[]=['gemini','openai','gpt-live'];
const copy={
  ar:{title:'الإعدادات',home:'الرئيسية',measurements:'القياسات',provider:'خدمة الترجمة',mode:'طريقة التحدث',tap:'بالضغط',auto:'تلقائي',voice:'الصوت العربي',live:'مباشر',saudi:'سعودي',
    timing:'التوقيت',tapQuietMs:'السكوت قبل الترجمة',tapUnfinishedMs:'السكوت بعد جملة غير مكتملة',autoQuietMs:'السكوت في الوضع التلقائي',geminiTail:'نهاية الدور في Gemini',sound:'الصوت',levelVolume:'توحيد مستوى الصوت',gptVoice:'صوت GPT Voice',on:'تشغيل',
    off:'إيقاف',fixed:'ثابتة',adaptive:'متكيفة',seconds:'ث',reset:'استعادة التوقيت الافتراضي',version:'الإصدار',
    noArabic:'لا يترجم GPT من العربية أو إليها.',error:'تعذّر الحفظ على هذا المتصفح. اسمح بالتخزين وحاول مجددًا.'},
  en:{title:'Settings',home:'Home',measurements:'Measurements',provider:'Translation service',mode:'Speaking mode',tap:'Tap',auto:'Auto',voice:'Arabic voice',live:'Live',saudi:'Saudi',
    timing:'Timing',tapQuietMs:'Quiet before translating',tapUnfinishedMs:'Quiet after an unfinished sentence',autoQuietMs:'Quiet in Auto mode',geminiTail:'Gemini turn ending',sound:'Sound',levelVolume:'Even out volume',gptVoice:'GPT Voice speaker',on:'On',
    off:'Off',fixed:'Fixed',adaptive:'Adaptive',seconds:'s',reset:'Restore default timing',version:'Version',
    noArabic:'GPT cannot translate to or from Arabic.',error:'Settings could not be saved in this browser. Allow storage and try again.'},
};

export default function SettingsPage(){
  const [locale,setLocale]=useLocale();const ar=locale==='ar';const t=copy[locale];
  usePageMetadata('settings',locale);
  const [settings,setSettings]=useState<Settings>(DEFAULT_SETTINGS);
  const [voice,setVoice]=useState<ArabicVoice>('saudi');
  const [tuning,setTuning]=useState<Tuning>(DEFAULT_TUNING);
  const [available,setAvailable]=useState<Record<ProviderId,boolean>|null>(null);
  const [loading,setLoading]=useState(true);
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{
    const read=()=>{
      try{
        setSettings(readSettings(readStoredValue(SETTINGS_STORAGE_KEY),readStoredValue(LEGACY_SETTINGS_STORAGE_KEY)));
        setVoice(readArabicVoice(readStoredValue(ARABIC_VOICE_STORAGE_KEY)));
        setTuning(readTuning(readStoredValue(TUNING_STORAGE_KEY)));
        setStorageError(false);
      }catch{setStorageError(true);}finally{setLoading(false);}
    };
    read();window.addEventListener('storage',read);return()=>window.removeEventListener('storage',read);
  },[]);
  useEffect(()=>{
    const abort=new AbortController();
    fetch('/api/access',{signal:abort.signal}).then(response=>response.json()).then(value=>setAvailable({gemini:value.providers?.gemini===true,openai:value.providers?.openai===true,'gpt-live':value.providers?.['gpt-live']===true})).catch(()=>{});
    return()=>abort.abort();
  },[]);
  // Each choice is written alone, re-reading the stored value first so another
  // tab's or page's change to a different choice is never overwritten.
  function save<T extends Settings | Tuning | ArabicVoice>(key:string, nextValue:()=>T, apply:(value:T)=>void) {
    try {
      const value = nextValue();
      localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      apply(value);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }
  function saveSettings(change:Partial<Settings>){
    save(SETTINGS_STORAGE_KEY, () => ({
      ...readSettings(readStoredValue(SETTINGS_STORAGE_KEY), readStoredValue(LEGACY_SETTINGS_STORAGE_KEY)), ...change
    }), setSettings);
  }
  function saveTuning<K extends keyof Tuning>(key:K,value:Tuning[K]){
    save(TUNING_STORAGE_KEY, () => changeTuning(readTuning(readStoredValue(TUNING_STORAGE_KEY)), key, value), setTuning);
  }
  const pairOk=(provider:ProviderId)=>supportsPair(provider,settings.a,settings.b);
  const seconds=(ms:number)=>`${ms/1000} ${t.seconds}`;
  const label=(value:Tuning[keyof Tuning])=>value===0||value==='off'?t.off:value==='on'?t.on:typeof value==='number'?seconds(value):
    value==='fixed'?`${t.fixed} · ${seconds(1600)}`:value==='adaptive'?t.adaptive:value==='gleam'?'Gleam':'Marin';
  // Latin product names keep their own direction inside Arabic labels.
  const isolate=(text:string)=>text.split(/(GPT Voice|Gemini)/).map((part,index)=>/^(GPT Voice|Gemini)$/.test(part)?<bdi key={index} dir="ltr">{part}</bdi>:part);
  const row=(key:keyof Tuning)=><fieldset key={key} className="setting" style={{'--count':tuningOptions[key].length} as React.CSSProperties}>
    <legend>{isolate(t[key])}</legend>
    <div className="segmented">{tuningOptions[key].map(value=><button key={value} disabled={loading} aria-pressed={tuning[key]===value} onClick={()=>saveTuning(key,value as never)}>{label(value)}</button>)}</div>
  </fieldset>;
  function resetTiming(){
    save(TUNING_STORAGE_KEY, () => ({
      ...readTuning(readStoredValue(TUNING_STORAGE_KEY)),
      ...Object.fromEntries(TIMING_KEYS.map(key=>[key,DEFAULT_TUNING[key]]))
    }), setTuning);
  }
  return <main className="settings" lang={locale} dir={ar?'rtl':'ltr'}>
    <header className="page-header"><h1>{t.title}</h1><nav>
      <Link href="/"><Icon name="back"/>{t.home}</Link>
      <Link href="/debug">{t.measurements}</Link>
      <button className="locale-switch" lang={ar?'en':'ar'} onClick={()=>setLocale(ar?'en':'ar')}>{ar?'English':'العربية'}</button>
    </nav></header>
    <fieldset className="setting" style={{'--count':3} as React.CSSProperties}><legend>{t.provider}</legend><div className="segmented">
      {providers.map(provider=><button key={provider} lang="en" dir="ltr" aria-pressed={settings.provider===provider}
        disabled={loading||available?.[provider]===false||!pairOk(provider)} onClick={()=>saveSettings({provider})}>{providerNames[provider]}</button>)}
    </div></fieldset>
    {!pairOk('openai')&&<p className="debug-note">{t.noArabic.split(/(GPT)/).map((part,index)=>part==='GPT'?<bdi key={index} dir="ltr">{part}</bdi>:part)}</p>}
    <fieldset className="setting"><legend>{t.mode}</legend><div className="segmented">
      {(['hold','auto'] as const).map(mode=><button key={mode} disabled={loading} aria-pressed={settings.mode===mode} onClick={()=>saveSettings({mode})}>{mode==='hold'?t.tap:t.auto}</button>)}
    </div></fieldset>
    <fieldset className="setting"><legend>{t.voice}</legend><div className="segmented">
      {(['live','saudi'] as const).map(value=><button key={value} disabled={loading} aria-pressed={voice===value} onClick={()=>save(ARABIC_VOICE_STORAGE_KEY,()=>value,setVoice)}>{t[value]}</button>)}
    </div></fieldset>
    <h2>{t.sound}</h2>
    {SOUND_KEYS.map(row)}
    <h2>{t.timing}</h2>
    {TIMING_KEYS.map(row)}
    <div className="settings-actions"><button disabled={loading} onClick={resetTiming}>{t.reset}</button></div>
    {storageError&&<p className="debug-error" role="alert">{t.error}</p>}
    <footer className="settings-version">{t.version} <bdi dir="ltr">{APP_VERSION} · {process.env.ALO_BUILD}</bdi></footer>
  </main>;
}
