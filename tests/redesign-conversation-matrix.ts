import type {MatrixHarness} from './redesign-matrix.spec';
import {expect} from './browser-fixtures';
import {hold} from './conversation-fixture';
import {participantRecovery} from '../src/core/conversation-copy';
import type {Language} from '../src/providers/types';

const fixtureText:Partial<Record<Language,string>>={
  ar:'أين المدخل؟ الموعد الساعة 12:30 (١٢ دقيقة).',
  en:'Where is the entrance? Our appointment is at 12:30 (12 minutes).',
  ur:'داخلی راستہ کہاں ہے؟ ملاقات 12:30 پر ہے (۱۲ منٹ)۔',
  zh:'入口在哪里？预约时间是12:30（12分钟）。',
};

// Uses the real controller, worklet and audio graph with intercepted provider
// packets. These known fixture captions are the only captions in artifacts.
export async function runConversationMatrix(harness:MatrixHarness):Promise<void>{
  const {page,fixture,options,capture}=harness;
  const ar=options.locale==='ar',pair=options.pair;
  const labels=ar?{end:'إنهاء',pause:'إيقاف مؤقت',resume:'متابعة',reconnect:'إعادة الاتصال',consent:'أوافق وأبدأ'}:
    {end:'End',pause:'Pause',resume:'Resume',reconnect:'Reconnect',consent:'Agree and start'};
  const conversation=page.locator('.conversation');
  const a=page.getByTestId('speaker-a').getByRole('button');
  const b=page.getByTestId('speaker-b').getByRole('button');
  const shot=(state:string)=>capture(`conversation-${state}`,{fullPage:false});
  const phase=(value:string)=>expect(conversation).toHaveAttribute('data-phase',value);
  const start=async()=>{
    await page.locator('.home-start').click();
    await expect(page.locator('.conversation,.consent-facts')).toBeVisible();
    if(await page.locator('.consent-facts').isVisible())await page.getByRole('button',{name:labels.consent,exact:true}).click();
    await expect(conversation).toBeVisible();
  };
  const end=async()=>{await page.getByRole('button',{name:labels.end,exact:true}).click();await expect(page.locator('.home-start')).toBeFocused();};
  const message=async(code:string)=>{
    for(const side of ['a','b'] as const){
      const element=page.locator(`[data-message-side=${side}]`);
      await expect(element).toHaveAttribute('lang',pair[side]);
      await expect(element).toHaveText(participantRecovery(pair[side],code));
    }
  };
  harness.setAccess(true);
  await page.goto('/');await expect(page.locator('.home-start')).toBeEnabled();
  await start();await phase('ready');await shot('idle');
  await hold(page,a);await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(0);
  fixture.source(pair.b,fixtureText[pair.a]!,pair.a);await expect(page.getByTestId('source-a')).toBeVisible();await shot('listening-a');
  await fixture.voice(false);await page.keyboard.up('Space');await phase('translating');
  await expect(conversation).toHaveAttribute('data-transfer-active','true');await shot('waiting');
  fixture.translate(pair.b,'',fixtureText[pair.b]!,pair.a,8);
  await phase('speaking');await expect(page.getByTestId('translation-b')).toBeVisible();
  // The phase marks scheduling. Capture the recipient only after real post-gain
  // samples drive its field; the 8 s buffer covers both locale screenshots.
  await expect.poll(()=>page.locator('.voice-meter[data-side=b]').evaluate(element=>Number((element as HTMLElement).style.getPropertyValue('--voice-level')))).toBeGreaterThan(.05);
  await expect(conversation).toHaveAttribute('data-transfer-active','false');await shot('playing-b');
  await page.getByRole('button',{name:labels.pause,exact:true}).click();await phase('paused');await message('paused');await shot('paused');
  await page.getByRole('button',{name:labels.resume,exact:true}).click();await phase('ready');
  const before=fixture.nonzeroCount();await hold(page,b);await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(before);
  fixture.source(pair.a,fixtureText[pair.b]!,pair.b);await shot('listening-b');
  await fixture.voice(false);await page.keyboard.up('Space');await phase('translating');
  fixture.translate(pair.a,'',fixtureText[pair.a]!.repeat(18),pair.b,1);
  await expect(page.getByTestId('translation-a')).toBeVisible();await phase('ready');
  const caption=options.layout==='upright'?page.locator('.listener-text-box'):page.getByTestId('translation-a').locator('..');
  if(options.layout==='upright'){
    await expect(page.getByTestId('listener-translation')).toHaveText(fixtureText[pair.a]!.repeat(18));
    await expect(caption).toHaveAttribute('role','region');await expect(caption).toHaveAttribute('tabindex','0');
    const fitted=await caption.evaluate(element=>{
      const text=element.querySelector('p')!,box=element.getBoundingClientRect(),bounds=text.getBoundingClientRect();
      return {fontSize:parseFloat(getComputedStyle(text).fontSize),scrolls:element.scrollHeight>element.clientHeight,overflow:getComputedStyle(element).overflowY,
        contained:bounds.top>=box.top-.5&&bounds.bottom<=box.bottom+.5&&bounds.left>=box.left-.5&&bounds.right<=box.right+.5};
    });
    expect(fitted.fontSize).toBeGreaterThanOrEqual(24);
    if(fitted.scrolls){
      expect(fitted.overflow).toBe('auto');await caption.focus();await expect(caption).toBeFocused();
      await page.keyboard.press('PageDown');await expect.poll(()=>caption.evaluate(element=>element.scrollTop)).toBeGreaterThan(0);
      await caption.evaluate(element=>{element.scrollTop=0;});
    }else expect(fitted.contained,'fitted listener text remains wholly inside its reading area').toBe(true);
  }else expect(await caption.evaluate(element=>element.scrollHeight>element.clientHeight)).toBe(true);
  await shot('long-captions');

  // Browser timers run normally except bounded skips for existing 60 s/3 min
  // safety states. Restore wall time before the following shell workflow.
  await page.clock.install();
  const beforeEmpty=fixture.nonzeroCount();
  await hold(page,a);await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(beforeEmpty);
  await fixture.voice(false);await page.keyboard.up('Space');await phase('translating');
  await page.clock.fastForward(13000);await phase('ready');await message('no_translation');await shot('empty-turn');
  const beforeLimit=fixture.nonzeroCount();
  await hold(page,a);await expect.poll(()=>fixture.nonzeroCount()).toBeGreaterThan(beforeLimit);
  await page.clock.fastForward(60001);await fixture.voice(false);await page.keyboard.up('Space');await phase('translating');
  await message('long_utterance');await shot('speaking-limit');
  fixture.translate(pair.b,fixtureText[pair.a]!,fixtureText[pair.b]!,pair.a,.3);await phase('ready');
  await page.clock.fastForward(600001);await phase('paused');await message('idle');await shot('idle-pause');
  await page.getByRole('button',{name:labels.resume,exact:true}).click();await phase('ready');
  await page.evaluate(()=>window.__aloFixtureAudio.microphones.at(-1)!.getAudioTracks()[0].dispatchEvent(new Event('mute')));
  await phase('paused');await message('mic_unavailable');await shot('no-signal');
  await page.getByRole('button',{name:labels.resume,exact:true}).click();await phase('ready');
  fixture.disconnect(pair.b);await phase('error');await shot('connection-error');await end();

  const originalMicrophone=await page.evaluateHandle(()=>navigator.mediaDevices.getUserMedia);
  await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Fixture denied','NotAllowedError');};});
  await start();await phase('error');await message('mic_denied');await shot('mic-denied');await end();
  await page.evaluate(original=>{navigator.mediaDevices.getUserMedia=original;},originalMicrophone);await originalMicrophone.dispose();
  if(['before','after'].includes(process.env.SELF_REVIEW??'')){
    const rateRoute:Parameters<typeof page.route>[1]=route=>route.fulfill({status:429,headers:{'Retry-After':'137'},json:{error:'rate_limited'}});
    await page.route('**/api/session',rateRoute);
    await start();await phase('error');await shot('rate-limit');await end();
    await page.unroute('**/api/session',rateRoute);
  }
  for(const code of ['daily_budget_exhausted','provider_not_configured']){
    const failureRoute:Parameters<typeof page.route>[1]=route=>route.fulfill({status:503,json:{error:code}});
    await page.route('**/api/session',failureRoute);
    await start();await phase('error');await message(code);await shot(code==='daily_budget_exhausted'?'daily-limit':'provider-error');await end();
    await page.unroute('**/api/session',failureRoute);
  }
  await page.clock.setSystemTime(Date.now());await page.clock.resume();
}
