'use client';

import {useLayoutEffect,useRef} from 'react';
import {languages,outputLanguages} from '@/providers/languages';
import type {Language,ProviderId,Side} from '@/providers/types';
import {Icon} from './ui';

type Locale='ar'|'en';
type PickerProps={
  locale:Locale;
  side:Side;
  provider:ProviderId;
  value:Language;
  label:string;
  onChange:(value:Language)=>void;
  onClose:()=>void;
};
const direction=(rtl?:boolean)=>rtl?'rtl':'ltr';

export function LanguageTile({locale,side,value,label,onOpen}:{locale:Locale;side:Side;value:Language;label:string;onOpen:(element:HTMLButtonElement)=>void}){
  const language=languages.find(entry=>entry.code===value)!;
  return <button type="button" className="language-tile" data-side={side} data-language={value}
    lang={value} dir={direction(language.rtl)} aria-label={label} aria-describedby={`language-value-${side}`} aria-haspopup="dialog" onClick={event=>onOpen(event.currentTarget)}>
    <span className="language-dot" aria-hidden="true"/>
    <span className="language-tile-copy">
      <span className="language-native" id={`language-value-${side}`}>{language.native}</span>
      {language[locale]!==language.native&&<span className="language-interface" lang={locale} dir={direction(locale==='ar')}>{language[locale]}</span>}
    </span>
    <Icon name="chevron"/>
  </button>;
}

export function LanguagePicker({locale,side,provider,value,label,onChange,onClose}:PickerProps){
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const node=dialog.current;
    if(!node)return;
    node.showModal();
    node.querySelector<HTMLElement>('[data-current=true]')?.focus({preventScroll:true});
    return()=>{if(node.open)node.close();};
  },[]);
  const options=languages.filter(language=>outputLanguages[provider].includes(language.code));
  return <dialog ref={dialog} className="language-sheet" data-side={side} lang={locale} dir={direction(locale==='ar')} aria-labelledby="language-sheet-title"
    onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <section className="language-sheet-content">
      <header><h2 id="language-sheet-title">{label}</h2><button type="button" className="square-control" aria-label={locale==='ar'?'إغلاق':'Close'} onClick={onClose}><Icon name="close"/></button></header>
      <div className="language-options">
        {options.map(language=><button type="button" key={language.code} data-current={language.code===value} data-testid={`language-option-${language.code}`}
          onClick={()=>onChange(language.code)} aria-pressed={language.code===value}>
          <span className="option-names">
            <bdi lang={language.code} dir={direction(language.rtl)}>{language.native}</bdi>
            <span lang={locale} dir={direction(locale==='ar')}>{language[locale]}</span>
          </span>
          {language.code===value&&<Icon name="check"/>}
        </button>)}
      </div>
    </section>
  </dialog>;
}
