'use client';
import {useLocale} from './locale';
import {usePageMetadata} from './page-metadata';
import {Brand} from './brand';
export default function ErrorPage({reset}:{reset:()=>void}){
  const [locale]=useLocale();usePageMetadata('error',locale);
  const copy={ar:{title:'تعذّر فتح الصفحة',body:'حاول مرة أخرى.'},en:{title:'Could not open this page',body:'Please try again.'}};
  const secondary=locale==='ar'?'en':'ar';
  return <main className="error-page task-shell" lang={locale} dir={locale==='ar'?'rtl':'ltr'}><div className="task-panel">
    <header className="task-heading"><Brand locale={locale}/><h1>{copy[locale].title}</h1></header>
    <p>{copy[locale].body}</p>
    <button className="start-button recovery-action" onClick={reset}>حاول مجددًا / Try again</button>
    <section className="recovery-secondary" lang={secondary} dir={secondary==='ar'?'rtl':'ltr'}><h2>{copy[secondary].title}</h2><p>{copy[secondary].body}</p></section>
  </div></main>;
}
