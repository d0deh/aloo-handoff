import {expect,it} from 'vitest';
import {bilingualMetadata,localizedMetadata,pageCopy,isPublicPage,resolveSiteUrl,type PageName} from '../src/app/metadata-copy';
import robots from '../src/app/robots';
import sitemap from '../src/app/sitemap';
it('gives every page distinct Arabic and English titles/descriptions and private states noindex',()=>{
 for(const page of Object.keys(pageCopy) as PageName[]){
  const ar=localizedMetadata(page,'ar'),en=localizedMetadata(page,'en');
  expect(ar.title).toContain('ألوو');expect(en.title).toContain('Aloo');expect(ar.description).not.toEqual(en.description);
  expect(bilingualMetadata(page).description).toContain(ar.description);expect(bilingualMetadata(page).description).toContain(en.description);
  expect(bilingualMetadata(page).robots.index).toBe(isPublicPage(page));
 }
 for(const page of ['debug','settings','access','conversation','offline','browser','missing','error'] as const)expect(bilingualMetadata(page).robots.index).toBe(false);
});
it('publishes only Home, privacy and terms in the sitemap and excludes private endpoints',()=>{
 expect(sitemap().map(item=>new URL(item.url).pathname)).toEqual(['/','/privacy','/terms']);
 expect(robots().rules).toMatchObject({disallow:['/api/','/debug','/settings','/offline.html']});
});
it('keeps metadata on the configured existing production domain without inventing a renamed host',()=>{
 expect(resolveSiteUrl({})).toBe('http://localhost:3000');
 expect(resolveSiteUrl({VERCEL_PROJECT_PRODUCTION_URL:'existing.example',VERCEL_URL:'preview.example'})).toBe('https://existing.example');
 expect(resolveSiteUrl({VERCEL_URL:'preview.example'})).toBe('https://preview.example');
 expect(resolveSiteUrl({SITE_URL:'https://custom.example/',VERCEL_PROJECT_PRODUCTION_URL:'existing.example'})).toBe('https://custom.example');
 expect(()=>resolveSiteUrl({SITE_URL:'javascript:alert(1)'})).toThrow('invalid_site_url');
 expect(()=>resolveSiteUrl({SITE_URL:'https://name:secret@example.com'})).toThrow('invalid_site_url');
});
