import {test,expect} from './browser-fixtures';
import {installFixture,startEnglish,hold} from './conversation-fixture';

test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));});

test('first turn invites each participant and retains a quieter processing notice',async({page})=>{
  await installFixture(page);
  await startEnglish(page);
  for(const side of ['a','b']){
    const panel=page.getByTestId(`speaker-${side}`);
    await expect(panel.locator('.first-turn-prompt')).toBeVisible();
    await expect(panel.locator('.processing-notice')).toContainText('Google Gemini');
    const sizes=await panel.evaluate(element=>({prompt:parseFloat(getComputedStyle(element.querySelector('.first-turn-prompt')!).fontSize),notice:parseFloat(getComputedStyle(element.querySelector('.processing-notice')!).fontSize)}));
    expect(sizes.prompt).toBeGreaterThan(sizes.notice);
  }
  await page.screenshot({path:'test-results/fix-first-run.png',animations:'disabled'});
  await hold(page,page.getByTestId('speaker-a').locator('button'));
  await expect(page.locator('.first-turn-prompt')).toHaveCount(0);
  await page.keyboard.up('Space');
});

test('session limit displays the remaining server wait and counts down in both panel languages',async({page})=>{
  await installFixture(page);
  await page.route('**/api/session',route=>route.fulfill({status:429,headers:{'Retry-After':'7'},json:{error:'rate_limited'}}));
  await page.goto('/');await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();
  await page.getByRole('button',{name:'أوافق وأبدأ',exact:true}).click();
  await expect(page.locator('.retry-countdown')).toHaveCount(2);
  await expect(page.locator('.first-turn-prompt')).toHaveCount(0);
  await expect(page.locator('[lang=en] > .retry-countdown')).toContainText('00:0');
  await expect(page.locator('[lang=ar] > .retry-countdown')).toContainText('حاول بعد');
  await expect(page.locator('.retry-countdown')).toHaveCount(0,{timeout:10000});
  await expect(page.getByRole('button',{name:'الرئيسية',exact:true})).toBeEnabled();
});

for(const locale of ['ar','en'] as const)test(`landscape access and consent keep every action visible (${locale})`,async({page})=>{
  await page.setViewportSize({width:844,height:390});
  await installFixture(page);
  await page.route('**/api/access',route=>route.fulfill({json:{access:route.request().method()==='POST',providers:{openai:true,gemini:true}}}));
  await page.addInitScript(locale=>localStorage.setItem('alo.locale',locale),locale);
  await page.goto('/');
  await page.locator('.home-start').click();
  const dialog=page.getByRole('dialog');
  for(const state of ['access','consent']){
    await expect(dialog).toHaveAttribute('data-screen',state);
    await dialog.evaluate(async element=>{await document.fonts.ready;await Promise.allSettled(element.getAnimations({subtree:true}).map(animation=>animation.finished));});
    const bounds=await dialog.evaluate(element=>{
      const box=element.getBoundingClientRect();
      return {overflow:element.scrollHeight-element.clientHeight,actions:Array.from(element.querySelectorAll('button')).map(button=>{const b=button.getBoundingClientRect();return b.top>=box.top&&b.bottom<=box.bottom;})};
    });
    expect(bounds.overflow).toBeLessThanOrEqual(1);
    expect(bounds.actions.length).toBeGreaterThanOrEqual(2);
    expect(bounds.actions.every(Boolean)).toBe(true);
    if(state==='access'){
      await page.locator('input[type=password]').fill('fixture-passcode');
      await dialog.locator('.start-button').click();
    }
  }
});

test('Auto landscape keeps a full translated line clear of its status pill',async({page})=>{
  await page.setViewportSize({width:844,height:390});
  const fixture=await installFixture(page);await startEnglish(page,true);
  await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  fixture.source('en','أين المدخل؟','ar');await fixture.voice(false);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',1);
  await expect(page.getByTestId('translation-b')).toBeVisible();
  const size=await page.getByTestId('translation-b').evaluate(element=>({line:parseFloat(getComputedStyle(element).lineHeight),viewport:element.parentElement!.clientHeight}));
  expect(size.viewport).toBeGreaterThanOrEqual(size.line);
});

test('light and dark Start share bright endpoints and dark text',async({page})=>{
  await installFixture(page);await page.emulateMedia({colorScheme:'dark'});await page.goto('/');
  const button=page.locator('.home-start');await expect(button).toBeEnabled();
  const dark=await button.evaluate(element=>({fill:getComputedStyle(element).backgroundImage,text:getComputedStyle(element).color}));
  await page.emulateMedia({colorScheme:'light'});
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
  const light=await button.evaluate(element=>({fill:getComputedStyle(element).backgroundImage,text:getComputedStyle(element).color}));
  expect(light).toEqual(dark);expect(light.text).toBe('rgb(5, 6, 7)');
  await page.screenshot({path:'test-results/fix-home-light.png',animations:'disabled'});
});
