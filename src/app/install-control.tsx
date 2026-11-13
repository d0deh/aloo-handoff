'use client';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {phonePlatform} from '@/browser/platform';
import {INSTALL_STORAGE_KEY,readStoredValue} from '@/browser/storage';
import {Icon} from './ui';
import {Brand} from './brand';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
function focusHome(trigger:HTMLButtonElement|null){
  const home=trigger?.closest('main');
  const target=home?.querySelector<HTMLButtonElement>('.start-button:not(:disabled)')??home?.querySelector<HTMLButtonElement>('.locale-switch');
  target?.focus({preventScroll:true});
}
export function InstallControl({locale}:{locale:'ar'|'en'}) {
  const ar=locale==='ar';
  const [platform,setPlatform]=useState({ios:false,mobile:false,standalone:true});
  const [dismissed,setDismissed]=useState(false);const [open,setOpen]=useState(false);
  const [prompt,setPrompt]=useState<InstallEvent|null>(null);const [pending,setPending]=useState(false);const [error,setError]=useState(false);
  const trigger=useRef<HTMLButtonElement>(null);const dialog=useRef<HTMLDialogElement>(null);const heading=useRef<HTMLHeadingElement>(null);
  const promptAttempt=useRef(0);
  useEffect(()=>{
    const media=matchMedia('(display-mode: standalone)');
    const sync=()=>{
      const standalone=media.matches||!!(navigator as Navigator&{standalone?:boolean}).standalone;
      if(standalone&&dialog.current?.open){dialog.current.close();focusHome(trigger.current);setOpen(false);}
      setPlatform({...phonePlatform(navigator.userAgent,navigator.maxTouchPoints),standalone});
    };
    // Hydrate browser-only install preferences after matching SSR markup.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    sync();try{setDismissed(readStoredValue(INSTALL_STORAGE_KEY)==='yes');}catch{}
    const before=(event:Event)=>{event.preventDefault();setPrompt(event as InstallEvent);};
    const installed=()=>{dialog.current?.close();focusHome(trigger.current);setPlatform(value=>({...value,standalone:true}));setOpen(false);setPrompt(null);};
    const invalidatePrompt=()=>{promptAttempt.current++;};
    const offline=()=>{invalidatePrompt();dialog.current?.close();setOpen(false);setPending(false);};
    window.addEventListener('beforeinstallprompt',before);window.addEventListener('appinstalled',installed);window.addEventListener('offline',offline);media.addEventListener('change',sync);
    return()=>{invalidatePrompt();window.removeEventListener('beforeinstallprompt',before);window.removeEventListener('appinstalled',installed);window.removeEventListener('offline',offline);media.removeEventListener('change',sync);};
  },[]);
  useLayoutEffect(()=>{
    if(!open||!dialog.current)return;
    // Native modal behavior keeps background controls inert and handles keyboard traversal.
    if(!dialog.current.open)dialog.current.showModal();
    heading.current?.focus({preventScroll:true});
  },[open]);
  function close(){dialog.current?.close();setOpen(false);trigger.current?.focus({preventScroll:true});}
  function dismiss(){
    try{localStorage.setItem(INSTALL_STORAGE_KEY,'yes');}catch{}
    dialog.current?.close();focusHome(trigger.current);setOpen(false);setDismissed(true);
  }
  async function install(){
    if(pending)return;
    setError(false);
    if(platform.ios||!prompt){setOpen(true);return;}
    const event=prompt;const attempt=++promptAttempt.current;setPrompt(null);setPending(true);
    // The native prompt remains in the original user gesture, before any rendering wait.
    try{
      await event.prompt();const choice=await event.userChoice;
      if(attempt!==promptAttempt.current)return;
      if(choice.outcome==='dismissed')dismiss();else{focusHome(trigger.current);setPlatform(value=>({...value,standalone:true}));}
    }catch{if(attempt===promptAttempt.current){setError(true);setOpen(true);}}
    finally{if(attempt===promptAttempt.current)setPending(false);}
  }
  if(!platform.mobile||platform.standalone||dismissed)return null;
  return <>
    <button ref={trigger} className="install-control" disabled={pending} aria-haspopup="dialog" onClick={()=>void install()}><Icon name="add-home"/>{pending?(ar?'جارٍ الفتح…':'Opening…'):(ar?'تثبيت التطبيق':'Install app')}</button>
    {open&&<dialog ref={dialog} className="install-instructions" aria-labelledby="install-title" lang={locale} dir={ar?'rtl':'ltr'} onCancel={event=>{event.preventDefault();close();}} onClose={()=>setOpen(false)}>
      <div className="install-content">
      <div className="install-heading"><Brand kind="icon" locale={locale} decorative/><button className="install-close" aria-label={ar?'إغلاق':'Close'} onClick={close}><Icon name="close"/></button></div>
      <h2 id="install-title" ref={heading} tabIndex={-1}>{ar?'أضف إلى الشاشة الرئيسية':'Add to Home Screen'}</h2>
      {platform.ios?<ol><li><Icon name="share"/>{ar?'اضغط مشاركة في Safari.':'Tap Share in Safari.'}</li><li><Icon name="add-home"/>{ar?'اختر «إضافة إلى الشاشة الرئيسية»، ثم «إضافة». أبقِ «فتح كتطبيق ويب» مفعّلًا.':'Choose Add to Home Screen, then Add. Keep Open as Web App enabled.'}</li></ol>:<p>{ar?'افتح قائمة Chrome واختر «إضافة إلى الشاشة الرئيسية» ثم «تثبيت».':'Open Chrome’s menu, choose Add to home screen, then Install.'}</p>}
      {error&&<p role="alert">{ar?'تعذّر فتح نافذة التثبيت. استخدم قائمة المتصفح.':'Could not open the install prompt. Use the browser menu.'}</p>}
      <button className="text-button" onClick={dismiss}>{ar?'ليس الآن':'Not now'}</button>
      </div>
    </dialog>}
  </>;
}
