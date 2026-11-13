import {test,expect} from './browser-fixtures';
import {installFixture} from './conversation-fixture';
import {panelCopy} from '../src/core/panel-copy';

for(const layout of ['upright','face-to-face'] as const)for(const locale of ['ar','en'] as const)for(const viewport of [{width:320,height:568},{width:844,height:390}]){
  test(`Auto recovery truthfully stops ${layout} ${locale} ${viewport.width}`,async({page,blockedNetwork})=>{
    const a=locale==='ar'?'en':'ar',b=a==='ar'?'en':'ar';
    await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
    await page.addInitScript(({layout,locale,a,b,theme})=>{
      localStorage.setItem('alo.locale',locale);localStorage.setItem('alo.theme',theme);localStorage.setItem('alo.consent.v1','yes');
      localStorage.setItem('alo.conversation-layout',layout);localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a,b,mode:'auto'}));
    },{layout,locale,a,b,theme:viewport.width===320?'dark':'light'});
    const fixture=await installFixture(page);await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();await page.locator('.home-start').click();
    await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
    const visible=page.locator('.auto-indicator:visible');await expect(visible).toHaveCount(layout==='upright'?1:2);
    await expect(page.locator('.speaker-a .auto-indicator')).toContainText(panelCopy[a].listening);
    await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
    fixture.source(a,b==='ar'?'أين المدخل؟':'Where is the entrance?',b);
    if(layout==='upright'){
      await expect(visible).toHaveText(b==='ar'?'العربية':'English');await expect(visible).toHaveAttribute('lang',b);await expect(visible).toHaveAttribute('dir',b==='ar'?'rtl':'ltr');
    }else await expect(page.locator('.speaker-b .auto-indicator')).toContainText(panelCopy[b].listening);
    fixture.source(b,a==='ar'?'أين المدخل؟':'Where is the entrance?',a);await fixture.voice(false);
    await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');await expect(page.locator('.mic-state')).toHaveText(locale==='ar'?'الميكروفون مغلق':'Microphone off');
    await expect(page.locator('.sheet-action')).toBeVisible();
      for(const side of layout==='upright'?['a'] as const:['a','b'] as const){
        const language=side==='a'?a:b,indicator=page.locator(`.speaker-${side} .auto-indicator`);
        await expect(indicator).toHaveText(panelCopy[language].paused);await expect(indicator).toHaveAttribute('lang',language);await expect(indicator).toHaveAttribute('dir',language==='ar'?'rtl':'ltr');
        await expect(indicator).toHaveAttribute('data-state','blocked');
        if(layout==='upright'){await expect(indicator).toHaveAttribute('role','status');await expect(indicator).toHaveAttribute('aria-live','polite');}
        else {await expect(page.locator(`.speaker-${side} .speaker-status`)).toHaveAttribute('role','status');await expect(page.locator(`.speaker-${side} .speaker-status`)).toHaveText(panelCopy[language].paused);}
      }
    await page.screenshot({path:`test-results/layout-auto-status/after/${layout}-${locale}-${viewport.width}.png`,animations:'disabled'});
    await page.locator('.sheet-action').click();await expect(page.locator('.conversation')).toHaveAttribute('data-mode','hold');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
    await expect(page.locator('.auto-indicator')).toHaveCount(0);for(const side of ['a','b'])await expect(page.locator(`.speaker-${side} .hold-button`)).toBeEnabled();
    expect(blockedNetwork).toEqual([]);
  });
}
