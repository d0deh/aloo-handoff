'use client';
import Link from 'next/link';
import {useLocale} from '../locale';
import {usePageMetadata} from '../page-metadata';
import {Icon} from '../ui';
export default function Terms(){
 const [locale,setLocale]=useLocale();const ar=locale==='ar';usePageMetadata('terms',locale);
 return <main className="document-page" lang={locale} dir={ar?'rtl':'ltr'}><header className="page-header"><h1>{ar?'شروط الاستخدام':'Terms'}</h1><nav><Link href="/"><Icon name="back"/>{ar?'الرئيسية':'Home'}</Link><button className="locale-switch" lang={ar?'en':'ar'} onClick={()=>setLocale(ar?'en':'ar')}>{ar?'English':'العربية'}</button></nav></header><article>
 <section><h2>{ar?'نسخة للاختبار':'Test version'}</h2><p>{ar?'هذه نسخة تجريبية للمحادثات القصيرة. قد تتوقف الخدمة أو تتغير، وقد تُطبق حدود للاستخدام.':'This is a test version for short conversations. The service may stop or change, and usage limits may apply.'}</p></section>
 <section><h2>{ar?'تحقق من المعنى':'Check the meaning'}</h2><p>{ar?'قد تخطئ الترجمة أو تفوّت كلمات. تأكد من فهم الطرف الآخر. لا تعتمد عليها لاتخاذ قرارات طبية أو قانونية أو في حالات الطوارئ.':'Translations may be wrong or miss words. Check that the other person understands. Do not rely on this tool for medical, legal or emergency decisions.'}</p></section>
 <section><h2>{ar?'موافقة المتحدثين':'Both speakers’ permission'}</h2><p>{ar?'أخبر الطرف الآخر قبل التحدث أن الصوت يُرسل إلى OpenAI أو Google خارج السعودية. استخدم التطبيق بموافقة المتحدثين، وتجنب المعلومات الحساسة.':'Before speaking, tell the other person that audio is sent to OpenAI or Google outside Saudi Arabia. Use the app with both speakers’ permission and avoid sensitive information.'}</p></section>
 <Link href="/privacy">{ar?'اقرأ سياسة الخصوصية':'Read the privacy policy'}</Link>
 </article></main>;
}
