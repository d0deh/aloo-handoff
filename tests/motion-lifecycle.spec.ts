import {expect,test,type Page} from './browser-fixtures';
import type {Route} from '@playwright/test';
import {configureGemini,installFixture} from './conversation-fixture';

test.beforeEach(async({page})=>{await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));});

declare global {
  interface Window { __aloLifecycle:{microphoneCalls:number;updates:Array<()=>void>} }
}

async function prepare(page:Page) {
  const fixture=await installFixture(page);
  await configureGemini(page);
  await page.evaluate(()=>{
    localStorage.setItem('alo.consent.v1','yes');
    window.__aloLifecycle={microphoneCalls:0,updates:[]};
    const acquire=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=constraints=>{
      window.__aloLifecycle.microphoneCalls++;
      return acquire(constraints);
    };
  });
  return fixture;
}

test('releases a screen wake lock granted after the user ends the conversation', async ({page}) => {
  await prepare(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'wakeLock', {configurable:true, value:{
      request: () => new Promise(resolve => {
        document.body.dataset.wake = 'requested';
        window.addEventListener('grant-test-lock', () => resolve({
          release: async () => { document.body.dataset.wake = 'released'; }
        }), {once:true});
      })
    }});
  });
  await page.getByRole('button', {name:'Start conversation', exact:true}).click();
  await expect(page.locator('body')).toHaveAttribute('data-wake', 'requested');
  await page.getByRole('button', {name:'End', exact:true}).click();
  await expect(page.getByRole('button', {name:'Start conversation', exact:true})).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('grant-test-lock')));
  await expect(page.locator('body')).toHaveAttribute('data-wake', 'released');
});

async function holdVisualUpdate(page:Page) {
  await page.evaluate(()=>{
    Object.defineProperty(document,'startViewTransition',{configurable:true,value:(update:()=>void)=>{
      let finish!:()=>void;
      const finished=new Promise<void>(resolve=>{finish=resolve;});
      window.__aloLifecycle.updates.push(()=>{update();finish();});
      return {ready:Promise.resolve(),finished,skipTransition:finish};
    }});
  });
}

test('an ended start cannot unlock a newer start while its visual snapshot is pending',async({page,blockedNetwork})=>{
  const fixture=await prepare(page);
  const requests:Route[]=[];
  await page.route('**/api/session',route=>{requests.push(route);});
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();
  await expect.poll(()=>requests.length).toBe(1);
  await expect(page.locator('.conversation')).toBeVisible();
  await page.getByRole('button',{name:'End',exact:true}).click();
  await expect(page.locator('[data-screen=home]')).toBeVisible();
  await holdVisualUpdate(page);
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();
  await expect.poll(()=>requests.length).toBe(2);
  const firstResponse=page.waitForResponse(response=>response.url().endsWith('/api/session'));
  await requests[0].fallback();
  await (await firstResponse).finished();
  await expect.poll(()=>fixture.requests).toBe(1);
  await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve())));
  // Native click respects disabled controls and runs the handler synchronously.
  // Count acquisition calls, not provider traffic or timing-sensitive DOM paint.
  const calls=await page.locator('.start-button').evaluate(button=>{
    (button as HTMLButtonElement).click();
    return window.__aloLifecycle.microphoneCalls;
  });
  expect(calls).toBe(2);
  await page.evaluate(()=>window.__aloLifecycle.updates.shift()?.());
  await expect(page.locator('.conversation')).toBeVisible();
  await page.getByRole('button',{name:'End',exact:true}).click();
  expect(blockedNetwork).toEqual([]);
});

test('pending screen capture cannot change the running session language pair',async({page,blockedNetwork})=>{
  const fixture=await prepare(page);
  await holdVisualUpdate(page);
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();
  await expect.poll(()=>fixture.sessions.length).toBe(2);
  const swap=page.locator('.swap-button');
  const picker=page.locator('.language-tile[data-side=a]');
  await expect(swap.click({timeout:300})).rejects.toThrow();
  await expect(picker.click({timeout:300})).rejects.toThrow();
  await expect(picker).toHaveAttribute('data-language','ar');
  await page.evaluate(()=>window.__aloLifecycle.updates.shift()?.());
  await expect(page.locator('.conversation')).toBeVisible();
  await expect(page.getByTestId('speaker-a')).toHaveAttribute('aria-label','العربية');
  await expect(page.getByTestId('speaker-b')).toHaveAttribute('aria-label','English');
  expect(fixture.sessions.map(session=>session.target).sort()).toEqual(['ar','en']);
  expect(blockedNetwork).toEqual([]);
  await page.getByRole('button',{name:'End',exact:true}).click();
});

test('a pagehide before the visual update does not leave Home inert or restore an ended conversation',async({page,blockedNetwork})=>{
  await prepare(page);
  await holdVisualUpdate(page);
  await page.getByRole('button',{name:'Start conversation',exact:true}).click();
  await expect(page.locator('[data-screen=home]')).toHaveJSProperty('inert',true);
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('pagehide'));
    window.__aloLifecycle.updates.shift()?.();
  });
  await expect(page.locator('[data-screen=home]')).toHaveJSProperty('inert',false);
  await expect(page.locator('.conversation')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Start conversation',exact:true})).toBeEnabled();
  expect(blockedNetwork).toEqual([]);
});
