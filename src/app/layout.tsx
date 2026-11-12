import type { Metadata, Viewport } from 'next';
import { APP_NAME_AR, APP_NAME_EN, APP_TITLE } from '@/core/settings';
import './globals.css';
import { AppShell } from './app-shell';
import { theme } from '@/server/theme';
import localFont from 'next/font/local';
const latin = localFont({ src: [{path:'./fonts/IBMPlexSans-Regular.woff2',weight:'400'},{path:'./fonts/IBMPlexSans-SemiBold.woff2',weight:'600'}], variable:'--font-latin', display:'swap', adjustFontFallback:false });
const arabic = localFont({ src: [{path:'./fonts/IBMPlexSansArabic-Regular.woff2',weight:'400'},{path:'./fonts/IBMPlexSansArabic-SemiBold.woff2',weight:'600'}], variable:'--font-arabic', display:'swap', adjustFontFallback:false });
export const metadata: Metadata = {
  title:APP_TITLE,description:'محادثة واحدة، بلغتين. Two languages. One conversation.',
  applicationName:APP_NAME_EN,appleWebApp:{capable:true,statusBarStyle:'default',title:APP_NAME_AR},
  icons:{icon:[{url:'/icon.svg',type:'image/svg+xml'},{url:'/favicon.ico',sizes:'16x16 32x32'}],apple:{url:'/apple-touch-icon.png',sizes:'180x180',type:'image/png'}},robots:{index:false,follow:false},
};
export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover',themeColor:theme.paper,colorScheme:'light'};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ar" dir="rtl" className={`${latin.variable} ${arabic.variable}`}><body><AppShell>{children}</AppShell></body></html>;
}
