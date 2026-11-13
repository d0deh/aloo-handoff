import {test,expect,type Page} from './browser-fixtures';
import {installFixture,startEnglish,configureGemini,hold,ready} from './conversation-fixture';

const longEnglish='The station entrance is on the other side of the square. Walk past the pharmacy, turn left at the traffic lights, and wait beside the blue sign so I can meet you there.';
const longArabic='مدخل المحطة في الجهة الأخرى من الساحة. امشِ بجانب الصيدلية، ثم انعطف يساراً عند إشارة المرور وانتظر بالقرب من اللوحة الزرقاء حتى أتمكن من مقابلتك هناك.';

test('upright thread follows complete exchanges, listener view persists and End erases it',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await startEnglish(page);
  await expect(page.locator('.conversation')).toHaveAttribute('data-layout','upright');
  await expect(page.locator('.session-controls button')).toHaveCount(5);
  await page.screenshot({path:'test-results/layout-part1/upright-idle.png',animations:'disabled'});
  for(const side of ['a','b']){const button=page.getByTestId(`speaker-${side}`).locator('.hold-button');expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(72);}
  await hold(page,page.getByTestId('speaker-a').locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',.5);
  await expect(page.getByTestId('listener-translation')).toHaveText('Where is the entrance?');
  await ready(page);await expect(page.getByTestId('listener-translation')).toBeVisible();
  await page.locator('.listener-view').click();await expect(page.locator('.listener-view')).toHaveCount(0);
  await page.screenshot({path:'test-results/layout-part1/upright-exchange.png',animations:'disabled'});
  await hold(page,page.getByTestId('speaker-b').locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(4);
  await expect(page.locator('.exchange-history .exchange')).toHaveCount(1);
  await expect(page.locator('.exchange-history')).toContainText('Where is the entrance?');
  await page.screenshot({path:'test-results/layout-part1/upright-thread.png',animations:'disabled'});
  await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('ar','Over there.','هناك.','en',.5);await expect(page.getByTestId('listener-translation')).toHaveText('هناك.');
  const stored=await page.evaluate(()=>JSON.stringify({...localStorage}));expect(stored).not.toContain('Where is the entrance?');expect(stored).not.toContain('أين المدخل؟');
  await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('.conversation')).toHaveCount(0);
  await page.locator('.home-start').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
  await expect(page.locator('.exchange-history .exchange')).toHaveCount(0);await expect(page.locator('.listener-view')).toHaveCount(0);
  expect(blockedNetwork).toEqual([]);
});

for(const viewport of [{width:320,height:568},{width:375,height:812},{width:844,height:390},{width:1280,height:800}])for(const language of ['ar','en'] as const){
  test(`listener text fits ${language} ${viewport.width}x${viewport.height} with whole lines`,async({page})=>{
    await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
    const fixture=await installFixture(page);await startEnglish(page);
    const side=language==='en'?'a':'b';await hold(page,page.getByTestId(`speaker-${side}`).locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
    await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
    fixture.translate(language,language==='en'?'من فضلك دلني على المحطة.':'Please show me the station.',language==='en'?longEnglish:longArabic,language==='en'?'ar':'en',.5);
    const text=page.getByTestId('listener-translation');await expect(text).toBeVisible();await page.evaluate(()=>document.fonts.ready);
    const fitted=await text.evaluate(element=>{const box=element.parentElement!.getBoundingClientRect(),words=element.getBoundingClientRect();return{font:parseFloat(getComputedStyle(element).fontSize),top:words.top,bottom:words.bottom,left:words.left,right:words.right,box:{top:box.top,bottom:box.bottom,left:box.left,right:box.right}};});
    expect(fitted.font).toBeGreaterThanOrEqual(24);expect(fitted.top).toBeGreaterThanOrEqual(fitted.box.top-1);expect(fitted.bottom).toBeLessThanOrEqual(fitted.box.bottom+1);expect(fitted.left).toBeGreaterThanOrEqual(fitted.box.left-1);expect(fitted.right).toBeLessThanOrEqual(fitted.box.right+1);
    await page.screenshot({path:`test-results/layout-part1/listener-${language}-${viewport.width}.png`,animations:'disabled'});
    await page.locator('.listener-view').click();
    const clipping=await page.locator('.current-exchange .caption-main').evaluate(element=>({clip:getComputedStyle(element).clipPath,line:parseFloat(getComputedStyle(element).lineHeight)}));
    expect(clipping.clip).toMatch(/^inset\(/);expect(clipping.line).toBeGreaterThan(30);
  });
}

for(const side of ['a','b'] as const)test(`switching view during a held ${side} turn retains capture while the finger moves inside its original bounds`,async({page})=>{
  const fixture=await installFixture(page);await startEnglish(page);
  const talk=page.getByTestId(`speaker-${side}`).locator('button'),bounds=(await talk.boundingBox())!;
  const finger={pointerId:41,pointerType:'touch',button:0,clientX:bounds.x+bounds.width/2,clientY:bounds.y+bounds.height/2};
  await fixture.voice(true);await talk.dispatchEvent('pointerdown',finger);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  const source=side==='a'?'أين المدخل؟':'Where is the entrance?';
  fixture.source(side==='a'?'en':'ar',source,side==='a'?'ar':'en');const element=await talk.elementHandle();
  // A second finger changes the layout while the first retains Hold.
  await page.locator('.layout-switch').click();await expect(page.locator('.conversation')).toHaveAttribute('data-layout','face-to-face');
  expect(await element!.evaluate(node=>node.isConnected)).toBe(true);
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await talk.dispatchEvent('pointermove',{...finger,clientX:finger.clientX+2});
  await talk.dispatchEvent('pointerout',{...finger,clientX:finger.clientX+2});
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await expect(page.getByTestId(`source-${side}`)).toHaveText(source);expect(fixture.requests).toBe(1);
  const before=fixture.nonzeroCount();await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before);
  await page.screenshot({path:`test-results/layout-part1/facing-held-${side}.png`,animations:'disabled'});
  await talk.dispatchEvent('pointerup',finger);await fixture.voice(false);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
});

for(const side of ['a','b'] as const)test(`upright Auto has one listening surface and reports detected person ${side}`,async({page})=>{
  const fixture=await installFixture(page);await startEnglish(page,true);
  await expect(page.locator('.auto-indicator:visible')).toHaveCount(1);
  await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);fixture.source(side==='a'?'en':'ar',side==='a'?'أين المدخل؟':'Where is the entrance?',side==='a'?'ar':'en');
  await expect(page.locator('.auto-indicator:visible')).toContainText(side==='a'?'العربية':'English');
  await expect(page.locator('.auto-indicator:visible')).toHaveAttribute('data-state','listening');
  await expect(page.locator('.auto-indicator:visible')).toHaveAttribute('lang',side==='a'?'ar':'en');
  await expect(page.locator('.auto-indicator:visible')).toHaveAttribute('dir',side==='a'?'rtl':'ltr');
  await expect(page.locator('.auto-indicator:visible')).toHaveAttribute('role','status');
  await expect(page.locator('.auto-indicator:visible')).toHaveAttribute('aria-live','polite');
  await expect(page.locator('.speaker-status[role=status]')).toHaveCount(0);
  expect(await page.locator('.auto-indicator:visible').evaluate(element=>getComputedStyle(element).backgroundColor)).toBe(await page.locator('.conversation').evaluate((element,side)=>{const sample=document.createElement('span');sample.style.color=`var(--voice-${side})`;element.append(sample);const color=getComputedStyle(sample).color;sample.remove();return color;},side));
  for(const viewport of [{width:320,height:568},{width:375,height:812},{width:844,height:390},{width:1280,height:800}]){
    await page.setViewportSize(viewport);
    const indicator=(await page.locator('.auto-indicator:visible').boundingBox())!,manual=(await page.locator('.manual-fallback').boundingBox())!;
    expect(indicator.x+indicator.width).toBeLessThanOrEqual(manual.x);
    expect(indicator.x).toBeGreaterThanOrEqual(0);expect(manual.x+manual.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({path:`test-results/layout-part1/auto-detected-${side}-${viewport.width}.png`,animations:'disabled'});
  }
});

test('oversized listener text scrolls in whole readable lines without covering talk controls',async({page})=>{
  await page.setViewportSize({width:320,height:568});const fixture=await installFixture(page);await startEnglish(page);
  await hold(page,page.getByTestId('speaker-a').locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟',longEnglish.repeat(8),'ar',.5);
  const box=page.locator('.listener-text-box');await expect(box).toHaveAttribute('data-overflow','true');
  await expect(box).toBeFocused();await expect(box).toHaveAttribute('role','region');await expect(box).toHaveAccessibleName('English');
  await expect(page.locator('.conversation-thread')).toHaveAttribute('inert','');
  await page.keyboard.press('PageDown');await expect.poll(()=>box.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
  const afterPage=await box.evaluate(element=>element.scrollTop);
  await page.keyboard.press('Space');await expect.poll(()=>box.evaluate(element=>element.scrollTop)).toBeGreaterThan(afterPage);
  await expect(page.locator('.listener-view')).toBeVisible();
  const geometry=await box.evaluate(element=>{const bounds=element.getBoundingClientRect(),talk=document.querySelector('.speaker-a .hold-button')!.getBoundingClientRect();return{scrolls:element.scrollHeight>element.clientHeight,bottom:bounds.bottom,talkTop:talk.top,font:parseFloat(getComputedStyle(element.querySelector('p')!).fontSize)};});
  expect(geometry.scrolls).toBe(true);expect(geometry.bottom).toBeLessThanOrEqual(geometry.talkTop);expect(geometry.font).toBe(24);
  await box.evaluate(element=>{element.scrollTop=83;});
  await expect.poll(()=>box.locator('p').evaluate(element=>getComputedStyle(element).clipPath)).toMatch(/^inset\((?!0px)/);
  await page.screenshot({path:'test-results/layout-part1/listener-oversized.png',animations:'disabled'});
  await page.keyboard.press('Escape');await expect(page.locator('.listener-view')).toHaveCount(0);
  await expect(page.getByTestId('speaker-a').locator('button')).toBeFocused();
});

for(const viewport of [{width:320,height:568},{width:844,height:390}])for(const language of ['ar','en'] as const){
  test(`rotated far-half ${language} keeps whole lines through view motion and every scroll edge at ${viewport.width}`,async({page,blockedNetwork})=>{
    await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'no-preference'});
    const fixture=await installFixture(page);await configureGemini(page,{a:language==='ar'?'en':'ar',b:language});
    await page.getByRole('button',{name:'Start conversation',exact:true}).click();await page.getByRole('button',{name:'Agree and start',exact:true}).click();
    await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
    await hold(page,page.getByTestId('speaker-a').locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
    await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
    fixture.translate(language,language==='ar'?'Please show me the station.':'من فضلك دلني على المحطة.',(language==='ar'?longArabic:longEnglish).repeat(4),language==='ar'?'en':'ar',.5);
    await expect(page.getByTestId('listener-translation')).toBeVisible();await page.locator('.layout-switch').click();
    await expect(page.locator('.conversation')).toHaveAttribute('data-layout','face-to-face');
    await page.evaluate(async()=>{
      await document.fonts.ready;
      // The layout handler creates its FLIP animation on the next frame.
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
      await Promise.all(document.getAnimations().filter(animation=>animation.id==='conversation-layout').map(animation=>animation.finished.catch(()=>{})));
    });
    const speaker=page.getByTestId('speaker-b'),scroller=speaker.locator('.captions');
    const observations=[];
    for(const position of ['top','middle','end'] as const){
      await scroller.evaluate((element,position)=>{const max=element.scrollHeight-element.clientHeight;element.scrollTop=position==='top'?0:position==='middle'?max/2:max;},position);
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      observations.push(await scroller.evaluate(element=>{
        const text=element.querySelector<HTMLElement>('.caption-main')!,style=getComputedStyle(text),line=parseFloat(style.lineHeight),height=text.offsetHeight,top=text.offsetTop-element.scrollTop;
        const inset=style.clipPath.replace(/^inset\(|\)$/g,'').split(/\s+/).map(parseFloat),clipTop=inset[0],clipBottom=inset[2]??inset[0];
        return{ownsOffset:text.offsetParent===element,line,visible:Math.min(element.clientHeight,top+height-clipBottom)-Math.max(0,top+clipTop),clipTop,dir:style.direction,rotation:getComputedStyle(element.closest('.speaker')!).transform};
      }));
      await page.screenshot({path:`test-results/layout-part1/far-half-${language}-${viewport.width}-${position}.png`,animations:'disabled'});
    }
    for(const result of observations){
      expect(result.ownsOffset).toBe(true);expect(result.rotation).toBe('matrix(-1, 0, 0, -1, 0, 0)');expect(result.dir).toBe(language==='ar'?'rtl':'ltr');
      expect(result.visible).toBeGreaterThanOrEqual(result.line-1);expect(Math.abs(result.clipTop/result.line-Math.round(result.clipTop/result.line))).toBeLessThan(.03);
    }
    expect(blockedNetwork).toEqual([]);
  });
}

async function pauseViewAnimations(page:Page){
  await page.evaluate(()=>{const animate=Element.prototype.animate;Element.prototype.animate=function(keyframes,options){const animation=animate.call(this,keyframes,options);if(['conversation-caption','conversation-layout'].includes(animation.id)){animation.pause();animation.currentTime=0;}return animation;};});
}

for(const language of ['ar','en'] as const)test(`caption motion bridges listener and far-half ${language} text in both directions without duplicate IDs`,async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await configureGemini(page,language==='ar'?{a:'en',b:'ar'}:{a:'ar',b:'en'});
  await page.locator('.home-start').click();await page.getByRole('button',{name:'Agree and start',exact:true}).click();await ready(page);
  await hold(page,page.locator('.speaker-a .hold-button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate(language,language==='ar'?'Where is the entrance?':'أين المدخل؟',language==='ar'?'هناك عند الباب الأزرق.':'There by the blue door.',language==='ar'?'en':'ar',8);
  await expect(page.getByTestId('listener-translation')).toBeVisible();
  await pauseViewAnimations(page);
  const control=await page.locator('.speaker-b .hold-button').elementHandle();
  for(const layout of ['face-to-face','upright']){
    const before=(await page.locator('.speaker-b .hold-button').boundingBox())!;
    await page.locator('.layout-switch').click();
    await expect(page.locator('.caption-bridge')).toHaveCount(1);
    const count=await page.evaluate(()=>{const animations=document.getAnimations().filter(animation=>['conversation-caption','conversation-layout'].includes(animation.id));for(const animation of animations){animation.pause();animation.currentTime=0;}return animations.filter(animation=>animation.id==='conversation-caption').length;});
    expect(count).toBeGreaterThan(0);await expect(page.locator('.caption-bridge')).toHaveAttribute('aria-hidden','true');await expect(page.locator('.caption-bridge')).toHaveAttribute('inert','');
    const first=(await page.locator('.speaker-b .hold-button').boundingBox())!;
    for(const key of ['x','y','width','height'] as const)expect(Math.abs(first[key]-before[key])).toBeLessThan(1);
    expect(first.height).toBeGreaterThanOrEqual(72);
    expect(await page.evaluate(()=>document.getAnimations().filter(animation=>animation.id==='conversation-caption').every(animation=>animation.effect?.getTiming().duration===220))).toBe(true);
    await expect(page.locator('.caption-bridge [id],.caption-bridge [data-testid],.caption-bridge [aria-labelledby]')).toHaveCount(0);
    await expect(page.getByTestId('translation-b')).toHaveCount(1);expect(await control!.evaluate(node=>node.isConnected)).toBe(true);
    for(const time of [0,110,219]){
      await page.evaluate(time=>{for(const animation of document.getAnimations().filter(animation=>['conversation-caption','conversation-layout'].includes(animation.id)))animation.currentTime=time;},time);
      await page.screenshot({path:`test-results/layout-part1/motion-${language}-${layout}-${time}.png`,animations:'allow'});
    }
    await page.evaluate(()=>{for(const animation of document.getAnimations().filter(animation=>['conversation-caption','conversation-layout'].includes(animation.id)))animation.finish();});
    await expect(page.locator('.caption-bridge')).toHaveCount(0);await expect(page.locator('.conversation')).toHaveAttribute('data-layout',layout);
    await expect(page.getByTestId(layout==='upright'?'listener-translation':'translation-b')).toBeVisible();
  }
  await page.emulateMedia({reducedMotion:'reduce'});await page.locator('.layout-switch').click();await expect(page.locator('.caption-bridge')).toHaveCount(0);
  expect(await page.evaluate(()=>document.getAnimations().filter(animation=>['conversation-caption','conversation-layout'].includes(animation.id)).length)).toBe(0);
  expect(blockedNetwork).toEqual([]);
});

test('caption motion cleans up on rapid switches, immediate Hold, Pause and End',async({page})=>{
  await installFixture(page);await startEnglish(page);
  await pauseViewAnimations(page);
  const freeze=async()=>{await expect(page.locator('.caption-bridge')).toHaveCount(1);await page.evaluate(()=>{for(const animation of document.getAnimations().filter(animation=>['conversation-caption','conversation-layout'].includes(animation.id))){animation.pause();animation.currentTime=80;}});};
  await page.locator('.layout-switch').click();await freeze();await page.locator('.layout-switch').click();await freeze();await expect(page.locator('.caption-bridge')).toHaveCount(1);
  const talk=page.locator('.speaker-a .hold-button'),bounds=(await talk.boundingBox())!,finger={pointerId:91,pointerType:'touch',button:0,clientX:bounds.x+bounds.width/2,clientY:bounds.y+bounds.height/2};
  await talk.dispatchEvent('pointerdown',finger);await expect(page.locator('.caption-bridge')).toHaveCount(0);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','listening');
  await talk.dispatchEvent('pointermove',{...finger,clientX:finger.clientX+1});await expect(page.locator('.mic-state')).toHaveText('Microphone live');await talk.dispatchEvent('pointerup',finger);
  await page.getByRole('button',{name:'Pause',exact:true}).click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
  await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(page);
  await page.locator('.layout-switch').click();await freeze();await page.getByRole('button',{name:'Pause',exact:true}).click();await expect(page.locator('.caption-bridge')).toHaveCount(0);
  await page.locator('.layout-switch').click();await freeze();await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('.conversation,.caption-bridge')).toHaveCount(0);
});
