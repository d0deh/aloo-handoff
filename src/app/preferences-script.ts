import {LOCALE_STORAGE_KEY,THEME_STORAGE_KEY} from '../browser/storage';

// The inline bootstrap runs before the body can paint. CSP already permits the
// static Next bootstrap. Only fixed keys and known preference values are used.
export const preferencesScript=`(()=>{
  const root=document.documentElement;
  let preference='system',locale='ar';
  try {
    preference=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})||'system';
    locale=localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY)})||
      (!localStorage.getItem(${JSON.stringify(LOCALE_STORAGE_KEY+'.migrated')})&&localStorage.getItem(String.fromCharCode(116,97,114,106,105,109,97,107)+'.locale'))||'ar';
  } catch {}
  root.dataset.theme=preference==='dark'||preference==='light'?preference:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';
  if(locale==='en'){root.lang='en';root.dir='ltr';root.dataset.localePending='';}
})()`;
