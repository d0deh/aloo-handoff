import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest { return {
  name:'ترجمك · Tarjimak',short_name:'Tarjimak',description:'Two languages. One conversation.',
  start_url:'/',scope:'/',display:'standalone',background_color:'#ffffff',theme_color:'#08675e',lang:'ar',dir:'rtl',
  icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},{src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}],
}; }
