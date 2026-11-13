import {test,expect,type Page} from './browser-fixtures';
import {installFixture,hold} from './conversation-fixture';
import {DEFAULT_SETTINGS,LAYOUT_STORAGE_KEY,SETTINGS_STORAGE_KEY} from '../src/core/settings';

async function preferences(page:Page,locale:'ar'|'en'='en'){
  await page.addInitScript(({locale,settings,key})=>{
    localStorage.setItem('alo.locale',locale);
    localStorage.setItem('alo.consent.v1','yes');
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(settings));
  },{locale,settings:DEFAULT_SETTINGS,key:SETTINGS_STORAGE_KEY});
}

async function start(page:Page){
  await page.locator('.home-start').click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
}

test('upright is default; choosing face-to-face survives End and reload without changing provider settings',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await preferences(page);
  await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();
  const saved=await page.evaluate(key=>localStorage.getItem(key),SETTINGS_STORAGE_KEY);
  await start(page);await expect(page.locator('.conversation')).toHaveAttribute('data-layout','upright');
  await page.locator('.layout-switch').click();
  await expect(page.locator('.conversation')).toHaveAttribute('data-layout','face-to-face');
  expect(fixture.requests).toBe(1);
  expect(await page.evaluate(key=>localStorage.getItem(key),LAYOUT_STORAGE_KEY)).toBe('face-to-face');
  expect(await page.evaluate(key=>localStorage.getItem(key),SETTINGS_STORAGE_KEY)).toBe(saved);
  await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('.home-start')).toBeFocused();
  await page.reload();await expect(page.locator('.home-start')).toBeEnabled();await start(page);
  await expect(page.locator('.conversation')).toHaveAttribute('data-layout','face-to-face');
  expect(fixture.requests).toBe(2);
  await page.locator('.layout-switch').click();await expect(page.locator('.conversation')).toHaveAttribute('data-layout','upright');
  expect(await page.evaluate(key=>localStorage.getItem(key),LAYOUT_STORAGE_KEY)).toBe('upright');
  expect(blockedNetwork).toEqual([]);
});

test('denied layout storage retains a usable upright default and permits an in-memory switch',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await preferences(page);
  await page.addInitScript(key=>{
    const read=Storage.prototype.getItem,write=Storage.prototype.setItem;
    Storage.prototype.getItem=function(name){if(name===key)throw new DOMException('Fixture denied','SecurityError');return read.call(this,name);};
    Storage.prototype.setItem=function(name,value){if(name===key)throw new DOMException('Fixture full','QuotaExceededError');return write.call(this,name,value);};
  },LAYOUT_STORAGE_KEY);
  await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();await start(page);
  await expect(page.locator('.conversation')).toHaveAttribute('data-layout','upright');
  await page.locator('.layout-switch').click();await expect(page.locator('.conversation')).toHaveAttribute('data-layout','face-to-face');
  expect(fixture.requests).toBe(1);
  await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('.home-start')).toBeFocused();
  expect(blockedNetwork).toEqual([]);
});

test('explicit Reconnect retains the active exchange in memory until End',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await preferences(page);
  await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();await start(page);
  await hold(page,page.getByTestId('speaker-a').locator('.hold-button'));
  await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await fixture.voice(false);await page.keyboard.up('Space');
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',2);
  await expect(page.getByTestId('translation-b')).toHaveText('Where is the entrance?');
  fixture.disconnect('en');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','error');
  await page.locator('.sheet-action').click();await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
  await expect(page.locator('.exchange-history .exchange')).toHaveCount(1);
  await expect(page.locator('.exchange-history')).toContainText('أين المدخل؟');
  await expect(page.locator('.exchange-history')).toContainText('Where is the entrance?');
  expect(fixture.requests).toBe(2);
  expect(await page.evaluate(()=>JSON.stringify({...localStorage}))).not.toContain('Where is the entrance?');
  await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('.home-start')).toBeFocused();
  await start(page);await expect(page.locator('.exchange-history .exchange')).toHaveCount(0);
  expect(blockedNetwork).toEqual([]);
});

for(const viewport of [{width:320,height:568},{width:375,height:812},{width:844,height:390},{width:1280,height:800}])for(const locale of ['ar','en'] as const){
  test(`Home fits ${viewport.width}x${viewport.height} in ${locale} and gives wide screens two comfortable columns`,async({page,blockedNetwork})=>{
    await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
    await installFixture(page);await preferences(page,locale);await page.goto('/');
    await expect(page.locator('.home-start')).toBeEnabled();
    await page.evaluate(()=>document.fonts.ready);
    const geometry=await page.locator('.home').evaluate(element=>{
      const rect=(node:Element)=>{const box=node.getBoundingClientRect();return{x:box.x,y:box.y,width:box.width,height:box.height,right:box.right,bottom:box.bottom};};
      const start=element.querySelector('.home-start')!;
      const range=document.createRange();range.selectNodeContents(start);
      const textLines=[...new Set(Array.from(range.getClientRects()).filter(box=>box.width>25).map(box=>Math.round(box.y)))];
      return{home:rect(element),tiles:Array.from(element.querySelectorAll('.language-tile'),rect),start:rect(start),textLines,
        width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
        controls:Array.from(element.querySelectorAll('button,a'),rect)};
    });
    expect(geometry.width).toBeLessThanOrEqual(viewport.width);
    expect(geometry.height).toBeLessThanOrEqual(viewport.height);
    for(const box of geometry.controls){
      expect(box.width).toBeGreaterThanOrEqual(48);expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.x).toBeGreaterThanOrEqual(0);expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(viewport.width);expect(box.bottom).toBeLessThanOrEqual(viewport.height);
    }
    if(viewport.width>=700){
      expect(geometry.home.width).toBeGreaterThanOrEqual(viewport.width*.9);
      expect(Math.abs(geometry.tiles[0].y-geometry.tiles[1].y)).toBeLessThan(1);
      expect(geometry.tiles[0].width).toBeGreaterThan(viewport.width*.35);
      expect(geometry.textLines).toHaveLength(1);
      expect(geometry.start.y).toBeGreaterThanOrEqual(geometry.tiles[0].bottom);
    }else expect(geometry.tiles[1].y).toBeGreaterThan(geometry.tiles[0].bottom);
    await page.screenshot({path:`test-results/layout-part1/home-${locale}-${viewport.width}.png`,animations:'disabled'});
    expect(blockedNetwork).toEqual([]);
  });
}

for(const reduced of [false,true])test(`Home tiles morph to upright talk buttons; reduced motion ${reduced}`,async({page,blockedNetwork})=>{
  await page.setViewportSize({width:375,height:812});await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
  await installFixture(page);await preferences(page);
  await page.addInitScript(()=>{
    const original=Element.prototype.animate;
    const records:{id:string;isTalk:boolean;transform:string;duration:number}[]=[];
    Object.defineProperty(window,'__layoutLaunch',{value:records});
    Element.prototype.animate=function(keyframes,options){
      if(typeof options==='object'&&options.id?.startsWith('home-to-talk-'))records.push({id:options.id,isTalk:this.matches('.speaker .hold-button'),transform:String(Array.isArray(keyframes)?keyframes[0].transform:''),duration:Number(options.duration)});
      return original.call(this,keyframes,options);
    };
  });
  await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();await start(page);
  const launches=await page.evaluate(()=>Reflect.get(window,'__layoutLaunch') as {id:string;isTalk:boolean;transform:string;duration:number}[]);
  if(reduced)expect(launches).toEqual([]);
  else{
    expect(launches.map(value=>value.id).sort()).toEqual(['home-to-talk-a','home-to-talk-b']);
    for(const launch of launches){expect(launch.isTalk).toBe(true);expect(launch.transform).toMatch(/^translate\([-\d.]+px,[-\d.]+px\) scale\([\d.]+,[\d.]+\)$/);expect(launch.duration).toBe(220);}
  }
  expect(blockedNetwork).toEqual([]);
});
