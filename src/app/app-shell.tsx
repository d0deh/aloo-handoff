'use client';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {phonePlatform} from '@/browser/platform';
import {registerAppWorker} from '@/browser/service-worker';
import {usePageMetadata} from './page-metadata';
import {useLocale} from './locale';
import {Icon} from './ui';
import {Brand} from './brand';
import {useSystemTheme} from './theme-control';
export function AppShell({children}:{children:ReactNode}) {
  useSystemTheme();
  const [locale]=useLocale();const ar=locale==='ar';
  const [environment,setEnvironment]=useState({offline:false,embedded:false});
  usePageMetadata(environment.embedded?'browser':environment.offline?'offline':null,locale);
  const [copy,setCopy]=useState<'idle'|'pending'|'done'|'error'>('idle');
  const [worker,setWorker]=useState<'loading'|'retrying'|'ready'|'error'>('loading');
  const [reconnect,setReconnect]=useState<'idle'|'pending'|'error'>('idle');
  const reconnectAttempt=useRef(0);
  const routeMetadata=useRef<{title:string;description:string|null;robots:string|null}|null>(null);
  async function setup(){setWorker('retrying');try{const result=await registerAppWorker();setWorker(result==='failed'?'error':'ready');}catch{setWorker('error');}}
  async function retryConnection(){
    if(reconnect==='pending')return;
    const attempt=++reconnectAttempt.current;
    setReconnect('pending');
    try{
      const response=await fetch('/manifest.webmanifest',{method:'HEAD',cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw new Error('offline');
      if(attempt===reconnectAttempt.current)window.dispatchEvent(new Event('online'));
    }catch{if(attempt===reconnectAttempt.current)setReconnect('error');}
  }
  useEffect(()=>{
    const invalidate=()=>{reconnectAttempt.current++;};
    const sync=(event?:Event)=>{
      invalidate();
      setReconnect('idle');
      const offline=event?event.type==='offline':!navigator.onLine;
      if(offline&&!routeMetadata.current)routeMetadata.current={title:document.title,description:document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content??null,robots:document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content??null};
      if(!offline&&routeMetadata.current){
        document.title=routeMetadata.current.title;
        for(const name of ['description','robots'] as const){const tag=document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`),content=routeMetadata.current[name];if(tag&&content!==null)tag.content=content;}
        routeMetadata.current=null;
      }
      setEnvironment({offline,embedded:phonePlatform(navigator.userAgent,navigator.maxTouchPoints).embedded});
    };sync();
    void registerAppWorker().then(result=>setWorker(result==='failed'?'error':'ready'));window.addEventListener('online',sync);window.addEventListener('offline',sync);
    return()=>{invalidate();window.removeEventListener('online',sync);window.removeEventListener('offline',sync);};
  },[]);
  if(environment.embedded)return <main className="error-page" lang={locale} dir={ar?'rtl':'ltr'}><Brand locale={locale}/><Icon name="external"/><h1>{ar?'افتح في Safari أو Chrome':'Open in Safari or Chrome'}</h1><p>{ar?'انسخ الرابط وافتحه في متصفح الهاتف.':'Copy this link and open it in your phone’s browser.'}</p><button className="start-button" disabled={copy==='pending'} onClick={async()=>{setCopy('pending');try{await navigator.clipboard.writeText(location.origin+location.pathname);setCopy('done');}catch{setCopy('error');}}}>{copy==='pending'?(ar?'جارٍ النسخ…':'Copying…'):copy==='done'?(ar?'تم النسخ':'Copied'):(ar?'نسخ الرابط':'Copy link')}</button>{copy==='error'&&<><p role="alert">{ar?'تعذّر النسخ. انسخ الرابط أدناه.':'Could not copy. Select the link below.'}</p><input aria-label={ar?'الرابط':'Link'} readOnly value={typeof location==='undefined'?'':location.origin+location.pathname}/></>}</main>;
  return <><div className="app-route" hidden={environment.offline} inert={environment.offline}>{children}</div>
    {environment.offline&&<main className="error-page" lang={locale} dir={ar?'rtl':'ltr'}><Brand locale={locale}/><Icon name="offline"/><h1>{ar?'غير متصل':'Offline'}</h1><p>{ar?'اتصل بالإنترنت لبدء محادثة.':'Connect to the internet to start a conversation.'}</p><button className="start-button" disabled={reconnect==='pending'} onClick={()=>void retryConnection()}>{reconnect==='pending'?(ar?'جارٍ الاتصال…':'Connecting…'):(ar?'حاول مجددًا':'Try again')}</button>{reconnect==='error'&&<p role="alert">{ar?'لا يزال الاتصال غير متاح. حاول مجددًا.':'Still offline. Try again.'}</p>}</main>}
    <span className="sr-only" aria-label={ar?'إعداد شاشة عدم الاتصال':'Offline screen setup'} aria-busy={worker==='loading'||worker==='retrying'}/>{!environment.offline&&(worker==='error'||worker==='retrying')&&<aside className="shell-notice" role={worker==='error'?'alert':'status'}><span>{worker==='retrying'?(ar?'جارٍ إعداد شاشة عدم الاتصال…':'Preparing offline screen…'):(ar?'تعذّر إعداد شاشة عدم الاتصال.':'Offline screen setup failed.')}</span><button disabled={worker==='retrying'} onClick={()=>void setup()}>{ar?'إعادة المحاولة':'Retry'}</button></aside>}</>;
}
