import type { Metadata, Viewport } from 'next';
import { APP_NAME_AR, APP_NAME_EN, APP_TITLE } from '@/core/settings';
import './globals.css';
import localFont from 'next/font/local';
const latin = localFont({ src: [{path:'./fonts/IBMPlexSans-Regular.woff2',weight:'400'},{path:'./fonts/IBMPlexSans-SemiBold.woff2',weight:'600'}], variable:'--font-latin', display:'swap', adjustFontFallback:false });
const arabic = localFont({ src: [{path:'./fonts/IBMPlexSansArabic-Regular.woff2',weight:'400'},{path:'./fonts/IBMPlexSansArabic-SemiBold.woff2',weight:'600'}], variable:'--font-arabic', display:'swap', adjustFontFallback:false });
export const metadata: Metadata = {
  title:APP_TITLE,description:'محادثة واحدة، بلغتين. Two languages. One conversation.',
  applicationName:APP_NAME_EN,appleWebApp:{capable:true,statusBarStyle:'default',title:APP_NAME_AR},
  icons:{icon:'/icon.svg',apple:'/icon-192.png'},robots:{index:false,follow:false},
};
export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover'};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ar" dir="rtl" className={`${latin.variable} ${arabic.variable}`}><body>{children}</body></html>;
}
