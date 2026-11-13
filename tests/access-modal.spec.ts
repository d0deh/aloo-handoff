import {test,expect,type Page,type Locator} from './browser-fixtures';
test.use({serviceWorkers:'allow'});

async function modalBoundary(page:Page,dialog:Locator){
  expect(await dialog.evaluate(element=>element.matches(':modal'))).toBe(true);
  await page.locator('.home-content .start-button').evaluate((button:HTMLButtonElement)=>button.focus());
  expect(await dialog.evaluate(element=>element.contains(document.activeElement))).toBe(true);
  for(const key of ['Tab','Shift+Tab'])for(let i=0;i<8;i++){
    await page.keyboard.press(key);
    expect(await dialog.evaluate(element=>element.contains(document.activeElement)||(document.activeElement===document.body&&!document.hasFocus()))).toBe(true);
  }
}

for(const locale of ['ar','en'] as const){
  const ar=locale==='ar';const startName=ar?'ابدأ المحادثة':'Start conversation';
  const accessTitle=ar?'دخول المختبرين':'Tester access';const fieldName=ar?'رمز الدخول':'Passcode';
  const backName=ar?'رجوع':'Go back';const consentTitle=ar?'قبل أن تبدأ':'Before you start';
  const agreeName=ar?'أوافق وأبدأ':'Agree and start';
  test(`signed-out first load is200 with a clean console and a labeled modal (${locale})`,async({page,blockedNetwork})=>{
    await page.addInitScript(locale=>localStorage.setItem('alo.locale',locale),locale);
    const errors:string[]=[];page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});page.on('pageerror',()=>errors.push('pageerror'));
    const status=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/access'&&response.request().method()==='GET');
    await page.goto('/');const response=await status;expect(response.status()).toBe(200);expect((await response.json()).access).toBe(false);
    const start=page.getByRole('button',{name:startName,exact:true});await start.click();
    const dialog=page.getByRole('dialog',{name:accessTitle,exact:true});const input=dialog.getByLabel(fieldName,{exact:true});
    await expect(input).toBeFocused();expect(await input.evaluate((field:HTMLInputElement)=>field.labels?.length)).toBe(1);
    expect(await input.evaluate((field:HTMLInputElement)=>field.labels?.[0].htmlFor===field.id&&!!field.id)).toBe(true);
    await modalBoundary(page,dialog);await input.focus();await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(start).toBeFocused();
    await start.click();await dialog.getByRole('button',{name:backName,exact:true}).click();await expect(dialog).toHaveCount(0);await expect(start).toBeFocused();
    expect(errors).toEqual([]);expect(blockedNetwork).toEqual([]);
  });
  test(`access transitions to modal consent and returns to its original Start control (${locale})`,async({page,blockedNetwork})=>{
    await page.addInitScript(locale=>localStorage.setItem('alo.locale',locale),locale);
    await page.route('**/api/access',route=>route.fulfill({json:route.request().method()==='GET'?{access:false,providers:{openai:true,gemini:true}}:{access:true}}));
    await page.goto('/');const start=page.getByRole('button',{name:startName,exact:true});await start.click();
    await page.getByLabel(fieldName,{exact:true}).fill('fixture-only');await page.getByRole('button',{name:ar?'دخول':'Continue',exact:true}).click();
    const dialog=page.getByRole('dialog',{name:consentTitle,exact:true});const agree=dialog.getByRole('button',{name:agreeName,exact:true});
    await expect(agree).toBeFocused();await expect(page.getByRole('dialog')).toHaveCount(1);await modalBoundary(page,dialog);
    await dialog.getByRole('button',{name:backName,exact:true}).click();await expect(dialog).toHaveCount(0);await expect(start).toBeFocused();
    await start.click();await expect(agree).toBeFocused();await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(start).toBeFocused();
    expect(await page.evaluate(()=>localStorage.getItem('alo.consent'))).toBeNull();expect(blockedNetwork).toEqual([]);
  });
  for(const escape of [false,true])test(`pending passcode ${escape?'Escape':'Back'} cancels and ignores a late success (${locale})`,async({page,blockedNetwork})=>{
    await page.addInitScript(locale=>{
      localStorage.setItem('alo.locale',locale);
      const original=window.fetch.bind(window);
      window.fetch=(input,init)=>{
        if(String(input)==='/api/access'&&init?.method==='POST')return new Promise<Response>(resolve=>{
          init.signal?.addEventListener('abort',()=>document.body.dataset.accessAborted='yes');
          Object.assign(window,{finishAccess:()=>resolve(new Response(JSON.stringify({access:true}),{status:200,headers:{'Content-Type':'application/json'}}))});
        });
        return original(input,init);
      };
    },locale);
    await page.route('**/api/access',route=>route.fulfill({json:{access:false,providers:{openai:true,gemini:true}}}));
    await page.goto('/');const start=page.getByRole('button',{name:startName,exact:true});await start.click();
    await page.getByLabel(fieldName,{exact:true}).fill('fixture-only');await page.getByRole('button',{name:ar?'دخول':'Continue',exact:true}).click();
    await expect(page.getByRole('button',{name:ar?'جارٍ التحقق…':'Checking…',exact:true})).toBeDisabled();
    if(escape)await page.keyboard.press('Escape');else await page.getByRole('button',{name:backName,exact:true}).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);await expect(start).toBeFocused();await expect(page.locator('body')).toHaveAttribute('data-access-aborted','yes');
    await page.evaluate(()=>(window as unknown as {finishAccess:()=>void}).finishAccess());
    await expect(page.getByRole('dialog')).toHaveCount(0);await expect(start).toBeFocused();
    await start.click();await expect(page.getByRole('dialog',{name:accessTitle,exact:true})).toBeVisible();await expect(page.getByLabel(fieldName,{exact:true})).toHaveValue('');
    expect(blockedNetwork).toEqual([]);
  });
}
