import {test,expect} from './browser-fixtures';
import {installFixture,startEnglish} from './conversation-fixture';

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
});

test('session limit displays the remaining server wait and counts down in both panel languages',async({page})=>{
  await installFixture(page);
  await page.route('**/api/session',route=>route.fulfill({status:429,headers:{'Retry-After':'7'},json:{error:'rate_limited'}}));
  await page.goto('/');await page.getByRole('button',{name:'ابدأ المحادثة',exact:true}).click();
  await page.getByRole('button',{name:'أوافق وأبدأ',exact:true}).click();
  await expect(page.locator('.retry-countdown')).toHaveCount(2);
  await expect(page.locator('[lang=en] > .retry-countdown')).toContainText('00:0');
  await expect(page.locator('[lang=ar] > .retry-countdown')).toContainText('حاول بعد');
  await expect(page.locator('.retry-countdown')).toHaveCount(0,{timeout:10000});
  await expect(page.getByRole('button',{name:'الرئيسية',exact:true})).toBeEnabled();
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
