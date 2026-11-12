'use client';
import {useLocale} from './locale';
import {usePageMetadata} from './page-metadata';
import Link from 'next/link';
import {Brand} from './brand';
export default function NotFound(){
  const [locale]=useLocale();usePageMetadata('missing',locale);
  const copy={ar:{title:'الصفحة غير موجودة',body:'تحقق من الرابط أو ارجع إلى المحادثة.'},en:{title:'Page not found',body:'Check the address or return to the conversation.'}};
  const secondary=locale==='ar'?'en':'ar';
  return <main className="error-page task-shell" lang={locale} dir={locale==='ar'?'rtl':'ltr'}><div className="task-panel">
    <header className="task-heading"><Brand locale={locale}/><h1>{copy[locale].title}</h1></header>
    <p>{copy[locale].body}</p>
    <Link className="start-button recovery-action" href="/">الرئيسية / Home</Link>
    <section className="recovery-secondary" lang={secondary} dir={secondary==='ar'?'rtl':'ltr'}><h2>{copy[secondary].title}</h2><p>{copy[secondary].body}</p></section>
  </div></main>;
}
