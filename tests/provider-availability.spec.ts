import {test,expect} from './browser-fixtures';

for(const locale of ['ar','en'] as const)for(const provider of ['gemini','openai'] as const){
 test(`Home explains unavailable ${provider} before Start (${locale}) and keeps the saved choice`,async({page,blockedNetwork})=>{
  await page.addInitScript(({locale,provider})=>{
   localStorage.setItem('alo.locale',locale);
   if(provider==='openai')localStorage.setItem('alo.settings.v2',JSON.stringify({provider,a:'en',b:'zh',mode:'hold'}));
   navigator.mediaDevices.getUserMedia=async()=>{sessionStorage.setItem('unexpected-microphone','yes');throw new Error('Unavailable provider must not request microphone');};
  },{locale,provider});
  const providers={openai:provider!=='openai',gemini:provider!=='gemini','gpt-live':true};
  await page.route('**/api/access',route=>route.fulfill({json:{access:false,providers}}));
  let mints=0;page.on('request',request=>{if(new URL(request.url()).pathname==='/api/session')mints++;});
  await page.goto('/');
  const name=provider==='gemini'?'Gemini':'GPT';
  const notice=page.locator('#provider-unavailable');
  await expect(notice).toContainText(locale==='ar'?`خدمة ${name} غير مهيأة لهذا التطبيق.`:`${name} is not configured for this app.`);
  const start=page.getByRole('button',{name:locale==='ar'?'ابدأ المحادثة':'Start conversation',exact:true});
  await expect(start).toBeDisabled();await expect(start).toHaveAttribute('aria-describedby','provider-unavailable');
  await expect(page.locator('.language-tile').first()).toHaveAttribute('data-language',provider==='gemini'?'ar':'en');
  await page.reload();await expect(notice).toBeVisible();await expect(start).toBeDisabled();
  const recovery=notice.getByRole('link');
  expect((await recovery.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await recovery.click();
  await expect(page.getByRole('button',{name,exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:provider==='gemini'?'GPT Voice':'Gemini',exact:true}).click();
  await page.getByRole('link',{name:locale==='ar'?'الرئيسية':'Home',exact:true}).click();
  await expect(notice).toHaveCount(0);await expect(start).toBeEnabled();
  await start.click();await expect(page.getByRole('heading',{name:locale==='ar'?'دخول المختبرين':'Tester access',exact:true})).toBeVisible();
  expect(mints).toBe(0);expect(await page.evaluate(()=>sessionStorage.getItem('unexpected-microphone'))).toBeNull();expect(blockedNetwork).toEqual([]);
 });
}

test('Home blocks Start if provider availability is missing or malformed',async({page,blockedNetwork})=>{
 await page.addInitScript(()=>localStorage.setItem('alo.locale','en'));
 let providers:unknown=undefined;
 await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers}}));
 for(const value of [undefined,{openai:true,gemini:'yes'}]){
  providers=value;await page.goto('/');
  await expect(page.locator('.home-error')).toBeVisible();
  await expect(page.getByRole('button',{name:'Start conversation',exact:true})).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);
 }
 expect(blockedNetwork).toEqual([]);
});

test('GPT-Live is disabled without a key and requires its own consent when available', async ({page,blockedNetwork}) => {
 let available = false;
 await page.addInitScript(() => { localStorage.setItem('alo.locale','en'); localStorage.setItem('alo.consent.v1','yes'); });
 await page.route('**/api/access', route => route.fulfill({json:{access:true,providers:{openai:available,gemini:true,'gpt-live':available}}}));
 await page.goto('/settings');
 await expect(page.getByRole('button',{name:'GPT Voice'})).toBeDisabled();
 available = true; await page.reload();
 const choice = page.getByRole('button',{name:'GPT Voice'});
 await expect(choice).toBeEnabled(); await choice.click();
 await page.getByRole('link',{name:'Home',exact:true}).click();
 await page.getByRole('button',{name:'Start conversation',exact:true}).click();
 const consent = page.getByRole('dialog',{name:'Before you start'});
 await expect(consent).toContainText('OpenAI'); await expect(consent).toContainText('30 days');
 expect(blockedNetwork).toEqual([]);
});

test('GPT-Live daily refusal tells both participants to try tomorrow',async({page,blockedNetwork})=>{
 await page.addInitScript(()=>{
  localStorage.setItem('alo.locale','en');
  localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gpt-live',a:'en',b:'ar',mode:'auto'}));
  localStorage.setItem('alo.gpt-live-consent.v1','yes');
 });
 await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:true,'gpt-live':true}}}));
 await page.route('**/api/gpt-live',route=>route.fulfill({status:429,json:{error:'daily_budget_exhausted'}}));
 await page.goto('/');
 await expect(page.locator('.language-tile[data-side="a"]')).toHaveAttribute('data-language','en');
 await page.getByRole('button',{name:'Start conversation',exact:true}).click();
 await expect(page.locator('[data-message-side="a"]')).toContainText('Try tomorrow');
 await expect(page.locator('[data-message-side="b"]')).toContainText('حاول غدًا');
 expect(blockedNetwork).toEqual([]);
});

for (const provider of ['gemini','gpt-live'] as const) {
  test(`a tester whose access expires can sign back in from ${provider}`, async ({page}) => {
    await page.addInitScript(provider => {
      localStorage.setItem('alo.locale', 'en');
      localStorage.setItem('alo.settings.v2', JSON.stringify({provider, a:'en', b:'ar', mode:'hold'}));
      localStorage.setItem(provider === 'gemini' ? 'alo.consent.v1' : 'alo.gpt-live-consent.v1', 'yes');
    }, provider);
    await page.route('**/api/access', route => route.fulfill({json:{access:true, providers:{openai:true, gemini:true, 'gpt-live':true}}}));
    let attempts = 0;
    await page.route(provider === 'gemini' ? '**/api/session' : '**/api/gpt-live', route => {
      attempts++;
      return route.fulfill({status:401, json:{error:'tester_access_required'}});
    });
    await page.goto('/');
    const start = page.getByRole('button', {name:'Start conversation', exact:true});
    await start.click();
    await page.getByRole('button', {name:'Home', exact:true}).click();
    await start.click();
    await expect(page.getByRole('heading', {name:'Tester access'})).toBeVisible();
    expect(attempts).toBe(1);
  });
}
