'use client';

import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Icon} from './ui';
import {THEME_STORAGE_KEY} from '../browser/storage';

const modes=['system','dark','light'] as const;
export type ThemePreference=typeof modes[number];

function readPreference():ThemePreference {
  try {
    const value=localStorage.getItem(THEME_STORAGE_KEY);
    // Dark is the default; System follows the phone only when chosen.
    return value==='system'||value==='light'?value:'dark';
  }catch{return 'dark';}
}

function apply(preference:ThemePreference){
  document.documentElement.dataset.theme=preference==='system'?
    matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light':preference;
}

/** The shell stays mounted while Home gives way to an active conversation. */
export function useSystemTheme(){
  useEffect(()=>{
    const media=matchMedia('(prefers-color-scheme: dark)');
    const change=()=>apply(readPreference());
    media.addEventListener('change',change);
    return()=>media.removeEventListener('change',change);
  },[]);
}

export function useTheme(){
  const [preference,setPreference]=useState<ThemePreference>('system');
  useEffect(()=>{
    const saved=readPreference();
    // The document already has the correct color scheme from the inline bootstrap.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreference(saved);
  },[]);
  function select(value:ThemePreference){
    setPreference(value);apply(value);
    try{localStorage.setItem(THEME_STORAGE_KEY,value);}catch{}
  }
  return [preference,select] as const;
}

export function ThemeControl({locale}:{locale:'ar'|'en'}){
  const [selected,setSelected]=useTheme();
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const ar=locale==='ar';
  const title=ar?'المظهر':'Theme';
  const labels=ar?{system:'حسب النظام',dark:'داكن',light:'فاتح'}:{system:'System',dark:'Dark',light:'Light'};
  useLayoutEffect(()=>{
    const node=dialog.current;
    if(!open||!node)return;
    const button=trigger.current;
    node.showModal();
    node.querySelector<HTMLElement>('[aria-pressed=true]')?.focus();
    return()=>{if(node.open)node.close();button?.focus({preventScroll:true});};
  },[open]);
  useEffect(()=>{
    const close=()=>setOpen(false);
    window.addEventListener('offline',close);
    return()=>window.removeEventListener('offline',close);
  },[]);
  return <>
    <button ref={trigger} type="button" className="square-control" aria-label={title} aria-haspopup="dialog" onClick={()=>setOpen(true)}>
      <Icon name={selected==='system'?'theme':selected==='dark'?'moon':'sun'}/>
    </button>
    {open&&<dialog ref={dialog} className="language-sheet theme-sheet" aria-labelledby="theme-sheet-title"
      onCancel={event=>{event.preventDefault();setOpen(false);}} onClick={event=>{if(event.target===event.currentTarget)setOpen(false);}}>
      <section className="language-sheet-content">
        <header><h2 id="theme-sheet-title">{title}</h2><button type="button" className="square-control" aria-label={ar?'إغلاق':'Close'} onClick={()=>setOpen(false)}><Icon name="close"/></button></header>
        <div className="language-options">
          {modes.map(mode=><button type="button" key={mode} aria-pressed={mode===selected} onClick={()=>{setSelected(mode);setOpen(false);}}>
            <span>{labels[mode]}</span>{mode===selected&&<Icon name="check"/>}
          </button>)}
        </div>
      </section>
    </dialog>}
  </>;
}
