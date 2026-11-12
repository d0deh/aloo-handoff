import type { MetadataRoute } from 'next';
import { APP_NAME_AR, APP_NAME_EN } from '../core/settings';
import { theme } from '../server/theme';
export default function manifest(): MetadataRoute.Manifest { return {
  id:'/',name:APP_NAME_AR,short_name:APP_NAME_EN,description:'ترجمة صوتية بين شخصين. Two-way voice translation.',
  start_url:'/',scope:'/',display:'standalone',orientation:'portrait',lang:'ar',dir:'rtl',
  theme_color:theme.paper,background_color:theme.paper,
  icons:[
    {src:'/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
    {src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
    {src:'/icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'},
  ],
}; }
