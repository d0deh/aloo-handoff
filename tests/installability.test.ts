import {readFile} from 'node:fs/promises';
import {expect,it} from 'vitest';
import sharp from 'sharp';
import manifest from '../src/app/manifest';
import {APP_NAME_AR,APP_NAME_EN} from '../src/core/settings';
import {theme} from '../src/server/theme';
import {readPalette} from '../scripts/build-icons.mjs';

it('provides the manifest fields and separate any/maskable icons required for installation',()=>{
  const value=manifest();
  expect(value).toMatchObject({id:'/',name:APP_NAME_AR,short_name:APP_NAME_EN,start_url:'/',scope:'/',display:'standalone',orientation:'portrait',lang:'ar',dir:'rtl',theme_color:theme.paper,background_color:theme.paper});
  expect(value.icons).toEqual(expect.arrayContaining([
    {src:'/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
    {src:'/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
    {src:'/icon-maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'},
  ]));
});
it('exports correctly sized PNGs, keeps maskable artwork inside its safe circle and uses an opaque background',async()=>{
  for(const [file,width,height] of [['icon-192.png',192,192],['icon-512.png',512,512],['icon-maskable-512.png',512,512],['apple-touch-icon.png',180,180],['opengraph.png',1200,630]] as const){
    const metadata=await sharp(`public/${file}`).metadata();expect(metadata).toMatchObject({width,height,format:'png'});
  }
  const {data,info}=await sharp('public/icon-maskable-512.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const background=[parseInt(theme.primary.slice(1,3),16),parseInt(theme.primary.slice(3,5),16),parseInt(theme.primary.slice(5,7),16)];
  let artwork=0;
  for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
    const offset=(y*info.width+x)*4;expect(data[offset+3]).toBe(255);
    if(background.some((color,index)=>Math.abs(data[offset+index]-color)>2)){
      artwork++;expect(Math.hypot(x-256,y-256)).toBeLessThanOrEqual(512*.4);
    }
  }
  expect(artwork).toBeGreaterThan(10000);
});
it('keeps generated colors tied to CSS tokens and ships text-free SVG plus a real favicon',async()=>{
  expect(theme).toEqual(readPalette(await readFile('src/app/globals.css','utf8')));
  const svg=await readFile('public/icon.svg','utf8');expect(svg).not.toMatch(/<text|<image|gradient/i);
  for(const match of svg.matchAll(/#[a-fA-F0-9]{6}/g))expect(Object.values(theme)).toContain(match[0]);
  const ico=await readFile('public/favicon.ico');expect(ico.readUInt16LE(0)).toBe(0);expect(ico.readUInt16LE(2)).toBe(1);expect(ico.readUInt16LE(4)).toBe(2);
  expect(ico[6]).toBe(16);expect(ico[22]).toBe(32);
});
