import {test,expect} from './browser-fixtures';

const selection={provider:'gemini',a:'ar',b:'en',mode:'auto'};
const metric={id:'previous-measurement',startedAt:'2026-11-12T00:00:00Z',provider:'gemini',languageA:'ar',languageB:'en',sourceLanguage:'ar',targetLanguage:'en',mode:'auto',firstSourceCaptionMs:50,firstTranslatedCaptionMs:100,firstAudioReceivedMs:150,playbackOnsetMs:200,endToAudioMs:300,audioSecondsSent:3.5,muted:false,outcome:'completed'};

test('preserves previous settings, locale, consent, install dismissal and measurements across the rename',async({page,blockedNetwork})=>{
 await page.addInitScript(({selection,metric})=>{
  if(!sessionStorage.getItem('fixture-migration-seeded')){
   sessionStorage.setItem('fixture-migration-seeded','yes');
   localStorage.setItem('tarjimak.settings.v2',JSON.stringify(selection));
   localStorage.setItem('tarjimak.settings',JSON.stringify({a:'en',b:'zh',mode:'hold'}));
   localStorage.setItem('tarjimak.locale','en');localStorage.setItem('tarjimak.consent.v1','yes');
   localStorage.setItem('tarjimak.install-dismissed','yes');localStorage.setItem('tarjimak.metrics.v1',JSON.stringify([metric]));
  }
  Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile Safari/604.1'});
 },{selection,metric});
 await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}}));
 await page.route('**/api/session',route=>route.fulfill({status:503,json:{error:'fixture_stop'}}));
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Alo',exact:true})).toBeVisible();
 await expect(page.getByLabel('Person A’s language')).toHaveAttribute('data-language','ar');await expect(page.getByLabel('Person B’s language')).toHaveAttribute('data-language','en');
 await expect(page.getByRole('button',{name:'Auto',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.getByRole('button',{name:'Install app',exact:true})).toHaveCount(0);
 const request=page.waitForRequest('**/api/session');await page.getByRole('button',{name:'Start conversation',exact:true}).click();await request;
 await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('alo.consent.v1'))).toBe('yes');
 await page.goto('/debug');
 await expect(page.getByRole('heading',{name:'Measurements',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Gemini',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.utterance-list > li')).toHaveCount(1);
 const stored=await page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])));
 expect(JSON.parse(stored['alo.settings.v2']!)).toEqual(selection);expect(JSON.parse(stored['alo.metrics.v1']!)).toEqual([metric]);
 for(const suffix of ['settings.v2','settings','locale','consent.v1','install-dismissed','metrics.v1']){
  expect(stored[`tarjimak.${suffix}`]).toBeUndefined();expect(stored[`alo.${suffix}.migrated`]).toBe('yes');
 }
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Export CSV',exact:true}).click();
 expect((await download).suggestedFilename()).toMatch(/^alo-\d{4}-\d{2}-\d{2}\.csv$/);
 await page.getByRole('button',{name:'Clear',exact:true}).click();
 await page.evaluate(metric=>localStorage.setItem('tarjimak.metrics.v1',JSON.stringify([metric])),metric);
 await page.reload();await expect(page.locator('.utterance-list > li')).toHaveCount(0);
 expect(await page.evaluate(()=>localStorage.getItem('alo.metrics.v1'))).toBeNull();
 expect(blockedNetwork).toEqual([]);
});

test('a direct debug visit migrates old measurements while existing Alo preferences win',async({page})=>{
 await page.addInitScript(({selection,metric})=>{
  localStorage.setItem('alo.settings.v2',JSON.stringify(selection));localStorage.setItem('alo.locale','en');
  localStorage.setItem('tarjimak.settings.v2',JSON.stringify({provider:'openai',a:'en',b:'zh',mode:'hold'}));
  localStorage.setItem('tarjimak.locale','ar');localStorage.setItem('tarjimak.metrics.v1',JSON.stringify([metric]));
 },{selection,metric});
 await page.goto('/debug');
 await expect(page.getByRole('heading',{name:'Measurements',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Gemini',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.utterance-list > li')).toHaveCount(1);
 expect(await page.evaluate(()=>localStorage.getItem('alo.locale'))).toBe('en');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('alo.settings.v2')!))).toEqual(selection);
 expect(await page.evaluate(()=>localStorage.getItem('tarjimak.settings.v2'))).toBeNull();
});
