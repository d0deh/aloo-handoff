import {test,expect} from './browser-fixtures';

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
 test(`offline retry shows pending and failure before a successful reload (${locale})`,async({page})=>{
  await page.addInitScript(locale=>{
   localStorage.setItem('alo.locale',locale);
   Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>sessionStorage.getItem('fixture-online')==='yes'});
  },locale);
  await page.route('**/api/access',route=>route.fulfill({json:{access:true,providers:{openai:true,gemini:true}}}));
  let fail=true;let release!:()=>void;
  const gate=new Promise<void>(resolve=>{release=resolve;});
  await page.route('**/manifest.webmanifest',async route=>{
   if(route.request().method()!=='HEAD'){await route.continue();return;}
   if(fail)await gate;
   await route.fulfill({status:fail?503:200,body:''});
  });
  await page.goto('/');
  await expect(page.getByRole('heading',{name:locale==='ar'?'غير متصل':'Offline',exact:true})).toBeVisible();
  await page.getByRole('button',{name:locale==='ar'?'حاول مجددًا':'Try again',exact:true}).click();
  const pending=page.getByRole('button',{name:locale==='ar'?'جارٍ الاتصال…':'Connecting…',exact:true});
  await expect(pending).toBeDisabled();
  release();
  await expect(page.locator('main').getByRole('alert')).toHaveText(locale==='ar'?'لا يزال الاتصال غير متاح. حاول مجددًا.':'Still offline. Try again.');
  fail=false;
  await page.evaluate(()=>sessionStorage.setItem('fixture-online','yes'));
  await page.getByRole('button',{name:locale==='ar'?'حاول مجددًا':'Try again',exact:true}).click();
  await expect(page.locator('.home')).toBeVisible();
 });
}
