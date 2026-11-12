import type { Metadata, Viewport } from 'next';
import { APP_NAME_AR, APP_NAME_EN } from '@/core/settings';
import './globals.css';
import { bilingualMetadata,siteUrl } from './metadata-copy';
import { AppShell } from './app-shell';
import { theme } from '@/server/theme';
import localFont from 'next/font/local';
const latin = localFont({ src: [{path:'./fonts/IBMPlexSans-Regular.woff2',weight:'400'},{path:'./fonts/IBMPlexSans-SemiBold.woff2',weight:'600'}], variable:'--font-latin', display:'swap', adjustFontFallback:false });
const arabic = localFont({ src: [{path:'./fonts/IBMPlexSansArabic-Regular.woff2',weight:'400'},{path:'./fonts/IBMPlexSansArabic-SemiBold.woff2',weight:'600'}], variable:'--font-arabic', display:'swap', adjustFontFallback:false });
export const metadata: Metadata = {
  ...bilingualMetadata('home'),metadataBase:new URL(siteUrl),openGraph:{title:bilingualMetadata('home').title,description:bilingualMetadata('home').description,type:'website',locale:'ar_SA',alternateLocale:['en_US'],images:[{url:'/opengraph.png',width:1200,height:630,alt:APP_NAME_EN}]},
  applicationName:APP_NAME_EN,appleWebApp:{capable:true,statusBarStyle:'default',title:APP_NAME_AR},
  icons:{icon:[{url:'/icon.svg',type:'image/svg+xml'},{url:'/favicon.ico',sizes:'16x16 32x32'}],apple:{url:'/apple-touch-icon.png',sizes:'180x180',type:'image/png'}},
};
export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover',themeColor:theme.paper,colorScheme:'light'};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ar" dir="rtl" className={`${latin.variable} ${arabic.variable}`}><body><AppShell>{children}</AppShell></body></html>;
}
