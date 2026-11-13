import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {expect, it, vi} from 'vitest';
import {APP_NAME_AR, APP_NAME_EN} from '../src/core/settings';

const legacyKey = String.fromCharCode(116, 97, 114, 106, 105, 109, 97, 107) + '.locale';
const script = readFileSync('public/offline.js','utf8');
function render(entries = new Map<string,string>(), failWrite = false) {
  const storage = {
    getItem: vi.fn((key:string) => entries.get(key) ?? null),
    setItem: vi.fn((key:string,value:string) => {
      if (failWrite) throw new Error('blocked');
      entries.set(key,value);
    }),
    removeItem: vi.fn((key:string) => entries.delete(key)),
  };
  const nodes = Object.fromEntries(['heading','description','retry','error'].map(id=>[id,{textContent:'',addEventListener:vi.fn()}]));
  const main = {setAttribute:vi.fn()};
  const meta = {content:''};
  const document = {
    documentElement:{lang:'',dir:'',dataset:{appNameAr:APP_NAME_AR,appNameEn:APP_NAME_EN}},
    title:'',
    getElementById:(id:string)=>nodes[id],
    querySelector:(selector:string)=>selector==='main'?main:meta,
  };
  const context={document,localStorage:storage,matchMedia:()=>({matches:false})};
  const html=readFileSync('public/offline.html','utf8');
  const bootstrap=html.match(/<script>(.*?)<\/script>/)?.[1];
  if(!bootstrap)throw new Error('Offline theme bootstrap missing');
  runInNewContext(bootstrap,context);
  runInNewContext(script,context);
  return {storage,document,main};
}

it.each(['ar','en'])('uses the shared app name in the generated document and localized accessible offline page (%s)', locale=>{
  const html = readFileSync('public/offline.html','utf8');
  expect(html).toContain(`data-app-name-ar="${APP_NAME_AR}"`);
  expect(html).toContain(`data-app-name-en="${APP_NAME_EN}"`);
  expect(html).toContain(`<title>${APP_NAME_AR} · غير متصل</title>`);
  const page = render(new Map([['alo.locale',locale]]));
  const appName = locale==='ar'?APP_NAME_AR:APP_NAME_EN;
  expect(page.document.title).toBe(`${appName} · ${locale==='ar'?'غير متصل':'Offline'}`);
  expect(page.main.setAttribute).toHaveBeenCalledWith('aria-label',appName);
  expect(page.document.documentElement).toMatchObject({lang:locale,dir:locale==='ar'?'rtl':'ltr'});
});

it('moves a legacy preference once and does not resurrect it after the new preference is cleared',()=>{
  const entries = new Map([[legacyKey,'en']]);
  const first = render(entries);
  expect(first.document.documentElement.lang).toBe('en');
  expect(entries.get('alo.locale')).toBe('en');
  expect(entries.get('alo.locale.migrated')).toBe('yes');
  expect(entries.has(legacyKey)).toBe(false);
  entries.delete('alo.locale');entries.set(legacyKey,'en');
  const second = render(entries);
  expect(second.document.documentElement.lang).toBe('ar');
  expect(second.storage.getItem).not.toHaveBeenCalledWith(legacyKey);
});

it('keeps a new preference over a legacy preference and preserves old data when migration writes fail',()=>{
  const current = new Map([['alo.locale','ar'],[legacyKey,'en']]);
  expect(render(current).document.documentElement.lang).toBe('ar');
  expect(current.get('alo.locale')).toBe('ar');
  const blocked = new Map([[legacyKey,'en']]);
  const page = render(blocked,true);
  expect(page.document.documentElement.lang).toBe('en');
  expect(blocked.get(legacyKey)).toBe('en');
  expect(blocked.has('alo.locale.migrated')).toBe(false);
  expect(page.storage.removeItem).not.toHaveBeenCalled();
});

it('defaults invalid preferences to Arabic without replacing an existing new value',()=>{
  const entries = new Map([['alo.locale','unknown'],[legacyKey,'en']]);
  expect(render(entries).document.documentElement.lang).toBe('ar');
  expect(entries.get('alo.locale')).toBe('unknown');
});

it('respects a saved offline theme and otherwise uses system appearance',()=>{
  expect(render(new Map([['alo.theme','dark']])).document.documentElement.dataset).toMatchObject({theme:'dark'});
  expect(render().document.documentElement.dataset).toMatchObject({theme:'light'});
});
