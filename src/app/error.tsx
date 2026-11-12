'use client';
import {useLocale} from './locale';
import {usePageMetadata} from './page-metadata';
import {Brand} from './brand';
export default function ErrorPage({reset}:{reset:()=>void}){const [locale]=useLocale();usePageMetadata('error',locale);return <main className="error-page"><Brand locale={locale}/><section lang="ar" dir="rtl"><h1>تعذّر فتح الصفحة</h1><p>حاول مرة أخرى.</p></section><section lang="en" dir="ltr"><h2>Could not open this page</h2><p>Please try again.</p></section><button className="start-button" onClick={reset}>حاول مجددًا / Try again</button></main>;}
