import {expect} from './browser-fixtures';
import {hold} from './conversation-fixture';
import {panelCopy} from '../src/core/panel-copy';
import type {MatrixHarness} from './redesign-matrix.spec';

const text={
  en:'The station entrance is on the other side of the square. Walk past the pharmacy, turn left at the traffic lights, and wait beside the blue sign so I can meet you there.',
  ar:'مدخل المحطة في الجهة الأخرى من الساحة. امشِ بجانب الصيدلية، ثم انعطف يساراً عند إشارة المرور وانتظر بالقرب من اللوحة الزرقاء حتى أتمكن من مقابلتك هناك.',
};
export const layoutHoldStates=['held','switched-held','waiting','switched-waiting','playing','switched-playing','paused','switched-paused','long-translation-en','long-translation-ar'];
export const uprightStates=['listener-dismissed','thread-history-top','thread-history-bottom','listener-oversized-top','listener-oversized-scrolled'];
export const layoutAutoStates=['idle','unknown-listening','listening-a','waiting-a','playing-b','paused','listening-b','waiting-b','playing-a','long-captions','muted-replay','speaker-not-identified','empty-turn','speaking-limit','idle-pause','no-signal','connection-error','mic-denied','rate-limit','daily-limit','provider-error'];

function controls(h:MatrixHarness){
  const {page,options}=h,ar=options.locale==='ar';
  const labels=ar?{end:'إنهاء',pause:'إيقاف مؤقت',resume:'متابعة',replay:'إعادة الصوت',mute:'كتم صوت الترجمة',unmute:'تشغيل صوت الترجمة',consent:'أوافق وأبدأ',auto:'تلقائي'}:{end:'End',pause:'Pause',resume:'Resume',replay:'Replay',mute:'Mute translated audio',unmute:'Unmute translated audio',consent:'Agree and start',auto:'Auto'};
  const conversation=page.locator('.conversation');
  const phase=(value:string)=>expect(conversation).toHaveAttribute('data-phase',value);
  const click=(label:string)=>page.getByRole('button',{name:label,exact:true}).click();
  const start=async()=>{await page.locator('.home-start').click();await expect(page.locator('.conversation,.consent-facts')).toBeVisible();if(await page.locator('.consent-facts').isVisible())await click(labels.consent);await phase('ready');};
  const end=async()=>{await click(labels.end);await expect(page.locator('.home-start')).toBeFocused();};
  return{labels,conversation,phase,click,start,end};
}

// Complements the existing shared shell/recovery matrix with the new reading,
// memory-thread and same-element transitions. No model or provider is contacted.
export async function runLayoutStates(h:MatrixHarness){
  const {page,fixture,options,capture}=h,{labels,conversation,phase,click,start,end}=controls(h);
  const shot=(state:string,layout=options.layout)=>capture(`layout-${state}`,{fullPage:false,layout});
  const other=options.layout==='upright'?'face-to-face':'upright';
  const switchTo=async(layout:typeof options.layout)=>{await page.locator('.layout-switch').click();await expect(conversation).toHaveAttribute('data-layout',layout);};
  await page.goto('/');await start();
  const talk=page.locator('.speaker-a .hold-button'),bounds=(await talk.boundingBox())!;
  const finger={pointerId:71,pointerType:'touch',button:0,clientX:bounds.x+bounds.width/2,clientY:bounds.y+bounds.height/2};
  const beforeHeld=fixture.nonzeroCount();await fixture.voice(true);await talk.dispatchEvent('pointerdown',finger);await phase('listening');await expect.poll(fixture.nonzeroCount).toBeGreaterThan(beforeHeld);
  fixture.source('en','أين المدخل؟','ar');await expect(page.getByTestId('source-a')).toHaveText('أين المدخل؟');await shot('held');
  await switchTo(other);await talk.dispatchEvent('pointermove',{...finger,clientX:finger.clientX+1});await phase('listening');await shot('switched-held',other);await switchTo(options.layout);
  await talk.dispatchEvent('pointerup',finger);await fixture.voice(false);await phase('translating');await shot('waiting');
  await switchTo(other);await phase('translating');await shot('switched-waiting',other);await switchTo(options.layout);
  fixture.translate('en','','Where is the entrance?','ar',8);await phase('speaking');await shot('playing');
  await switchTo(other);await phase('speaking');await shot('switched-playing',other);await switchTo(options.layout);
  await click(labels.pause);await phase('paused');await shot('paused');await switchTo(other);await shot('switched-paused',other);await switchTo(options.layout);
  await click(labels.resume);await phase('ready');
  for(const side of ['a','b'] as const){
    const target=side==='a'?'en':'ar',source=side==='a'?'ar':'en',before=fixture.nonzeroCount();
    await hold(page,page.locator(`.speaker-${side} .hold-button`));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before);
    await fixture.voice(false);await page.keyboard.up('Space');await phase('translating');
    fixture.translate(target,text[source],text[target],source,.3);await phase('ready');
    await shot(`long-translation-${target}`);
    if(options.layout==='upright'){await expect(page.getByTestId('listener-translation')).toHaveText(text[target]);await page.locator('.listener-text-box').focus();await page.keyboard.press('Escape');await expect(page.locator('.listener-view')).toHaveCount(0);}
  }
  if(options.layout==='upright'){
    await expect(page.locator('.exchange-history .exchange')).not.toHaveCount(0);await shot('listener-dismissed');
    const before=fixture.nonzeroCount();await hold(page,page.locator('.speaker-a .hold-button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before);
    await fixture.voice(false);await page.keyboard.up('Space');await phase('translating');
    // Deliberately exceed even the 1280px reader at its minimum type size;
    // realistic long sentences above are allowed to fit without scrolling.
    fixture.translate('en','أين المدخل؟',Array(32).fill(text.en).join(' '),'ar',.3);await phase('ready');
    const reader=page.locator('.listener-text-box');await expect(reader).toHaveAttribute('data-overflow','true');await shot('listener-oversized-top');
    await reader.focus();await expect(reader).toBeFocused();await page.keyboard.press('PageDown');await expect.poll(()=>reader.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);await shot('listener-oversized-scrolled');
    await page.keyboard.press('Escape');await expect(page.locator('.listener-view')).toHaveCount(0);
    const thread=page.locator('.conversation-thread');await thread.evaluate(element=>{element.scrollTop=0;});await shot('thread-history-top');
    await thread.evaluate(element=>{element.scrollTop=element.scrollHeight;});await shot('thread-history-bottom');
  }
  await end();
}

export async function runLayoutAutoStates(h:MatrixHarness){
  const {page,fixture,options,capture}=h,{labels,phase,click,start,end}=controls(h);
  const shot=(state:string)=>capture(`auto-${state}`,{fullPage:false});
  const restart=async()=>{await click(labels.pause);await phase('paused');await click(labels.resume);await phase('ready');};
  await page.goto('/');await click(labels.auto);await start();
  await expect(page.locator('.auto-indicator:visible')).toHaveCount(options.layout==='upright'?1:2);await shot('idle');
  for(const side of ['a','b'] as const){
    const target=side==='a'?'en':'ar',source=side==='a'?'ar':'en',before=fixture.nonzeroCount();
    await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before);await phase('listening');
    if(side==='a')await shot('unknown-listening');
    fixture.source(target,source==='ar'?'أين المدخل؟':'Where is the entrance?',source);await expect(page.getByTestId(`source-${side}`)).toBeVisible();await shot(`listening-${side}`);
    await fixture.voice(false);await phase('translating');await shot(`waiting-${side}`);
    fixture.translate(target,'',target==='ar'?Array(8).fill(text.ar).join(' '):'There by the blue door.',source,8);await phase('speaking');await shot(`playing-${side==='a'?'b':'a'}`);
    if(side==='a'){await click(labels.pause);await phase('paused');await shot('paused');await click(labels.resume);await phase('ready');}
    else{await phase('ready');await shot('long-captions');}
  }
  await click(labels.mute);await click(labels.replay);await phase('speaking');await shot('muted-replay');await restart();await click(labels.unmute);
  const beforeConflict=fixture.nonzeroCount();await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(beforeConflict);
  fixture.source('en','أين المدخل؟','ar');await expect(page.getByTestId('source-a')).toBeVisible();
  fixture.source('ar','Where is the entrance?','en');await fixture.voice(false);await phase('ready');
  await expect(page.locator('.mic-state')).toHaveText(options.locale==='ar'?'الميكروفون مغلق':'Microphone off');
  await expect(page.locator('.sheet-action')).toBeVisible();
  for(const side of options.layout==='upright'?['a'] as const:['a','b'] as const)await expect(page.locator(`.speaker-${side} .auto-indicator`)).toHaveText(panelCopy[options.pair[side]].paused);
  await shot('speaker-not-identified');await end();await start();
  await page.clock.install();
  const before=fixture.nonzeroCount();await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before);
  fixture.source('en','أين المدخل؟','ar');await fixture.voice(false);await page.clock.fastForward(700);await phase('translating');await page.clock.fastForward(13000);await phase('ready');await shot('empty-turn');
  await end();await start();
  const beforeLimit=fixture.nonzeroCount();await fixture.voice(true);await expect.poll(fixture.nonzeroCount).toBeGreaterThan(beforeLimit);fixture.source('en','أين المدخل؟','ar');
  await page.clock.fastForward(60001);await fixture.voice(false);await phase('translating');await shot('speaking-limit');
  await end();await start();await page.clock.fastForward(600001);await phase('paused');await shot('idle-pause');await click(labels.resume);await phase('ready');
  await page.evaluate(()=>window.__aloFixtureAudio.microphones.at(-1)!.getAudioTracks()[0].dispatchEvent(new Event('mute')));await phase('paused');await shot('no-signal');await click(labels.resume);await phase('ready');
  fixture.disconnect('en');await phase('error');await shot('connection-error');await end();
  const original=await page.evaluateHandle(()=>navigator.mediaDevices.getUserMedia);
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Fixture denied','NotAllowedError');};});
  await page.locator('.home-start').click();await phase('error');await shot('mic-denied');await end();
  await page.evaluate(original=>{navigator.mediaDevices.getUserMedia=original;},original);await original.dispose();
  for(const [code,status,state] of [['rate_limited',429,'rate-limit'],['daily_budget_exhausted',503,'daily-limit'],['provider_not_configured',503,'provider-error']] as const){
    const route:Parameters<typeof page.route>[1]=route=>route.fulfill({status,headers:code==='rate_limited'?{'Retry-After':'137'}:{},json:{error:code}});
    await page.route('**/api/session',route);await page.locator('.home-start').click();await phase('error');await shot(state);await end();await page.unroute('**/api/session',route);
  }
  await page.clock.setSystemTime(Date.now());await page.clock.resume();
}
