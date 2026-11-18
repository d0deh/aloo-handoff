import {test,expect,type Page} from './browser-fixtures';
import {installFixture,startEnglish,configureGemini,chooseAuto,hold,ready} from './conversation-fixture';

const longEnglish='The station entrance is on the other side of the square. Walk past the pharmacy, turn left at the traffic lights, and wait beside the blue sign so I can meet you there.';
const longArabic='مدخل المحطة في الجهة الأخرى من الساحة. امشِ بجانب الصيدلية، ثم انعطف يساراً عند إشارة المرور وانتظر بالقرب من اللوحة الزرقاء حتى أتمكن من مقابلتك هناك.';

for(const layout of ['upright','face-to-face'] as const)for(const input of ['pointer','keyboard'] as const)test(`rapid ${input} tap pairs survive the ready commit in ${layout}`,async({page,blockedNetwork},testInfo)=>{
  await page.clock.install();const fixture=await installFixture(page);
  await page.addInitScript(layout=>{localStorage.setItem('alo.conversation-layout',layout);localStorage.setItem('alo.locale','en');localStorage.setItem('alo.consent.v1','yes');localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:'hold'}));},layout);
  await page.goto('/');await page.locator('.home-start').click();await ready(page);await page.locator('.speaker-a .hold-button').focus();
  await page.evaluate(input=>{
    const surface=document.querySelector<HTMLElement>('.conversation')!,button=document.querySelector<HTMLButtonElement>('.speaker-a .hold-button')!;
    const state={presses:0,releases:0};Reflect.set(window,'__readyPresses',state);
    const press=()=>{
      const pointerId=++state.presses;
      button.dispatchEvent(input==='pointer'?new PointerEvent('pointerdown',{bubbles:true,pointerId,pointerType:'touch',button:0}):new KeyboardEvent('keydown',{bubbles:true,key:' '}));
      queueMicrotask(()=>{button.dispatchEvent(input==='pointer'?new PointerEvent('pointerup',{bubbles:true,pointerId,pointerType:'touch',button:0}):new KeyboardEvent('keyup',{bubbles:true,key:' '}));state.releases++;});
    };
    // Start the next gesture immediately when ready is committed, before any
    // deferred passive effect. This exposes the race without timing sleeps.
    const observer=new MutationObserver(()=>{
      if(surface.dataset.phase==='listening'&&state.presses%2===1)press();
      if(surface.dataset.phase==='ready'){if(state.presses<20)press();else observer.disconnect();}
    });
    observer.observe(surface,{attributes:true,attributeFilter:['data-phase']});press();
  },input);
  await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__readyPresses').releases)).toBe(20);await ready(page);
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');expect(fixture.requests).toBe(1);expect(fixture.nonzeroCount()).toBe(0);
  await page.screenshot({path:testInfo.outputPath(`rapid-${input}-${layout}.png`)});
  await page.locator('.end-button').click();expect(blockedNetwork).toEqual([]);
});

test('a quick tap stays open, the second tap closes, and a long press releases without a second tap',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await startEnglish(page);
  const talk=page.locator('.speaker-a .hold-button'),mic=page.locator('.mic-state');
  await talk.click({delay:25});await expect(mic).toHaveText('Microphone live');
  await expect(page.getByTestId('listening-copy')).toHaveAttribute('lang','ar');
  await talk.click({delay:25});await ready(page);await expect(mic).toHaveText('Microphone off');
  expect(fixture.requests).toBe(1);expect(fixture.nonzeroCount()).toBe(0);
  await fixture.voice(true);await talk.click({delay:850});await fixture.voice(false);
  await expect.poll(fixture.nonzeroCount).toBeGreaterThan(0);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating',{timeout:1100});
  await expect(mic).toHaveText('Microphone off');expect(blockedNetwork).toEqual([]);
});

for(const layout of ['upright','face-to-face'] as const)test(`a 500 ms press still latches and offers a localized finish action in ${layout}`,async({page})=>{
  await installFixture(page);await page.addInitScript(layout=>localStorage.setItem('alo.conversation-layout',layout),layout);await startEnglish(page);
  await expect(page.locator('.conversation')).toHaveAttribute('data-layout',layout);
  const talk=page.locator('.speaker-a .hold-button');
  await talk.click({delay:500});
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await expect(talk).toHaveText('اضغط للإنهاء');
  await talk.click({delay:25});await ready(page);
  await expect(talk).toHaveText('العربية');
});

test('a tap with no speech closes by itself and shows the existing bilingual notice',async({page,blockedNetwork})=>{
  await page.clock.install();const fixture=await installFixture(page);await startEnglish(page);
  await page.locator('.speaker-a .hold-button').click({delay:25});await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await page.clock.fastForward(7100);await ready(page);
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  await expect(page.locator('.session-message [lang=en]')).toHaveText('No translated audio arrived. Try speaking again.');
  await expect(page.locator('.session-message [lang=ar]')).toBeVisible();
  expect(fixture.requests).toBe(1);expect(fixture.nonzeroCount()).toBe(0);expect(blockedNetwork).toEqual([]);
});

test('tap ends after speech goes quiet; streamed English stays left to right on the Arabic side',async({page,blockedNetwork})=>{
  const fixture=await installFixture(page);await startEnglish(page);
  await page.locator('.speaker-a .hold-button').click({delay:25});await expect(page.getByTestId('listening-copy')).toBeVisible();
  await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  fixture.source('en','The entrance is over there.','en');
  const source=page.getByTestId('source-a');
  await expect(source).toHaveText('The entrance is over there.');await expect(source).toHaveAttribute('lang','en');await expect(source).toHaveAttribute('dir','ltr');
  await expect(page.getByTestId('listening-copy')).toHaveCount(0);
  await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating',{timeout:4500});
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');
  fixture.translate('en','','The entrance is over there.','en',5);
  await expect(page.getByTestId('listener-translation')).toBeVisible();
  await page.locator('.speaker-b .hold-button').click({delay:25});
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  await expect(page.getByTestId('listener-translation')).toHaveCount(0);
  await expect(page.locator('.exchange-history .caption-source')).toHaveAttribute('dir','ltr');
  expect(fixture.requests).toBe(1);expect(blockedNetwork).toEqual([]);
});

for (const input of ['pointer','Enter'] as const) test(`closing with ${input} keeps waiting copy and opens the listener card`,async({page})=>{
  const fixture=await installFixture(page);await startEnglish(page);
  const button=page.locator('.speaker-b .hold-button');
  const tap=async()=>{if(input==='pointer')await button.click({delay:25});else{await button.focus();await page.keyboard.press(input);}};
  await tap();await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(1);
  fixture.source('ar','Can we meet after prayer?','en');
  await expect(page.getByTestId('source-b')).toHaveText('Can we meet after prayer?');
  await fixture.voice(false);await tap();
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  const wait=page.locator('.translation-wait');
  await expect(wait).toHaveAttribute('lang','ar');await expect(wait).toBeVisible();
  await expect(page.getByTestId('source-b')).toBeVisible();
  await expect(button).toHaveAttribute('aria-disabled','false');
  // After release the control returns to its resting tint while the translation is pending.
  await expect(button).toHaveCSS('background-color','rgb(29, 37, 47)');
  fixture.translate('ar','','ممكن نتقابل بعد الصلاة؟','en',2);
  await expect(page.getByTestId('listener-translation')).toHaveText('ممكن نتقابل بعد الصلاة؟');
});

test('320 px Arabic facing captions follow new text until the reader scrolls away',async({page})=>{
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));
  const fixture=await installFixture(page);await startEnglish(page);
  const button=page.locator('.speaker-b .hold-button');
  await button.click({delay:25});await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(1);
  await fixture.voice(false);await button.click({delay:25});
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('ar','','قابل سارة عند البوابة 12 الساعة 12:30. '.repeat(7),'en',3);
  const captions=page.locator('.speaker-a .captions');
  await expect(captions).toHaveAttribute('data-more-before','true');
  await expect(captions).toHaveAttribute('data-more-after','false');
  await captions.evaluate(node=>{node.scrollTop=0;node.dispatchEvent(new Event('scroll'));});
  await expect(captions).toHaveAttribute('data-more-after','true');
  const socket=fixture.sessions.find(session=>session.target==='ar')!.socket;
  socket.send(JSON.stringify({serverContent:{outputTranscription:{text:' اسأل عن الحافلة.',languageCode:'ar'}}}));
  await expect(captions).toContainText('اسأل عن الحافلة.');
  expect(await captions.evaluate(node=>node.scrollTop)).toBe(0);
});

for(const viewport of [{width:320,height:568},{width:844,height:390}])for(const language of ['ar','en'] as const)test(`rotated recovery clips resized caption lines before another animation frame ${language} ${viewport.width}`,async({page,blockedNetwork},testInfo)=>{
  await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('alo.conversation-layout','face-to-face'));
  const fixture=await installFixture(page);await configureGemini(page,language==='en'?{a:'ar',b:'en'}:{a:'en',b:'ar'});
  await page.locator('.home-start').click();await page.getByRole('button',{name:'Agree and start',exact:true}).click();await ready(page);await page.clock.install();
  await hold(page,page.locator('.speaker-a .hold-button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await fixture.voice(false);await page.keyboard.up('Space');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate(language,language==='en'?'أين المدخل؟':'Where is the entrance?',language==='en'?'Where is the entrance? Our appointment is at 12:30 (12 minutes).':'أين المدخل؟ الموعد الساعة 12:30 (١٢ دقيقة).',language==='en'?'ar':'en',.3);await ready(page);
  await page.clock.fastForward(600001);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
  await page.getByRole('button',{name:'Resume',exact:true}).click();await ready(page);
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+50));
  await page.evaluate(()=>window.__aloFixtureAudio.microphones.at(-1)!.getAudioTracks()[0].dispatchEvent(new Event('mute')));
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','paused');
  // The recovery copy changes the viewport. Inspect native hit ownership now,
  // without advancing an animation frame that could conceal stale clipping.
  const geometry=await page.locator('.speaker-b .captions').evaluate(element=>{
    const text=element.querySelector<HTMLElement>('.caption-main')!,style=getComputedStyle(text),context=document.createElement('canvas').getContext('2d')!;
    context.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const lines=new Map<number,boolean[]>();
    for(const word of text.textContent!.matchAll(/\S+/gu)){
      const range=document.createRange();range.setStart(text.firstChild!,word.index!);range.setEnd(text.firstChild!,word.index!+word[0].length);
      const metrics=context.measureText(word[0]);
      for(const rect of range.getClientRects()){
        // The far half reverses physical Y. Test actual glyph ink rather than
        // Arabic's taller font-metric box, which overlaps adjacent line boxes.
        const baseline=rect.bottom-metrics.fontBoundingBoxAscent,top=baseline-metrics.actualBoundingBoxDescent,bottom=baseline+metrics.actualBoundingBoxAscent,x=(rect.left+rect.right)/2;
        const samples=lines.get(rect.bottom)??[];samples.push(...[top+.5,(top+bottom)/2,bottom-.5].map(y=>document.elementFromPoint(x,y)===text));lines.set(rect.bottom,samples);
      }
    }
    return {rotation:getComputedStyle(element.closest('.speaker')!).transform,lines:[...lines.values()].map(samples=>({painted:samples.some(Boolean),complete:samples.every(Boolean)}))};
  });
  await page.screenshot({path:testInfo.outputPath(`recovery-${language}-${viewport.width}.png`)});
  await testInfo.attach('recovery-line-geometry',{body:JSON.stringify(geometry),contentType:'application/json'});
  expect(geometry.rotation).toBe('matrix(-1, 0, 0, -1, 0, 0)');
  expect(geometry.lines.some(line=>line.complete&&line.painted)).toBe(true);
  expect(geometry.lines.filter(line=>!line.complete&&line.painted)).toEqual([]);expect(blockedNetwork).toEqual([]);
});

for(const viewport of [{width:320,height:568},{width:375,height:812},{width:844,height:390},{width:1280,height:800}])for(const locale of ['ar','en'] as const)test(`upright history paints complete lines in the scroll event ${locale} ${viewport.width}`,async({page,blockedNetwork},testInfo)=>{
  await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});
  // The full matrix advances and resumes the clock before visiting history.
  // Native scroll must not wait for the next synthetic animation-frame tick.
  await page.clock.install();await page.clock.fastForward(673002);await page.clock.setSystemTime(Date.now());await page.clock.resume();
  await page.addInitScript(locale=>{
    localStorage.setItem('alo.locale',locale);localStorage.setItem('alo.consent.v1','yes');
    localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:'hold'}));
  },locale);
  const fixture=await installFixture(page);await page.goto('/');await page.locator('.home-start').click();await ready(page);
  for(const [side,source,target] of [['a',longArabic,longEnglish],['b',longEnglish,longArabic],['a','أين المدخل؟',Array(32).fill(longEnglish).join(' ')]] as const){
    const before=fixture.nonzeroCount();await hold(page,page.getByTestId(`speaker-${side}`).locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before+2);
    await fixture.voice(false);await page.keyboard.up('Space');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
    fixture.translate(side==='a'?'en':'ar',source,target,side==='a'?'ar':'en',.3);await ready(page);
    await expect(page.locator('.listener-view')).toBeVisible();await page.locator('.listener-text-box').focus();await page.keyboard.press('Escape');await expect(page.locator('.listener-view')).toHaveCount(0);
  }
  // A short source must not stretch to its adjacent long translation's grid
  // height, which would leave a colored rule through otherwise empty space.
  const shortSource=await page.getByTestId('source-a').evaluate(element=>({height:(element as HTMLElement).offsetHeight,line:parseFloat(getComputedStyle(element).lineHeight)}));
  expect(shortSource.height).toBeLessThanOrEqual(shortSource.line+1);
  const observations=[];
  for(const position of ['top','middle','bottom','top'] as const){
    const observation=await page.locator('.conversation-thread').evaluate((element,position)=>new Promise<{position:string;paragraphs:{hidden:boolean;clip:string;top:number;bottom:number;line:number;clipTop:number}[]}>(resolve=>{
      // Registered after the app's listener: capture this event's result before
      // any later RAF can conceal a stale-clip failure from the assertion.
      element.addEventListener('scroll',()=>resolve({position,paragraphs:Array.from(element.querySelectorAll<HTMLElement>('.caption-main,.caption-source')).map(text=>{
        const style=getComputedStyle(text),line=parseFloat(style.lineHeight),top=text.offsetTop-element.scrollTop,height=text.offsetHeight;
        const start=Math.max(0,Math.ceil(-top/line)*line),end=Math.min(height,Math.floor((element.clientHeight-top+.5)/line)*line);
        const inset=style.clipPath.replace(/^inset\(|\)$/g,'').split(/\s+/).map(parseFloat),clipTop=inset[0],clipBottom=inset[2]??inset[0];
        return{hidden:end<=start,clip:style.clipPath,top:top+clipTop,bottom:top+height-clipBottom-element.clientHeight,line,clipTop};
      })}),{once:true});
      const max=element.scrollHeight-element.clientHeight;element.scrollTop=position==='top'?0:position==='middle'?max/2:max;
    }),position);
    observations.push(observation);expect(observation.paragraphs.some(paragraph=>!paragraph.hidden)).toBe(true);
    for(const paragraph of observation.paragraphs){
      if(paragraph.hidden)expect(paragraph.clip).toBe('inset(50%)');
      else{expect(paragraph.top).toBeGreaterThanOrEqual(-.5);expect(paragraph.bottom).toBeLessThanOrEqual(.6);expect(Math.abs(paragraph.clipTop/paragraph.line-Math.round(paragraph.clipTop/paragraph.line))).toBeLessThan(.03);}
    }
    await page.screenshot({path:testInfo.outputPath(`history-${position}.png`),animations:'disabled'});
  }
  await testInfo.attach('history-scroll-geometry',{body:JSON.stringify(observations),contentType:'application/json'});expect(blockedNetwork).toEqual([]);
});

for(const layout of ['upright','face-to-face'] as const)test(`Hold interrupts playback in ${layout} and renews only a reused direction`,async({page,blockedNetwork})=>{
  await page.addInitScript(layout=>{
    localStorage.setItem('alo.conversation-layout',layout);
    const nodes=new Set<AudioBufferSourceNode>(),captureQueues:number[]=[];let stopped=0;
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer&&this.buffer.length>1){nodes.add(this);this.addEventListener('ended',()=>nodes.delete(this));}return start.apply(this,args);};
    AudioBufferSourceNode.prototype.stop=function(...args){if(nodes.delete(this))stopped++;return stop.apply(this,args);};
    const Worklet=window.AudioWorkletNode;
    window.AudioWorkletNode=class extends Worklet{constructor(context:BaseAudioContext,name:string,options?:AudioWorkletNodeOptions){super(context,name,options);if(name!=='alo-capture')return;const post=this.port.postMessage.bind(this.port);this.port.postMessage=(message,transfer)=>{if(message.enabled)captureQueues.push(nodes.size);if(Array.isArray(transfer))post(message,transfer);else post(message,transfer);};}};
    Object.defineProperty(window,'__holdTakeover',{value:()=>({active:nodes.size,stopped,captureQueues})});
  },layout);
  const fixture=await installFixture(page);await startEnglish(page);
  const a=page.getByTestId('speaker-a').locator('button'),b=page.getByTestId('speaker-b').locator('button');
  const translate=async(side:'a'|'b')=>{
    await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
    fixture.translate(side==='a'?'en':'ar',side==='a'?'أين المدخل؟':'Where is the entrance?',side==='a'?'Where is the entrance?':'أين المدخل؟',side==='a'?'ar':'en',8);
    await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');
    await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__holdTakeover')().active)).toBeGreaterThan(0);
  };
  await hold(page,a);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);await translate('a');
  await expect(b).toHaveAttribute('aria-disabled','false');await hold(page,b);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','listening');await expect(page.getByTestId('source-b')).toHaveCount(0);
  await expect(page.locator('.listener-overlay')).toHaveCount(0);await expect.poll(()=>fixture.countTarget('ar')).toBeGreaterThan(0);expect(fixture.requests).toBe(1);
  await translate('b');await hold(page,a);await expect.poll(()=>fixture.requests).toBe(2);
  await expect.poll(()=>fixture.sessions.length).toBe(3);const replacement=fixture.sessions[2];expect(replacement.target).toBe('en');
  await expect.poll(()=>replacement.nonzeroFrames).toBeGreaterThan(0);
  const probe=await page.evaluate(()=>Reflect.get(window,'__holdTakeover')() as {active:number;stopped:number;captureQueues:number[]});
  expect(probe.active).toBe(0);expect(probe.stopped).toBeGreaterThanOrEqual(2);expect(probe.captureQueues).toEqual([0,0,0]);expect(fixture.sessions).toHaveLength(3);
  await page.keyboard.up('Space');await fixture.voice(false);await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

test('delayed listener presentation preserves an interrupting keyboard focus',async({page,blockedNetwork})=>{
  await page.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window),pending=new Map<number,FrameRequestCallback>();let paused=false;
    window.requestAnimationFrame=callback=>{const id=request(time=>{if(paused)pending.set(id,callback);else callback(time);});return id;};
    window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id);};
    Object.defineProperty(window,'__listenerFrames',{value:{pause:()=>{paused=true;},resume:()=>{paused=false;const callbacks=Array.from(pending.values());pending.clear();for(const callback of callbacks)callback(performance.now());},count:()=>pending.size}});
  });
  const fixture=await installFixture(page);await startEnglish(page);
  await hold(page,page.getByTestId('speaker-a').locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  await page.evaluate(()=>Reflect.get(window,'__listenerFrames').pause());
  fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',8);
  await expect(page.locator('.conversation')).toHaveAttribute('data-phase','speaking');
  await expect.poll(()=>page.evaluate(()=>Reflect.get(window,'__listenerFrames').count())).toBeGreaterThan(0);
  await expect(page.locator('.listener-view')).toHaveCount(0);
  const next=page.getByTestId('speaker-b').locator('button');await next.focus();await expect(next).toBeFocused();
  await page.evaluate(()=>Reflect.get(window,'__listenerFrames').resume());
  await expect(page.locator('.listener-view')).toBeVisible();await expect(next).toBeFocused();
  await fixture.voice(true);await page.keyboard.down('Space');
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');await expect(page.locator('.listener-view')).toHaveCount(0);
  await expect.poll(()=>fixture.countTarget('ar')).toBeGreaterThan(0);
  await page.keyboard.up('Space');await fixture.voice(false);await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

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
  await hold(page,page.getByTestId('speaker-b').locator('button'));await expect.poll(()=>fixture.countTarget('ar')).toBeGreaterThan(2);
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
  expect(await page.locator('.auto-indicator:visible').evaluate(element=>getComputedStyle(element).backgroundColor)).toBe(await page.locator('.conversation').evaluate((element,side)=>{const sample=document.createElement('span');sample.style.color=`var(--fill-${side})`;element.append(sample);const color=getComputedStyle(sample).color;sample.remove();return color;},side));
  for(const viewport of [{width:320,height:568},{width:375,height:812},{width:844,height:390},{width:1280,height:800}]){
    await page.setViewportSize(viewport);
    const indicator=(await page.locator('.auto-indicator:visible').boundingBox())!,manual=(await page.locator('.manual-fallback').boundingBox())!;
    expect(indicator.x+indicator.width).toBeLessThanOrEqual(manual.x);
    expect(indicator.x).toBeGreaterThanOrEqual(0);expect(manual.x+manual.width).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({path:`test-results/layout-part1/auto-detected-${side}-${viewport.width}.png`,animations:'disabled'});
  }
});

for(const layout of ['upright','face-to-face'] as const)test(`Auto conflicting Finnish and Arabic signals recover explicitly in ${layout}`,async({page,blockedNetwork})=>{
  await page.addInitScript(layout=>{
    localStorage.setItem('alo.conversation-layout',layout);
    const nodes=new Set<AudioBufferSourceNode>();let started=0;
    const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer&&this.buffer.length>1){started++;nodes.add(this);this.addEventListener('ended',()=>nodes.delete(this));}return start.apply(this,args);};
    AudioBufferSourceNode.prototype.stop=function(...args){nodes.delete(this);return stop.apply(this,args);};
    Object.defineProperty(window,'__conflictPlayback',{value:()=>({started,active:nodes.size})});
  },layout);
  const fixture=await installFixture(page);await configureGemini(page,{a:'en',b:'ar'});
  await chooseAuto(page);await page.getByRole('button',{name:'Start conversation',exact:true}).click();await page.getByRole('button',{name:'Agree and start',exact:true}).click();
  await expect(page.locator('.mic-state')).toHaveText('Microphone live');await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(4);
  await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('ar','Where is the entrance?','أين المدخل؟','en',.3);
  await expect(page.getByTestId('translation-b')).toHaveText('أين المدخل؟');await expect(page.locator('.mic-state')).toHaveText('Microphone live');
  const firstOutput=await page.evaluate(()=>Reflect.get(window,'__conflictPlayback')() as {started:number;active:number});expect(firstOutput.started).toBeGreaterThan(0);expect(firstOutput.active).toBe(0);
  const previousInput=fixture.nonzeroCount();await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(previousInput+4);
  // Exact live failure metadata: Arabic-target stream identifies Arabic;
  // English-target stream labels the same next utterance as Finnish.
  fixture.source('ar','أين المدخل؟','ar');fixture.translate('en','أين المدخل؟','The entrance is over there.','fi',3);
  const sheet=page.locator('.recovery-sheet'),manual=sheet.getByRole('button',{name:'Use tap to talk',exact:true});
  await expect(sheet.getByText('Speaker not identified.',{exact:true})).toBeVisible();await expect(sheet.getByText('لم يتضح المتحدث.',{exact:true})).toBeVisible();
  await expect(manual).toBeVisible();await expect(manual).toBeEnabled();await expect(manual.locator('[lang=en]')).toHaveText('Use tap to talk');await expect(manual.locator('[lang=ar]')).toHaveText('استخدم الضغط للتحدث');
  await expect(page.locator('.mic-state')).toHaveText('Microphone off');await expect(page.locator('.conversation')).toHaveAttribute('data-phase','ready');
  const inputAtStop=fixture.nonzeroCount();
  fixture.translate('en','late source','late translation','ar',3);fixture.translate('ar','late source','ترجمة متأخرة','en',3);
  // Observe a full capture-packet interval with input still present and queued
  // late provider output; neither capture nor native playback may restart.
  await page.waitForTimeout(350);
  expect(fixture.nonzeroCount()).toBe(inputAtStop);expect(await page.evaluate(()=>Reflect.get(window,'__conflictPlayback')())).toEqual(firstOutput);
  await expect(page.locator('.conversation')).not.toContainText('late translation');await expect(page.locator('.conversation')).not.toContainText('ترجمة متأخرة');await expect(sheet).toBeVisible();
  const bounds=(await manual.boundingBox())!,viewport=page.viewportSize()!;expect(bounds.y).toBeGreaterThanOrEqual(0);expect(bounds.y+bounds.height).toBeLessThanOrEqual(viewport.height);
  await page.screenshot({path:`test-results/layout-part2/auto-conflict-${layout}.png`,animations:'disabled'});
  await fixture.voice(false);await manual.click();await ready(page);await expect(page.locator('.conversation')).toHaveAttribute('data-mode','hold');await expect(sheet).toHaveCount(0);
  await expect.poll(()=>fixture.sessions.length).toBe(4);const manualSession=[...fixture.sessions].reverse().find(session=>session.target==='en')!;
  await hold(page,page.getByTestId('speaker-b').locator('button'));await expect.poll(()=>manualSession.nonzeroFrames).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟','The entrance is over there.','ar',.3);await expect(page.getByTestId('translation-a')).toHaveText('The entrance is over there.');await ready(page);
  await page.getByRole('button',{name:'End',exact:true}).click();expect(blockedNetwork).toEqual([]);
});

test('oversized listener text scrolls in whole readable lines without covering talk controls',async({page})=>{
  await page.setViewportSize({width:320,height:568});const fixture=await installFixture(page);await startEnglish(page);
  await hold(page,page.getByTestId('speaker-a').locator('button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);await expect(page.locator('.conversation')).toHaveAttribute('data-phase','translating');
  fixture.translate('en','أين المدخل؟',longEnglish.repeat(8),'ar',.5);
  const box=page.locator('.listener-text-box');await expect(box).toHaveAttribute('data-overflow','true');
  await expect(page.getByTestId('speaker-a').locator('button')).toBeFocused();await box.focus();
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
    // Re-measuring natural leading temporarily shortens a long caption. Keep
    // its end position when ResizeObserver classifies the final overflow again.
    const endPosition=await scroller.evaluate(element=>{const position=element.scrollTop;element.style.paddingBlockStart='1px';return position;});
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
    expect(await scroller.evaluate(element=>element.scrollTop)).toBe(endPosition);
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
