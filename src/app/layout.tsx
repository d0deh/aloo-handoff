import type { Metadata, Viewport } from 'next';
import { APP_NAME_AR, APP_NAME_EN, APP_TITLE } from '@/core/settings';
import './globals.css';
export const metadata: Metadata = {
  title:APP_TITLE,description:'محادثة واحدة، بلغتين. Two languages. One conversation.',
  applicationName:APP_NAME_EN,appleWebApp:{capable:true,statusBarStyle:'default',title:APP_NAME_AR},
  icons:{icon:'/icon.svg',apple:'/icon-192.png'},robots:{index:false,follow:false},
};
export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#08675e'};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
