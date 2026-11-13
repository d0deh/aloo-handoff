import {expect,test,type Page} from './browser-fixtures';

async function phoneHome(page:Page,locale:'ar'|'en',android=false){
  await page.addInitScript(({locale,android})=>{
    localStorage.setItem('alo.locale',locale);
    Object.defineProperty(navigator,'userAgent',{configurable:true,value:android?'Mozilla/5.0 Android Chrome/140 Mobile':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile Safari/604.1'});
  },{locale,android});
  await page.route('**/api/access',route=>route.request().method()==='GET'?route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}}):route.abort('blockedbyclient'));
  await page.goto('/');
  await expect(page.getByRole('button',{name:locale==='ar'?'ابدأ المحادثة':'Start conversation',exact:true})).toBeEnabled();
}

for(const locale of ['ar','en'] as const)for(const viewport of [{width:375,height:812},{width:320,height:568},{width:844,height:390}]){
  test(`install instructions are bounded, focused and escapable ${locale} ${viewport.width}`,async({page,blockedNetwork},testInfo)=>{
    await page.setViewportSize(viewport);await phoneHome(page,locale);
    const install=page.getByRole('button',{name:locale==='ar'?'تثبيت التطبيق':'Install app',exact:true});
    const originalHeight=await page.locator('body').evaluate(element=>element.scrollHeight);
    await install.click();
    const dialog=page.getByRole('dialog',{name:locale==='ar'?'أضف إلى الشاشة الرئيسية':'Add to Home Screen',exact:true});
    const heading=dialog.getByRole('heading',{level:2});
    await expect(dialog).toBeVisible();await expect(heading).toBeFocused();
    await dialog.evaluate(async element=>{await Promise.all(element.getAnimations({subtree:true}).map(animation=>animation.finished.catch(()=>{})));});
    expect(await dialog.evaluate(element=>element.matches(':modal'))).toBe(true);
    expect(await page.locator('body').evaluate(element=>element.scrollHeight)).toBe(originalHeight);
    const bounds=await dialog.boundingBox();expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x+bounds!.width).toBeLessThanOrEqual(viewport.width);expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(viewport.height);
    const close=dialog.getByRole('button',{name:locale==='ar'?'إغلاق':'Close',exact:true});
    const closeBounds=await close.boundingBox();expect(Math.round(closeBounds!.width*100)/100).toBeGreaterThanOrEqual(48);expect(Math.round(closeBounds!.height*100)/100).toBeGreaterThanOrEqual(48);
    await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:testInfo.outputPath('install.png'),animations:'disabled'});
    // Native dialogs can move focus to browser chrome between cycles. The page
    // must never put focus on its inert Home controls, even through focus().
    await page.locator('.home-content .start-button').evaluate((button:HTMLButtonElement)=>button.focus());
    await expect(heading).toBeFocused();
    for(const key of ['Tab','Shift+Tab'])for(let i=0;i<6;i++){
      await page.keyboard.press(key);
      const location=await dialog.evaluate(element=>element.contains(document.activeElement)?'dialog':document.activeElement===document.body&&!document.hasFocus()?'browser-chrome':'outside-dialog');
      expect(location).not.toBe('outside-dialog');
    }
    await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(install).toBeFocused();
    expect(await page.evaluate(()=>localStorage.getItem('alo.install-dismissed'))).toBeNull();
    await install.click();await expect(dialog).toBeVisible();await close.click();await expect(dialog).toHaveCount(0);await expect(install).toBeFocused();
    await install.click();await dialog.getByRole('button',{name:locale==='ar'?'ليس الآن':'Not now',exact:true}).click();
    await expect(dialog).toHaveCount(0);await expect(install).toHaveCount(0);
    await expect(page.getByRole('button',{name:locale==='ar'?'ابدأ المحادثة':'Start conversation',exact:true})).toBeFocused();
    expect(await page.evaluate(()=>localStorage.getItem('alo.install-dismissed'))).toBe('yes');
    await page.reload();await expect(install).toHaveCount(0);expect(blockedNetwork).toEqual([]);
  });
}

test('install dismissal restores a stable Home control when Start is unavailable',async({page})=>{
  await phoneHome(page,'en');
  await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:false}}}));
  await page.reload();await expect(page.getByRole('button',{name:'Start conversation',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Install app',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Not now',exact:true}).click();
  await expect(page.getByRole('button',{name:'العربية',exact:true})).toBeFocused();
});

test('Android keeps the native prompt in the tap and opens localized instructions if it rejects',async({page,blockedNetwork})=>{
  await phoneHome(page,'ar',true);
  await page.evaluate(()=>{
    const event=new Event('beforeinstallprompt',{cancelable:true});
    Object.assign(event,{prompt:()=>{document.body.dataset.installActivation=String(navigator.userActivation.isActive);throw Error('fixture prompt failure');},userChoice:Promise.resolve({outcome:'dismissed'})});
    window.dispatchEvent(event);
  });
  await page.getByRole('button',{name:'تثبيت التطبيق',exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-install-activation','true');
  const dialog=page.getByRole('dialog',{name:'أضف إلى الشاشة الرئيسية',exact:true});
  await expect(dialog.getByRole('heading')).toBeFocused();
  await expect(dialog.getByRole('alert')).toHaveText('تعذّر فتح نافذة التثبيت. استخدم قائمة المتصفح.');
  await expect(dialog).toContainText('Chrome');
  await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'تثبيت التطبيق',exact:true})).toBeFocused();
  await page.getByRole('button',{name:'تثبيت التطبيق',exact:true}).click();await expect(dialog.getByRole('alert')).toHaveCount(0);
  await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
  await expect(dialog).toHaveCount(0);await expect(page.locator('.install-control')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'ابدأ المحادثة',exact:true})).toBeFocused();expect(blockedNetwork).toEqual([]);
});

test('Android native accepted/dismissed prompts remain one-shot and return focus after removing the trigger',async({page})=>{
  await phoneHome(page,'en',true);
  for(const outcome of ['accepted','dismissed'] as const){
    if(outcome==='dismissed')await page.reload();
    await expect(page.getByRole('button',{name:'Install app',exact:true})).toBeVisible();
    await page.evaluate(outcome=>{
      const event=new Event('beforeinstallprompt',{cancelable:true});
      Object.assign(event,{prompt:async()=>{document.body.dataset.installCalls=String(Number(document.body.dataset.installCalls??0)+1);},userChoice:Promise.resolve({outcome})});window.dispatchEvent(event);
    },outcome);
    await page.getByRole('button',{name:'Install app',exact:true}).click();
    await expect(page.locator('body')).toHaveAttribute('data-install-calls','1');
    await expect(page.getByRole('dialog')).toHaveCount(0);await expect(page.locator('.install-control')).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Start conversation',exact:true})).toBeFocused();
    expect(await page.evaluate(()=>localStorage.getItem('alo.install-dismissed'))).toBe(outcome==='dismissed'?'yes':null);
  }
});
