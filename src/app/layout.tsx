import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title:'ترجمك · Tarjimak',description:'محادثة واحدة، بلغتين. Two languages. One conversation.',
  applicationName:'Tarjimak',appleWebApp:{capable:true,statusBarStyle:'default',title:'ترجمك'},
  icons:{icon:'/icon.svg',apple:'/icon-192.png'},robots:{index:false,follow:false},
};
export const viewport: Viewport = {width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#08675e'};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
