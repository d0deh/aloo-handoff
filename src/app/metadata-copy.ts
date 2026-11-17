import {APP_NAME_AR,APP_NAME_EN} from '../core/settings';
// Vercel supplies the existing production domain at build/runtime; renaming the
// product must not invent or change a hosting address. Local builds stay local.
export function resolveSiteUrl(env: Record<string,string|undefined>): string {
 const candidate=env.SITE_URL ?? (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : env.VERCEL_URL ? `https://${env.VERCEL_URL}` : 'http://localhost:3000');
 const url=new URL(candidate);
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('invalid_site_url');
 return url.origin;
}
export const siteUrl=resolveSiteUrl(process.env);
export const pageCopy={
 home:{ar:['محادثة صوتية','اختر لغتين وابدأ ترجمة صوتية على هاتف واحد.'],en:['Voice conversation','Choose two languages for a shared-phone voice translation.']},
 privacy:{ar:['الخصوصية','كيف يُعالج الصوت وما يُحفظ على جهازك وخادم الاختبار.'],en:['Privacy','How audio is processed and what is stored on your device and the test server.']},
 terms:{ar:['شروط الاستخدام','قواعد استخدام نسخة الاختبار وحدود الترجمة الصوتية.'],en:['Terms','Use of the test version and limits of voice translation.']},
 debug:{ar:['القياسات','قياسات الترجمة المحلية على هذا الجهاز.'],en:['Measurements','Local translation measurements on this device.']},
 settings:{ar:['الإعدادات','خدمة الترجمة وطريقة التحدث والتوقيت.'],en:['Settings','Translation service, speaking mode and timing.']},
 access:{ar:['دخول المختبرين','أدخل رمز الاختبار لبدء المحادثة.'],en:['Tester access','Enter the test passcode to start a conversation.']},
 conversation:{ar:['المحادثة','ترجمة صوتية بين شخصين على هاتف واحد.'],en:['Conversation','Voice translation between two people sharing one phone.']},
 offline:{ar:['غير متصل','اتصل بالإنترنت لاستخدام الترجمة.'],en:['Offline','Connect to the internet to use translation.']},
 browser:{ar:['افتح في المتصفح','افتح الرابط في Safari أو Chrome.'],en:['Open in browser','Open the link in Safari or Chrome.']},
 missing:{ar:['الصفحة غير موجودة','ارجع إلى الصفحة الرئيسية.'],en:['Page not found','Return to the Home page.']},
 error:{ar:['تعذّر فتح الصفحة','أعد المحاولة لفتح التطبيق.'],en:['Could not open page','Try opening the app again.']},
} as const;
export type PageName=keyof typeof pageCopy;
export const isPublicPage=(page:PageName)=>page==='home'||page==='privacy'||page==='terms';
export function localizedMetadata(page:PageName,locale:'ar'|'en') {const [name,description]=pageCopy[page][locale];return {title:`${name} · ${locale==='ar'?APP_NAME_AR:APP_NAME_EN}`,description};}
export function bilingualMetadata(page:PageName){return {title:`${pageCopy[page].ar[0]} / ${pageCopy[page].en[0]} · ${APP_NAME_EN}`,description:`${pageCopy[page].ar[1]} ${pageCopy[page].en[1]}`,robots:{index:isPublicPage(page),follow:isPublicPage(page)}};}
