import {test,expect,type Page} from './browser-fixtures';
import {installFixture} from './conversation-fixture';
import {mkdir,writeFile} from 'node:fs/promises';

async function geometry(page:Page){
  return page.evaluate(()=>{
    const visible=(node:Element)=>{const box=node.getBoundingClientRect();return box.width>0&&box.height>0&&getComputedStyle(node).visibility!=='hidden';};
    const box=(node:Element)=>{const rect=node.getBoundingClientRect();return{x:rect.x,y:rect.y,width:rect.width,height:rect.height,right:rect.right,bottom:rect.bottom};};
    const controls=Array.from(document.querySelectorAll<HTMLElement>('.session-controls button,.manual-fallback,.auto-indicator')).filter(visible);
    const overlaps=[];
    const areas=Array.from(document.querySelectorAll<HTMLElement>('.caption-scroll,.speaker-language')).filter(visible);
    for(const area of areas)for(const control of controls){const a=box(area),b=box(control);if(Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1)overlaps.push({area:area.className,control:control.className});}
    for(let left=0;left<controls.length;left++)for(let right=left+1;right<controls.length;right++){const a=box(controls[left]),b=box(controls[right]);if(Math.min(a.right,b.right)-Math.max(a.x,b.x)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>1)overlaps.push({area:controls[left].className,control:controls[right].className});}
    const text=Array.from(document.querySelectorAll<HTMLElement>('.speaker-language,.auto-indicator > span:last-child')).filter(visible).flatMap(node=>{
      const owner=node.closest('.auto-indicator')??node,range=document.createRange();range.selectNodeContents(node);const bounds=box(owner);
      return Array.from(range.getClientRects()).map(rect=>{const hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);return{side:node.closest('.speaker')?.getAttribute('data-testid'),kind:node.className||'status',text:node.textContent,bounds,rect:{x:rect.x,y:rect.y,right:rect.right,bottom:rect.bottom},hitOwner:!!hit&&owner.contains(hit)};});
    });
    const manual=document.querySelector('.manual-fallback'),manualBox=manual?box(manual):null;
    const captions=Array.from(document.querySelectorAll<HTMLElement>('.caption-main,.caption-source')).filter(visible).map(node=>{const inset=getComputedStyle(node).clipPath.replace(/^inset\(|\)$/g,'').split(/\s+/).map(parseFloat);return{text:node.textContent,box:box(node),viewport:box(node.closest('.caption-scroll')!),clipTop:inset[0],clipBottom:inset[2]??inset[0]};});
    return{overlaps,text,captions,controls:controls.map(node=>({className:node.className,...box(node)})),manual:manualBox,manualHit:manual&&manualBox?document.elementFromPoint(manualBox.x+manualBox.width/2,manualBox.y+manualBox.height/2)===manual:null};
  });
}

for(const viewport of [{width:320,height:568,right:12},{width:375,height:812,right:20},{width:844,height:390,right:44}])for(const locale of ['ar','en'] as const)for(const a of ['ar','en'] as const){
  test(`Auto dock keeps text and targets clear through every phase ${locale} ${a} ${viewport.width}`,async({page,blockedNetwork})=>{
    test.setTimeout(60000);const b=a==='ar'?'en':'ar',key=`${locale}-${a}-${viewport.width}`,directory='test-results/layout-auto-dock';
    await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
    await page.addInitScript(({a,b,locale})=>{localStorage.setItem('alo.locale',locale);localStorage.setItem('alo.theme',a==='ar'?'dark':'light');localStorage.setItem('alo.consent.v1','yes');localStorage.setItem('alo.conversation-layout','face-to-face');localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a,b,mode:'auto'}));},{a,b,locale});
    const fixture=await installFixture(page);await page.goto('/');
    await page.evaluate(async right=>{document.documentElement.style.setProperty('--safe-bottom','34px');document.documentElement.style.setProperty('--safe-right',`${right}px`);await document.fonts.ready;},viewport.right);
    let release=()=>{};const credentials=new Promise<void>(resolve=>{release=resolve;});
    await page.route('**/api/session',async route=>{await credentials;await route.fallback();});
    const observations:unknown[]=[];
    const inspect=async(state:string,save=false)=>{
      await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      for(const side of ['a','b'] as const){
        const speaker=page.getByTestId(`speaker-${side}`),label=speaker.locator('.speaker-language');
        await expect(speaker).toHaveAttribute('aria-label',(side==='a'?a:b)==='ar'?'العربية':'English');
        // The blocking portrait sheet intentionally replaces the far visual
        // label and captions; its native region name/status remain available.
        if(state==='error'&&viewport.height>440&&side==='b'){await expect(label).toHaveCSS('visibility','hidden');await expect(speaker.locator('.speaker-status')).toHaveAttribute('role','status');}
        else await expect(label).toBeVisible();
      }
      const measured=await geometry(page);observations.push({state,...measured});expect(measured.overlaps,state).toEqual([]);
      for(const caption of measured.captions){expect(caption.box.y,`${state}: short caption starts inside viewport`).toBeGreaterThanOrEqual(caption.viewport.y-1);expect(caption.box.bottom,`${state}: complete short caption fits`).toBeLessThanOrEqual(caption.viewport.bottom+1);expect(caption.clipTop).toBeLessThanOrEqual(1);expect(caption.clipBottom).toBeLessThanOrEqual(1);}
      for(const control of measured.controls){expect(control.width).toBeGreaterThanOrEqual(48);expect(control.height).toBeGreaterThanOrEqual(control.className.includes('auto-indicator')?72:48);}
      for(const text of measured.text){expect(text.hitOwner,`${state}: ${text.side} ${text.kind} occluded`).toBe(true);if(text.kind==='status'){expect(text.rect.x).toBeGreaterThanOrEqual(text.bounds.x-1);expect(text.rect.right).toBeLessThanOrEqual(text.bounds.right+1);expect(text.rect.y).toBeGreaterThanOrEqual(text.bounds.y-1);expect(text.rect.bottom).toBeLessThanOrEqual(text.bounds.bottom+1);}}
      if(measured.manual){expect(measured.manualHit).toBe(true);expect(measured.manual.bottom).toBeLessThanOrEqual(viewport.height-34);expect(measured.manual.right).toBeLessThanOrEqual(viewport.width-viewport.right);expect(measured.manual.height).toBeGreaterThanOrEqual(viewport.height>440?72:48);}
      for(const side of ['a','b'] as const){const language=side==='a'?a:b;await expect(page.getByTestId(`speaker-${side}`)).toHaveAttribute('lang',language);await expect(page.getByTestId(`speaker-${side}`)).toHaveAttribute('dir',language==='ar'?'rtl':'ltr');}
      if(save){await mkdir(directory,{recursive:true});await page.screenshot({path:`${directory}/${key}-${state}.png`,animations:'disabled'});}
    };
    const phase=(value:string)=>expect(page.locator('.conversation')).toHaveAttribute('data-phase',value);
    try{await page.locator('.home-start').click();await phase('connecting');await inspect('connecting');}finally{release();}
    await phase('ready');await inspect('ready',true);
    for(const side of ['a','b'] as const){
      const source=side==='a'?a:b,target=side==='a'?b:a,before=fixture.nonzeroCount();await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before);await phase('listening');await inspect(`unknown-${side}`);
      fixture.source(target,source==='ar'?'أين المدخل؟':'Where is the entrance?',source);await expect(page.getByTestId(`source-${side}`)).toBeVisible();await inspect(`listening-${side}`);
      await fixture.voice(false);await phase('translating');await inspect(`translating-${side}`,side==='a');
      fixture.translate(target,'',target==='ar'?'المدخل على اليسار.':'The entrance is on the left.',source,8);await phase('speaking');await inspect(`speaking-${side}`,side==='b');
      if(side==='a'){await page.locator('.session-primary').click();await phase('paused');await inspect('paused',true);await page.locator('.session-primary').click();await phase('ready');await inspect('resumed');}
    }
    fixture.disconnect(a);await phase('error');await expect(page.locator('.manual-fallback')).toHaveCount(0);await inspect('error',true);
    await mkdir(directory,{recursive:true});await writeFile(`${directory}/${key}.json`,JSON.stringify({viewport,locale,pair:{a,b},safeBottom:34,observations},null,2)+'\n');
    await page.locator('.end-button').click();await expect(page.locator('.home-start')).toBeVisible();expect(blockedNetwork).toEqual([]);
  });
}
