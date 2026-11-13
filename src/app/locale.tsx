'use client';
import { useEffect, useLayoutEffect, useState } from 'react';
import {LOCALE_STORAGE_KEY,readStoredValue} from '../browser/storage';
export function useLocale() {
  const [locale,setLocale]=useState<'ar'|'en'>('ar');
  useEffect(()=>{
    let value:'ar'|'en'='ar';try{if(readStoredValue(LOCALE_STORAGE_KEY)==='en')value='en';}catch{}
    // Browser preferences are applied after identical server/client defaults.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocale(value);document.documentElement.lang=value;document.documentElement.dir=value==='ar'?'rtl':'ltr';
    const sync=(event:Event)=>setLocale((event as CustomEvent<'ar'|'en'>).detail);window.addEventListener('alo-locale',sync);return()=>window.removeEventListener('alo-locale',sync);
  },[]);
  useLayoutEffect(()=>{if(locale===document.documentElement.lang)delete document.documentElement.dataset.localePending;},[locale]);
  function changeLocale(value:'ar'|'en') {setLocale(value);document.documentElement.lang=value;document.documentElement.dir=value==='ar'?'rtl':'ltr';try{localStorage.setItem(LOCALE_STORAGE_KEY,value);}catch{}window.dispatchEvent(new CustomEvent('alo-locale',{detail:value}));}
  return [locale,changeLocale] as const;
}
