import {test,expect,type Page} from './browser-fixtures';
import {installFixture,hold} from './conversation-fixture';

const output='test-results/layout-part4/after';
type Layout='upright'|'face-to-face';
async function prepare(page:Page,locale:'ar'|'en',theme:'dark'|'light',layout:Layout,mode='auto'){
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(values=>{
    localStorage.setItem('alo.locale',values.locale);localStorage.setItem('alo.theme',values.theme);
    localStorage.setItem('alo.consent.v1','yes');localStorage.setItem('alo.conversation-layout',values.layout);
    localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:values.mode}));
  },{locale,theme,layout,mode});
  const fixture=await installFixture(page);await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();
  await page.evaluate(()=>document.fonts.ready);return fixture;
}
async function completeCaptions(page:Page){
  for(const caption of [page.getByTestId('source-a'),page.getByTestId('source-b'),page.getByTestId('translation-a'),page.getByTestId('translation-b')]){
    if(!await caption.count()||!await caption.textContent())continue;
    const visible=await caption.evaluate(element=>{
      const box=element.closest('.caption-scroll')!.getBoundingClientRect(),text=element.getBoundingClientRect();
      const notice=document.querySelector('.recovery-sheet')!.getBoundingClientRect();
      return{text:{top:text.top,bottom:text.bottom,left:text.left,right:text.right},box:{top:box.top,bottom:box.bottom,left:box.left,right:box.right},overlap:Math.max(0,Math.min(text.bottom,notice.bottom)-Math.max(text.top,notice.top))*Math.max(0,Math.min(text.right,notice.right)-Math.max(text.left,notice.left))};
    });
    expect(visible.text.top).toBeGreaterThanOrEqual(visible.box.top-1);expect(visible.text.bottom).toBeLessThanOrEqual(visible.box.bottom+1);
    expect(visible.text.left).toBeGreaterThanOrEqual(visible.box.left-1);expect(visible.text.right).toBeLessThanOrEqual(visible.box.right+1);expect(visible.overlap).toBe(0);
  }
  for(const control of await page.locator('.session-controls button').all())expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  for(const control of await page.locator('.speaker .hold-button:visible').all())expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(72);
  if(await page.locator('.manual-fallback').count()){
    const manual=(await page.locator('.manual-fallback').boundingBox())!,indicator=(await page.locator('.speaker-a .hold-button').boundingBox())!;
    const overlap=Math.max(0,Math.min(manual.y+manual.height,indicator.y+indicator.height)-Math.max(manual.y,indicator.y))*Math.max(0,Math.min(manual.x+manual.width,indicator.x+indicator.width)-Math.max(manual.x,indicator.x));
    expect(manual.height).toBeGreaterThanOrEqual(48);expect(overlap).toBe(0);
  }
}

for(const layout of ['upright','face-to-face'] as const)for(const mode of ['hold','auto'] as const)for(const viewport of [{width:320,height:568},{width:844,height:390}]){
  test(`nonblocking notice leaves captions readable ${layout} ${mode} ${viewport.width}`,async({page,blockedNetwork})=>{
    await page.setViewportSize(viewport);const fixture=await prepare(page,'ar','dark',layout,mode);
    await page.locator('.home-start').click();
    const phase=(value:string)=>expect(page.locator('.conversation')).toHaveAttribute('data-phase',value);
    await phase('ready');await page.clock.install();
    if(mode==='hold')await hold(page,page.getByTestId('speaker-a').locator('.hold-button'));else await fixture.voice(true);
    await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
    fixture.source('en','أين المدخل؟','ar');await expect(page.getByTestId('source-a')).toHaveText('أين المدخل؟');
    await page.clock.fastForward(60001);await fixture.voice(false);if(mode==='hold')await page.keyboard.up('Space');
    await phase('translating');await expect(page.locator('.recovery-sheet')).toBeVisible();
    const inspect=async(state:string)=>{
      await page.clock.runFor(48);
      const intersections=await page.evaluate(()=>{
        const notice=document.querySelector('.recovery-sheet')!.getBoundingClientRect();
        return Array.from(document.querySelectorAll<HTMLElement>('.caption-scroll,.listener-overlay')).filter(node=>getComputedStyle(node).visibility!=='hidden'&&!node.hasAttribute('inert')).filter(node=>{
          const rect=node.getBoundingClientRect();return Math.min(rect.right,notice.right)-Math.max(rect.left,notice.left)>1&&Math.min(rect.bottom,notice.bottom)-Math.max(rect.top,notice.top)>1;
        }).map(node=>node.className);
      });
      expect(intersections).toEqual([]);await completeCaptions(page);
      if(layout==='upright'&&mode==='auto'){
        const talk=(await page.locator('.speaker-a').boundingBox())!,bar=(await page.locator('.conversation-center').boundingBox())!;
        expect(Math.abs(talk.width-bar.width)).toBeLessThan(1);
      }
      await page.screenshot({path:`test-results/layout-notices/${layout}-${mode}-${viewport.width}-${state}.png`,animations:'disabled'});
    };
    await inspect('limit');
    if(mode==='hold'){
      await page.clock.fastForward(13000);await phase('ready');await expect(page.locator('.recovery-sheet')).toContainText('No translated audio');await inspect('empty');
    }else{
      fixture.translate('en','','The entrance is on the left.','ar',8);await phase('speaking');await inspect('playing');
    }
    await page.locator('.end-button').click();await expect(page.locator('.home-start')).toBeVisible();expect(blockedNetwork).toEqual([]);
  });
}

for(const locale of ['ar','en'] as const)for(const theme of ['dark','light'] as const){
  for(const layout of ['upright','face-to-face'] as const)for(const viewport of layout==='face-to-face'&&theme==='light'?[{width:320,height:568},{width:844,height:390},{width:1280,height:800}]:[{width:320,height:568}])test(`paused Auto short caption ${layout} ${locale} ${theme} ${viewport.width}`,async({page,blockedNetwork})=>{
    await page.setViewportSize(viewport);const fixture=await prepare(page,locale,theme,layout);
    for(const side of ['a','b'] as const){
      await page.locator('.home-start').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
      const before=fixture.nonzeroCount();await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before+2);
      const target=side==='a'?'en':'ar',source=side==='a'?'ar':'en',text=side==='a'?'The entrance is on the left.':'المدخل على اليسار.';
      fixture.source(target,side==='a'?'أين المدخل؟':'Where is the entrance?',source);await fixture.voice(false);
      await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
      fixture.translate(target,'',text,source,8);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');
      await page.locator('.session-primary').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
      await expect(page.getByTestId(`translation-${side==='a'?'b':'a'}`)).toHaveText(text);await completeCaptions(page);
      await page.screenshot({path:`${output}/paused-auto-${layout}-${locale}-${theme}-${viewport.width}-${side}.png`,animations:'disabled'});
      await page.locator('.end-button').click();await expect(page.locator('.home-start')).toBeVisible();
    }
    expect(blockedNetwork).toEqual([]);
  });
  for(const viewport of [{width:844,height:390},{width:1280,height:800}]){
    test(`Home balance ${locale} ${theme} ${viewport.width}`,async({page,blockedNetwork})=>{
      await page.setViewportSize(viewport);await prepare(page,locale,theme,'upright','hold');
      for(const tile of await page.locator('.language-tile').all()){
        const native=(await tile.locator('.language-native').textContent())!;
        if(await tile.locator('.language-interface').count())expect(await tile.locator('.language-interface').textContent()).not.toBe(native);
        const bounds=(await tile.boundingBox())!,label=(await tile.locator('.language-tile-copy').boundingBox())!;
        expect(bounds.height).toBeGreaterThanOrEqual(72);
        if(viewport.height>440)expect(Math.abs((label.y+label.height/2)-(bounds.y+bounds.height/2))).toBeLessThan(2);
      }
      await page.screenshot({path:`${output}/home-${viewport.width}-${locale}-${theme}.png`,animations:'disabled'});
      expect(blockedNetwork).toEqual([]);
    });
    test(`face wide content ${locale} ${theme} ${viewport.width}`,async({page,blockedNetwork})=>{
      await page.setViewportSize(viewport);const fixture=await prepare(page,locale,theme,'face-to-face','hold');
      await page.locator('.home-start').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
      await hold(page,page.getByTestId('speaker-a').locator('.hold-button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
      await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
      fixture.translate('en','أين المدخل؟','The entrance is on the left.','ar',8);
      await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');
      const canvas=(await page.locator('.conversation').boundingBox())!,a=(await page.getByTestId('speaker-a').boundingBox())!,b=(await page.getByTestId('speaker-b').boundingBox())!;
      expect(canvas.width).toBe(viewport.width);expect(a.y).toBe(b.y);expect(a.width+b.width).toBeGreaterThanOrEqual(viewport.width-8);
      expect(Math.min(a.x,b.x)).toBe(0);expect(Math.max(a.x+a.width,b.x+b.width)).toBe(viewport.width);
      await page.screenshot({path:`${output}/face-wide-${viewport.width}-${locale}-${theme}.png`,animations:'disabled'});
      await page.locator('.session-primary').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
      await completeCaptions(page);await page.screenshot({path:`${output}/face-wide-paused-${viewport.width}-${locale}-${theme}.png`,animations:'disabled'});
      expect(blockedNetwork).toEqual([]);
    });
  }
}

for(const locale of ['ar','en'] as const)for(const viewport of [{width:320,height:568,right:12},{width:375,height:812,right:20},{width:844,height:390,right:44}]){
  test(`paused face Auto respects safe area ${locale} ${viewport.width}`,async({page,blockedNetwork})=>{
    await page.setViewportSize(viewport);const fixture=await prepare(page,locale,'light','face-to-face');
    await page.locator('.home-start').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
    await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
    fixture.source('en','أين المدخل؟','ar');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
    fixture.translate('en','','The entrance is on the left.','ar',8);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');
    await page.locator('.session-primary').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
    await page.evaluate(right=>{document.documentElement.style.setProperty('--safe-bottom','34px');document.documentElement.style.setProperty('--safe-right',`${right}px`);},viewport.right);
    // A tighter temporary viewport must not leave expanded overflow leading
    // stuck after enough room returns for this complete two-line caption.
    if(viewport.width===320){
      const caption=page.locator('.speaker-b .caption-scroll');
      await page.evaluate(()=>document.documentElement.style.setProperty('--safe-bottom','100px'));
      await expect(caption).toHaveAttribute('data-overflow','true');
      await page.evaluate(()=>document.documentElement.style.setProperty('--safe-bottom','34px'));
      await expect(caption).toHaveAttribute('data-overflow','false');
    }
    await completeCaptions(page);
    const manual=page.locator('.manual-fallback'),target=(await manual.boundingBox())!,indicator=(await page.locator('.speaker-a .hold-button').boundingBox())!,bar=(await page.locator('.conversation-center').boundingBox())!;
    expect(target.y+target.height).toBeLessThanOrEqual(viewport.height-34);expect(target.x+target.width).toBeLessThanOrEqual(viewport.width-viewport.right);
    expect(target.width).toBeGreaterThanOrEqual(48);expect(target.height).toBeGreaterThanOrEqual(viewport.height>440?72:48);
    const barOverlap=Math.max(0,Math.min(target.y+target.height,bar.y+bar.height)-Math.max(target.y,bar.y))*Math.max(0,Math.min(target.x+target.width,bar.x+bar.width)-Math.max(target.x,bar.x));
    expect(barOverlap).toBe(0);
    const aligned=viewport.height>440?indicator:bar;expect(Math.abs(target.y+target.height-aligned.y-aligned.height)).toBeLessThan(1);
    for(const button of await page.locator('.session-controls button').all()){
      const box=(await button.boundingBox())!;expect(box.width).toBeGreaterThanOrEqual(48);expect(box.height).toBeGreaterThanOrEqual(48);
    }
    const inside=await manual.evaluate(element=>{const box=element.getBoundingClientRect();return document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)?.closest('.manual-fallback')===element;});expect(inside).toBe(true);
    for(const side of ['a','b'] as const){
      await expect(page.getByTestId(`speaker-${side}`)).toHaveAttribute('lang',side==='a'?'ar':'en');await expect(page.getByTestId(`speaker-${side}`)).toHaveAttribute('dir',side==='a'?'rtl':'ltr');
    }
    await page.screenshot({path:`${output}/safe-area-paused-face-auto-${locale}-${viewport.width}.png`,animations:'disabled'});
    await manual.click();await expect(page.locator('.conversation')).toHaveAttribute('data-mode','hold');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
    expect(blockedNetwork).toEqual([]);
  });
}
