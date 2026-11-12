'use client';
import { useEffect, useState } from 'react';
export function useLocale() {
  const [locale,setLocale]=useState<'ar'|'en'>('ar');
  useEffect(()=>{
    let value:'ar'|'en'='ar';try{if(localStorage.getItem('tarjimak.locale')==='en')value='en';}catch{}
    // Browser preferences are applied after identical server/client defaults.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocale(value);document.documentElement.lang=value;document.documentElement.dir=value==='ar'?'rtl':'ltr';
  },[]);
  function changeLocale(value:'ar'|'en') {setLocale(value);document.documentElement.lang=value;document.documentElement.dir=value==='ar'?'rtl':'ltr';try{localStorage.setItem('tarjimak.locale',value);}catch{}}
  return [locale,changeLocale] as const;
}
