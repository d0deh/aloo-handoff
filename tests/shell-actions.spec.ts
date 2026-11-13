import {test,expect} from './browser-fixtures';
import {installFixture,hold} from './conversation-fixture';

test('loss of signal during the first access check recovers without a reload',async({page})=>{
  let requests=0;
  await page.route('**/api/access',async route=>{
    requests++;
    if(requests===1)return; // Stay pending until the app's offline listener cancels it.
    await route.fulfill({json:{access:false,providers:{openai:false,gemini:true}}});
  });
  await page.goto('/');await expect.poll(()=>requests).toBe(1);
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await expect(page.getByRole('heading',{name:'غير متصل',exact:true})).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(page.getByRole('button',{name:'ابدأ المحادثة',exact:true})).toBeEnabled();
  expect(requests).toBe(2);
});

test('offline closes the install dialog and allows it to open again online',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Version/18.4 Mobile/15E148 Safari/604.1'}));
  await page.route('**/api/access',route=>route.fulfill({json:{access:false,providers:{openai:false,gemini:true}}}));
  await page.goto('/');const install=page.getByRole('button',{name:'تثبيت التطبيق',exact:true});
  await install.click();await expect(page.locator('dialog:modal')).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await expect(page.getByRole('heading',{name:'غير متصل',exact:true})).toBeVisible();
  await expect(page.locator('dialog:modal')).toHaveCount(0);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await install.click();await expect(page.locator('dialog:modal')).toBeVisible();
});

test('a native install prompt rejection cannot reopen a dialog after going offline',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(navigator,'userAgent',{configurable:true,value:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36'}));
  await page.route('**/api/access',route=>route.fulfill({json:{access:false,providers:{openai:false,gemini:true}}}));
  await page.goto('/');const install=page.getByRole('button',{name:'تثبيت التطبيق',exact:true});await expect(install).toBeVisible();
  await page.evaluate(()=>{
    const event=new Event('beforeinstallprompt',{cancelable:true});
    Object.assign(event,{prompt:()=>new Promise((_resolve,reject)=>Object.assign(window,{rejectInstall:()=>reject(Error('fixture rejection'))})),userChoice:Promise.resolve({outcome:'dismissed'})});
    window.dispatchEvent(event);
  });
  await install.click();await expect(page.getByRole('button',{name:'جارٍ الفتح…',exact:true})).toBeDisabled();
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('offline'));
    (window as unknown as {rejectInstall:()=>void}).rejectInstall();
  });
  await expect(page.getByRole('heading',{name:'غير متصل',exact:true})).toBeVisible();
  await expect(page.locator('dialog:modal')).toHaveCount(0);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(install).toBeEnabled();await expect(page.locator('dialog:modal')).toHaveCount(0);
});

test('a failed session still offers a fresh connection after going offline and back online',async({page})=>{
  const fixture=await installFixture(page);
  await page.addInitScript(()=>localStorage.setItem('alo.consent.v1','yes'));
  await page.goto('/');await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
  fixture.disconnect('en');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','error');
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await expect(page.getByRole('heading',{name:'غير متصل',exact:true})).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(page.locator('.conversation')).toBeVisible();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','error');expect(fixture.requests).toBe(1);
  await page.getByRole('button',{name:'إعادة الاتصال',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');expect(fixture.requests).toBe(2);
});

for(const locale of ['ar','en'] as const){
 test(`offline setup retry shows pending and recovers (${locale})`,async({page})=>{
  await page.addInitScript(locale=>{
   localStorage.setItem('alo.locale',locale);
   let attempts=0;
   Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{register:()=>{
    attempts++;
    if(attempts===1)return Promise.reject(new Error('fixture registration failure'));
    return new Promise(resolve=>Object.assign(window,{finishWorker:()=>resolve({})}));
   }}});
  },locale);
  await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}}));
  await page.goto('/');
  const notice=page.locator('.shell-notice');
  await expect(notice).toContainText(locale==='ar'?'تعذّر إعداد شاشة عدم الاتصال.':'Offline screen setup failed.');
  await notice.getByRole('button').click();
  await expect(notice).toContainText(locale==='ar'?'جارٍ إعداد شاشة عدم الاتصال…':'Preparing offline screen…');
  await expect(notice.getByRole('button')).toBeDisabled();
  await page.evaluate(()=>(window as unknown as {finishWorker:()=>void}).finishWorker());
  await expect(notice).toHaveCount(0);
 });
 test(`offline retry defers access until online and preserves the document (${locale})`,async({page})=>{
  await page.addInitScript(locale=>{
   localStorage.setItem('alo.locale',locale);
   Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>sessionStorage.getItem('fixture-online')==='yes'});
  },locale);
  let accessRequests=0;
  await page.route('**/api/access',route=>{accessRequests++;return route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}});});
  let fail=true;let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/manifest.webmanifest',async route=>{
   if(route.request().method()!=='HEAD'){await route.continue();return;}
   if(fail)await gate;
   await route.fulfill({status:fail?503:200,body:''});
  });
  await page.goto('/');
  await expect(page.getByRole('heading',{name:locale==='ar'?'غير متصل':'Offline',exact:true})).toBeVisible();
  await page.evaluate(()=>{document.documentElement.dataset.fixtureDocument='original';});
  expect(accessRequests).toBe(0);
  await expect(page.locator('.app-route')).toHaveAttribute('inert','');
  await page.getByRole('button',{name:locale==='ar'?'حاول مجددًا':'Try again',exact:true}).click();
  const pending=page.getByRole('button',{name:locale==='ar'?'جارٍ الاتصال…':'Connecting…',exact:true});
  await expect(pending).toBeDisabled();
  release();
  await expect(page.locator('main').getByRole('alert')).toHaveText(locale==='ar'?'لا يزال الاتصال غير متاح. حاول مجددًا.':'Still offline. Try again.');
  fail=false;
  await page.evaluate(()=>sessionStorage.setItem('fixture-online','yes'));
  await page.getByRole('button',{name:locale==='ar'?'حاول مجددًا':'Try again',exact:true}).click();
  await expect(page.locator('.home')).toBeVisible();
  await expect.poll(()=>accessRequests).toBe(1);
  await expect(page.locator('html')).toHaveAttribute('data-fixture-document','original');
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  expect(accessRequests).toBe(1);
 });

 test(`offline preserves a paused conversation and Resume alone mints again (${locale})`,async({page})=>{
  const fixture=await installFixture(page);
  await page.addInitScript(locale=>{
   localStorage.setItem('alo.locale',locale);localStorage.setItem('alo.consent.v1','yes');
   localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:'hold'}));
  },locale);
  let accessRequests=0;
  page.on('request',request=>{if(request.url().endsWith('/api/access')&&request.method()==='GET')accessRequests++;});
  await page.goto('/');
  await page.getByRole('button',{name:locale==='ar'?'ابدأ المحادثة':'Start conversation',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
  const initialAccessRequests=accessRequests;expect(initialAccessRequests).toBeGreaterThan(0);
  const title=await page.title();
  await hold(page,page.getByTestId('speaker-a').getByRole('button'));
  await expect.poll(()=>fixture.countTarget('en')).toBeGreaterThan(0);
  fixture.source('en','fixture source retained','ar');
  await expect(page.getByTestId('source-a')).toHaveText('fixture source retained');
  await page.evaluate(()=>{document.querySelector('.conversation')?.setAttribute('data-fixture-instance','original');window.dispatchEvent(new Event('offline'));});
  await page.keyboard.up('Space');
  await expect(page.getByRole('heading',{name:locale==='ar'?'غير متصل':'Offline',exact:true})).toBeVisible();
  await expect(page.locator('.conversation')).toHaveCount(1);
  await expect(page.locator('.conversation')).toBeHidden();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
  expect(await page.evaluate(()=>window.__aloFixtureAudio.microphones.every(stream=>stream.getTracks().every(track=>track.readyState==='ended')))).toBe(true);
  expect(fixture.requests).toBe(1);
  const packets=fixture.count();
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(page.locator('.conversation')).toBeVisible();
  await expect(page.locator('.conversation')).toHaveAttribute('data-fixture-instance','original');
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
  await expect(page.getByTestId('source-a')).toHaveText('fixture source retained');
  await expect(page).toHaveTitle(title);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content','noindex, nofollow');
  expect(fixture.requests).toBe(1);expect(fixture.count()).toBe(packets);expect(accessRequests).toBe(initialAccessRequests);
  await page.getByRole('button',{name:locale==='ar'?'متابعة':'Resume',exact:true}).click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
  expect(fixture.requests).toBe(2);expect(accessRequests).toBe(initialAccessRequests);
  await page.getByRole('button',{name:locale==='ar'?'إنهاء':'End',exact:true}).click();
 });

 for(const gate of ['access','consent'] as const)test(`offline closes the ${gate} modal without opening a session (${locale})`,async({page})=>{
  let sessions=0;
  await page.addInitScript(locale=>localStorage.setItem('alo.locale',locale),locale);
  await page.route('**/api/access',route=>route.fulfill({json:{access:gate==='consent',providers:{openai:true,gemini:true}}}));
  await page.route('**/api/session',route=>{sessions++;return route.abort();});
  await page.goto('/');
  await page.getByRole('button',{name:locale==='ar'?'ابدأ المحادثة':'Start conversation',exact:true}).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')));
  await expect(page.getByRole('heading',{name:locale==='ar'?'غير متصل':'Offline',exact:true})).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await expect(page.locator('.home')).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(sessions).toBe(0);
 });
}
