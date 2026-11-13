import {test,expect,type Page} from './browser-fixtures';
import {installFixture,startEnglish,hold} from './conversation-fixture';

async function showTranslation(page:Page,text:string,language:'en'|'ar'='en'){
  await page.emulateMedia({reducedMotion:'reduce'});
  const fixture=await installFixture(page);await startEnglish(page);
  await hold(page,page.getByTestId(language==='en'?'speaker-a':'speaker-b').locator('.hold-button'));
  await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate(language,language==='en'?'أين المدخل؟':'Where is the entrance?',text,language==='en'?'ar':'en',.5);
  await expect(page.getByTestId('listener-translation')).toHaveText(text);
  await page.evaluate(()=>document.fonts.ready);
  return fixture;
}

async function readerGeometry(page:Page){
  return page.getByTestId('listener-translation').evaluate(element=>{
    const box=element.parentElement!,bounds=box.getBoundingClientRect(),node=element.firstChild!;
    const words=Array.from(element.textContent!.matchAll(/\p{L}[\p{L}\p{M}]*/gu),match=>{
      const range=document.createRange();range.setStart(node,match.index!);range.setEnd(node,match.index!+match[0].length);
      const rects=Array.from(range.getClientRects());
      return{word:match[0],lines:new Set(rects.map(rect=>Math.round(rect.top))).size,inside:rects.every(rect=>rect.left>=bounds.left-1&&rect.right<=bounds.right+1)};
    });
    const style=getComputedStyle(element);
    return{words,font:parseFloat(style.fontSize),wrap:style.overflowWrap,overflow:box.dataset.overflow,scrollWidth:element.scrollWidth,availableWidth:box.clientWidth,dir:style.direction};
  });
}

for(const viewport of [{width:320,height:568},{width:375,height:812}])for(const text of ['Where is the entrance?','My appointment is tomorrow morning at ten.']){
  test(`listener keeps ordinary English words whole at ${viewport.width}: ${text}`,async({page,blockedNetwork})=>{
    await page.setViewportSize(viewport);await showTranslation(page,text);
    const geometry=await readerGeometry(page);
    expect(geometry.words.every(word=>word.lines===1&&word.inside),JSON.stringify(geometry)).toBe(true);
    expect(geometry.font).toBeGreaterThanOrEqual(24);expect(geometry.overflow).toBe('false');
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.availableWidth);
    await page.screenshot({path:`test-results/layout-part5/listener-${text.includes('appointment')?'appointment':'entrance'}-${viewport.width}.png`,animations:'disabled'});
    await page.locator('.end-button').click();expect(blockedNetwork).toEqual([]);
  });
}

test('listener breaks an oversized token only at the readable floor and refits after widening',async({page,blockedNetwork})=>{
  await page.setViewportSize({width:320,height:568});
  await showTranslation(page,'supercalifragilisticexpialidocious'.repeat(3));
  let geometry=await readerGeometry(page);
  expect(geometry.font).toBe(24);expect(geometry.wrap).toBe('anywhere');expect(geometry.words[0].lines).toBeGreaterThan(1);
  expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.availableWidth);
  await page.screenshot({path:'test-results/layout-part5/listener-token-320.png',animations:'disabled'});
  await page.setViewportSize({width:1280,height:800});
  await expect.poll(async()=>{const value=await readerGeometry(page);return value.words[0].lines;}).toBe(1);
  geometry=await readerGeometry(page);expect(geometry.wrap).toBe('normal');expect(geometry.words[0].inside).toBe(true);
  await page.screenshot({path:'test-results/layout-part5/listener-token-1280.png',animations:'disabled'});
  await page.locator('.end-button').click();expect(blockedNetwork).toEqual([]);
});

test('listener preserves joined RTL word boundaries when its width changes',async({page,blockedNetwork})=>{
  await page.setViewportSize({width:320,height:568});
  await showTranslation(page,'موعدي غداً الساعة العاشرة صباحاً.','ar');
  for(const viewport of [{width:320,height:568},{width:375,height:812}]){
    await page.setViewportSize(viewport);
    await expect.poll(async()=>{const geometry=await readerGeometry(page);return geometry.words.every(word=>word.lines===1&&word.inside);}).toBe(true);
    const geometry=await readerGeometry(page);expect(geometry.dir).toBe('rtl');expect(geometry.font).toBeGreaterThanOrEqual(24);
    expect(geometry.overflow).toBe('false');
    await page.screenshot({path:`test-results/layout-part5/listener-ar-${viewport.width}.png`,animations:'disabled'});
  }
  await page.locator('.end-button').click();expect(blockedNetwork).toEqual([]);
});

// Range boxes and browser hit testing exercise the painted result. They do not
// reproduce the app's line-height/clip calculation or require a particular inset.
async function paintedReaderLines(page:Page){
  return page.getByTestId('listener-translation').evaluate(text=>{
    const box=text.parentElement!,style=getComputedStyle(text),canvas=document.createElement('canvas'),context=canvas.getContext('2d')!;
    const font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;context.font=font;
    const ink=new Map<string,Array<[number,number]>>();
    const lines=new Map<number,{top:number;bottom:number;left:number;right:number;anchor:[number,number];samples:boolean[]}>();
    for(const word of text.textContent!.matchAll(/\S+/gu)){
      const range=document.createRange();range.setStart(text.firstChild!,word.index!);range.setEnd(text.firstChild!,word.index!+word[0].length);
      let points=ink.get(word[0]);
      if(!points){
        context.font=font;const metrics=context.measureText(word[0]);
        canvas.width=Math.ceil(metrics.width)+8;canvas.height=Math.ceil(metrics.fontBoundingBoxAscent+metrics.fontBoundingBoxDescent)+8;
        context.font=font;context.direction=style.direction==='rtl'?'rtl':'ltr';context.textAlign='left';
        context.fillText(word[0],4,4+metrics.fontBoundingBoxAscent);
        const pixels=context.getImageData(0,0,canvas.width,canvas.height).data,columns=[];
        for(let x=0;x<canvas.width;x++){
          const ys=[];for(let y=0;y<canvas.height;y++)if(pixels[(y*canvas.width+x)*4+3]>=128)ys.push(y);
          if(ys.length)columns.push({x,ys});
        }
        points=[];
        for(const fraction of [.2,.5,.8]){
          const column=columns[Math.floor((columns.length-1)*fraction)];if(!column)continue;
          for(const index of [0,Math.floor((column.ys.length-1)/2),column.ys.length-1])points.push([column.x-4+.5,column.ys[index]-4+.5]);
        }
        ink.set(word[0],points);
      }
      for(const rect of range.getClientRects()){
        // Arabic's font metric box extends beyond the actual glyph ink and can
        // overlap an adjacent line. Sample actual rasterized glyph points, not
        // empty space at a bounding-box corner or the app's clipping formula.
        const positions=points.map(([x,y])=>[rect.left+x,rect.top+y] as [number,number]);
        if(!positions.length)continue;
        const top=Math.min(...positions.map(point=>point[1])),bottom=Math.max(...positions.map(point=>point[1]));
        const samples=positions.map(([x,y])=>{
          const hit=document.elementFromPoint(x,y);return hit===text||!!hit&&text.contains(hit);
        });
        const line=lines.get(rect.top)??{top,bottom,left:rect.left,right:rect.right,anchor:positions[4]??positions[0],samples:[]};
        line.top=Math.min(line.top,top);line.bottom=Math.max(line.bottom,bottom);line.left=Math.min(line.left,rect.left);line.right=Math.max(line.right,rect.right);line.samples.push(...samples);lines.set(rect.top,line);
      }
    }
    return{scrollTop:box.scrollTop,font:parseFloat(style.fontSize),direction:style.direction,
      partial:[...lines.values()].filter(line=>line.samples.some(Boolean)&&!line.samples.every(Boolean)),visible:[...lines.values()].filter(line=>line.samples.every(Boolean))};
  });
}

async function exposedHistory(page:Page){
  return page.locator('.conversation-thread').evaluate(thread=>{
    if(!(thread instanceof HTMLElement))throw new Error('Conversation history must be an HTML element');
    const previous=thread.inert;thread.inert=false;
    try{
      const exposed:string[]=[];
      for(const text of thread.querySelectorAll<HTMLElement>('.caption-main,.caption-source')){
        if(!text.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
        const range=document.createRange();range.selectNodeContents(text);
        const points:Array<[number,number]>=[];
        for(const rect of range.getClientRects())if(rect.bottom>0&&rect.top<innerHeight){
          const x=rect.left+Math.min(10,rect.width/2);
          points.push([x,rect.top+1],[x,(rect.top+rect.bottom)/2],[x,rect.bottom-1]);
        }
        const rect=text.getBoundingClientRect(),style=getComputedStyle(text);
        // Include the colored side rule, which previously leaked below the reader.
        const borderX=parseFloat(style.borderLeftWidth)>0?rect.left+.5:parseFloat(style.borderRightWidth)>0?rect.right-.5:null;
        if(borderX!==null)for(let y=Math.max(.5,rect.top+.5);y<Math.min(innerHeight,rect.bottom);y+=1)points.push([borderX,y]);
        if(points.some(([x,y])=>{const hit=document.elementFromPoint(x,y);return hit===text||!!hit&&text.contains(hit);}))exposed.push(text.className);
      }
      return exposed;
    }finally{thread.inert=previous;}
  });
}

for(const viewport of [{width:320,height:568},{width:375,height:812},{width:844,height:390},{width:1280,height:800}])for(const language of ['en','ar'] as const){
  test(`listener paints complete scroll edges and conceals history ${language} ${viewport.width}`,async({page,blockedNetwork},testInfo)=>{
    await page.setViewportSize(viewport);
    // The deployed matrix advances/resumes its fake clock before reader states.
    // Scroll paint must remain correct with that history as well as native input.
    await page.clock.install();await page.clock.fastForward(673002);await page.clock.setSystemTime(Date.now());await page.clock.resume();
    const short=language==='en'?'Where is the entrance?':'أين المدخل؟';
    const sentence=language==='en'?'The station entrance is on the other side of the square. Walk past the pharmacy, turn left at the traffic lights, and wait beside the blue sign so I can meet you there.':'مدخل المحطة في الجهة الأخرى من الساحة. امشِ بجانب الصيدلية، ثم انعطف يساراً عند إشارة المرور وانتظر بالقرب من اللوحة الزرقاء حتى أتمكن من مقابلتك هناك.';
    const fixture=await showTranslation(page,short,language);
    const reader=page.locator('.listener-text-box'),history=page.locator('.conversation-thread');
    await reader.focus();await expect(reader).toBeFocused();await page.keyboard.press('Escape');
    await expect(page.locator('.listener-view')).toHaveCount(0);await expect(history).toContainText(short);
    const next=async(text:string)=>{
      const before=fixture.nonzeroCount();await hold(page,page.getByTestId(language==='en'?'speaker-a':'speaker-b').locator('.hold-button'));
      await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before+2);await page.keyboard.up('Space');await fixture.voice(false);
      await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
      fixture.translate(language,language==='en'?'أين المدخل؟':'Where is the entrance?',text,language==='en'?'ar':'en',.3);
      await expect(page.getByTestId('listener-translation')).toHaveText(text);await page.evaluate(()=>document.fonts.ready);
    };
    const passage=Array(32).fill(sentence).join(' ');await next(passage);
    await expect(reader).toHaveAttribute('data-overflow','true');await reader.focus();await expect(reader).toBeFocused();
    const observations=[];
    for(const step of ['native-offset','page-down','page-down-reset','near-bottom'] as const){
      if(step==='page-down'){
        const before=await reader.evaluate(element=>element.scrollTop);await page.keyboard.press('PageDown');
        await expect.poll(()=>reader.evaluate(element=>element.scrollTop)).toBeGreaterThan(before+20);
      }else if(step==='page-down-reset'){
        await page.keyboard.press('PageDown');await reader.evaluate(element=>{element.scrollTop=0;});
      }else await reader.evaluate((element,step)=>{element.scrollTop=step==='native-offset'?17:element.scrollHeight-element.clientHeight-11;},step);
      // Native smooth keyboard scrolling must settle before edge measurements.
      await expect.poll(async()=>{const first=await reader.evaluate(element=>element.scrollTop);await page.waitForTimeout(60);return (await reader.evaluate(element=>element.scrollTop))===first;}).toBe(true);
      const geometry=await paintedReaderLines(page),leaks=await exposedHistory(page);observations.push({step,geometry,leaks});
      await page.screenshot({path:testInfo.outputPath(`reader-${step}.png`),animations:'disabled'});
      expect.soft(geometry.partial,`${step}: partially painted text range`).toEqual([]);
      expect.soft(geometry.visible.length,`${step}: readable content`).toBeGreaterThan(0);
      expect.soft(leaks,`${step}: underlying history paint`).toEqual([]);
      if(step==='page-down-reset')expect.soft(geometry.scrollTop,'PageDown must not override an explicit reset after the key event').toBe(0);
      expect(geometry.font).toBeGreaterThanOrEqual(24);expect(geometry.direction).toBe(language==='ar'?'rtl':'ltr');
    }
    await testInfo.attach('reader-edge-observations',{body:JSON.stringify(observations),contentType:'application/json'});
    // Real pointer selection must survive its resulting click; Escape remains
    // available with focus explicitly in this non-modal reading region.
    const visible=(await paintedReaderLines(page)).visible[0],[x,y]=visible.anchor;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(Math.max(visible.left+2,Math.min(visible.right-2,x+(language==='ar'?-100:100))),y,{steps:6});await page.mouse.up();
    await expect.poll(()=>page.evaluate(()=>window.getSelection()?.toString().length??0)).toBeGreaterThan(0);
    if(viewport.width===320&&language==='en'){
      const nativeSelectionKeys=await reader.evaluate(element=>{
        const selection=window.getSelection()!,selected=selection.toString(),saved=selection.getRangeAt(0).cloneRange(),prevented:string[]=[];
        // Synthetic events isolate handler cancellation; real pointer selection
        // above establishes that this reader can select actual rendered text.
        for(const key of ['ArrowDown','PageDown','End'])if(!element.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true})))prevented.push(`selected:${key}`);
        const unchanged=selection.toString()===selected;selection.removeAllRanges();
        for(const options of [{key:'ArrowDown',shiftKey:true},{key:'End',shiftKey:true},{key:'Home',ctrlKey:true},{key:'End',metaKey:true}]){
          if(!element.dispatchEvent(new KeyboardEvent('keydown',{...options,bubbles:true,cancelable:true})))prevented.push(`modified:${options.key}`);
        }
        selection.addRange(saved);return{prevented,unchanged};
      });
      expect(nativeSelectionKeys).toEqual({prevented:[],unchanged:true});
    }
    await expect(page.locator('.listener-view')).toBeVisible();await page.keyboard.press('Escape');
    await expect(page.locator('.listener-view')).toHaveCount(0);await expect(history).toBeVisible();
    await expect(history.locator('.exchange-history')).toContainText(short);
    await expect(history.locator('.current-exchange .caption-main')).toHaveText(passage);
    await expect.poll(async()=> (await exposedHistory(page)).length).toBeGreaterThan(0);
    await page.evaluate(()=>window.getSelection()?.removeAllRanges());await next(short);
    await page.locator('.listener-view').click({position:{x:8,y:8}});await expect(page.locator('.listener-view')).toHaveCount(0);
    await expect(history).toBeVisible();await page.locator('.end-button').click();expect(blockedNetwork).toEqual([]);
  });
}
