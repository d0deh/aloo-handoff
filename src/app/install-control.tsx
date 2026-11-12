'use client';
import {useEffect,useState} from 'react';
import {phonePlatform} from '@/browser/platform';
import {INSTALL_STORAGE_KEY,readStoredValue} from '@/browser/storage';
import {transitionView} from '@/browser/motion';
import {Icon} from './ui';
import {Brand} from './brand';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
export function InstallControl({locale}:{locale:'ar'|'en'}) {
  const ar=locale==='ar';
  const [platform,setPlatform]=useState({ios:false,mobile:false,standalone:true});
  const [dismissed,setDismissed]=useState(false);const [open,setOpen]=useState(false);
  const [prompt,setPrompt]=useState<InstallEvent|null>(null);const [pending,setPending]=useState(false);const [error,setError]=useState(false);
  useEffect(()=>{
    const media=matchMedia('(display-mode: standalone)');
    const sync=()=>{setPlatform({...phonePlatform(navigator.userAgent,navigator.maxTouchPoints),standalone:media.matches||!!(navigator as Navigator&{standalone?:boolean}).standalone});};
    // Hydrate browser-only install preferences after matching SSR markup.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    sync();try{setDismissed(readStoredValue(INSTALL_STORAGE_KEY)==='yes');}catch{}
    const before=(event:Event)=>{event.preventDefault();setPrompt(event as InstallEvent);};
    const installed=()=>{setPlatform(value=>({...value,standalone:true}));setOpen(false);setPrompt(null);};
    window.addEventListener('beforeinstallprompt',before);window.addEventListener('appinstalled',installed);media.addEventListener('change',sync);
    return()=>{window.removeEventListener('beforeinstallprompt',before);window.removeEventListener('appinstalled',installed);media.removeEventListener('change',sync);};
  },[]);
  function dismiss(){try{localStorage.setItem(INSTALL_STORAGE_KEY,'yes');}catch{}transitionView(()=>{setOpen(false);setDismissed(true);},'back');}
  async function install(){
    setError(false);
    if(platform.ios||!prompt){transitionView(()=>setOpen(true),'forward');return;}
    const event=prompt;setPrompt(null);setPending(true);
    try{await event.prompt();const choice=await event.userChoice;if(choice.outcome==='dismissed')dismiss();else setPlatform(value=>({...value,standalone:true}));}catch{transitionView(()=>{setError(true);setOpen(true);},'forward');}finally{setPending(false);}
  }
  if(!platform.mobile||platform.standalone||dismissed)return null;
  return <><button className="install-control" disabled={pending} onClick={()=>void install()}><Icon name="add-home"/>{pending?(ar?'جارٍ الفتح…':'Opening…'):(ar?'تثبيت التطبيق':'Install app')}</button>{open&&<section className="install-instructions" role="region" aria-label={ar?'تثبيت التطبيق':'Install app'}><Brand kind="icon" locale={locale} decorative/><h2>{ar?'أضف إلى الشاشة الرئيسية':'Add to Home Screen'}</h2>{platform.ios?<ol><li><Icon name="share"/>{ar?'اضغط مشاركة في Safari.':'Tap Share in Safari.'}</li><li><Icon name="add-home"/>{ar?'اختر «إضافة إلى الشاشة الرئيسية»، ثم «إضافة». أبقِ «فتح كتطبيق ويب» مفعّلًا.':'Choose Add to Home Screen, then Add. Keep Open as Web App enabled.'}</li></ol>:<p>{ar?'افتح قائمة Chrome واختر «إضافة إلى الشاشة الرئيسية» ثم «تثبيت».':'Open Chrome’s menu, choose Add to home screen, then Install.'}</p>}{error&&<p role="alert">{ar?'تعذّر فتح نافذة التثبيت. استخدم قائمة المتصفح.':'Could not open the install prompt. Use the browser menu.'}</p>}<button className="text-button" onClick={dismiss}>{ar?'ليس الآن':'Not now'}</button></section>}</>;
}
