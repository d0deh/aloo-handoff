'use client';
import {useLocale} from './locale';
import {usePageMetadata} from './page-metadata';
import Link from 'next/link';
import {Brand} from './brand';
export default function NotFound(){const [locale]=useLocale();usePageMetadata('missing',locale);return <main className="error-page"><Brand locale={locale}/><section lang="ar" dir="rtl"><h1>الصفحة غير موجودة</h1><p>تحقق من الرابط أو ارجع إلى المحادثة.</p></section><section lang="en" dir="ltr"><h2>Page not found</h2><p>Check the address or return to the conversation.</p></section><Link className="start-button" href="/">الرئيسية / Home</Link></main>;}
