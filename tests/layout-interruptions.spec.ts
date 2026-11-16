import { tapTiming } from '../src/core/tap';
import {mkdir,writeFile} from 'node:fs/promises';
import {qaEvidencePath} from '../scripts/evidence-paths.mjs';
import {test,expect} from './browser-fixtures';
import {installFixture,hold,tone} from './conversation-fixture';

declare global{interface Window{
  __layoutSockets:WebSocket[];
  __layoutPlayback:{started:number;stopped:number|null;ended:number|null}[];
}}

const layoutReview=['before','after'].includes(process.env.LAYOUT_REVIEW??'')?process.env.LAYOUT_REVIEW:undefined;
if(layoutReview&&process.env.SELF_REVIEW!==layoutReview)throw new Error('Use playwright.layout-review.config.ts for LAYOUT_REVIEW captures');
for(const layout of ['upright','face-to-face'] as const)test(`layout interruptions: six alternating playback takeovers, stale output, view changes and replay in ${layout}`,async({page,blockedNetwork})=>{
  test.setTimeout(120000);
  const directory=layoutReview?qaEvidencePath(`layout-review-${layoutReview}/interruptions/${layout}`,process.env.TRACK_EVIDENCE==='1'):`test-results/layout-interruptions/${layout}`;
  await mkdir(directory,{recursive:true});
  const shots:string[]=[],checks:Record<string,unknown>[]=[];
  const shot=async(name:string)=>{const file=`${directory}/${name}.png`;await page.screenshot({path:file,animations:'disabled'});shots.push(file);};
  const fixture=await installFixture(page);
  await page.addInitScript(layout=>{
    localStorage.setItem('alo.locale','en');localStorage.setItem('alo.theme','light');localStorage.setItem('alo.consent.v1','yes');localStorage.setItem('alo.conversation-layout',layout);
    localStorage.setItem('alo.settings.v2',JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:'hold'}));
    window.__layoutSockets=[];window.__layoutPlayback=[];
    const OriginalSocket=WebSocket;
    window.WebSocket=class extends OriginalSocket{constructor(url:string|URL,protocols?:string|string[]){super(url,protocols);window.__layoutSockets.push(this);}};
    const create=AudioContext.prototype.createBufferSource;
    AudioContext.prototype.createBufferSource=function(){
      const node=create.call(this),record={started:0,stopped:null as number|null,ended:null as number|null};
      const start=node.start.bind(node),stop=node.stop.bind(node);
      node.start=(...args:Parameters<typeof node.start>)=>{record.started=performance.now();start(...args);};
      node.stop=(...args:Parameters<typeof node.stop>)=>{record.stopped=performance.now();stop(...args);};
      node.addEventListener('ended',()=>{record.ended=performance.now();});window.__layoutPlayback.push(record);return node;
    };
  },layout);
  await page.goto('/');await page.locator('.home-start').click();
  const conversation=page.locator('.conversation'),phase=(value:string)=>expect(conversation).toHaveAttribute('data-phase',value);
  await phase('ready');
  let side:'a'|'b'='a';
  await hold(page,page.locator('.speaker-a .hold-button'));await expect.poll(fixture.nonzeroCount).toBeGreaterThan(2);
  await page.keyboard.up('Space');await fixture.voice(false);await phase('translating');fixture.translate('en','أين المدخل؟','Where is the entrance?','ar',8);await phase('speaking');
  for(let index=0;index<6;index++){
    const oldTarget=side==='a'?'en':'ar';side=side==='a'?'b':'a';const target=side==='a'?'en':'ar',source=side==='a'?'ar':'en';
    const oldSocket=await page.evaluate(target=>window.__layoutSockets.map((socket,index)=>({socket,index})).reverse().find(({socket})=>new URL(socket.url).searchParams.get('access_token')?.endsWith(`-${target}`))?.index??-1,oldTarget);
    expect(oldSocket).toBeGreaterThanOrEqual(0);const frames=fixture.nonzeroCount();
    await fixture.voice(true);
    const measurement=await page.locator(`.speaker-${side} .hold-button`).evaluate((button,index)=>{
      const bounds=button.getBoundingClientRect(),start=performance.now(),active=window.__layoutPlayback.filter(record=>record.started&&!record.stopped&&!record.ended);
      button.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:101+index,pointerType:'touch',button:0,clientX:bounds.x+bounds.width/2,clientY:bounds.y+bounds.height/2}));
      return{elapsed:performance.now()-start,oldActive:active.length,stoppedBeforeReturn:active.every(record=>record.stopped!==null),scheduled:window.__layoutPlayback.length};
    },index);
    expect(measurement.oldActive).toBeGreaterThan(0);expect(measurement.stoppedBeforeReturn).toBe(true);expect(measurement.elapsed).toBeLessThan(150);
    await phase('listening');await expect.poll(fixture.nonzeroCount).toBeGreaterThan(frames);
    const stale={serverContent:{inputTranscription:{text:'STALE CLOSED TURN',languageCode:oldTarget==='en'?'ar':'en'},outputTranscription:{text:'STALE CLOSED TURN',languageCode:oldTarget},modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=24000',data:tone(.25)}}]},turnComplete:true}};
    await page.evaluate(({oldSocket,stale})=>window.__layoutSockets[oldSocket].dispatchEvent(new MessageEvent('message',{data:JSON.stringify(stale)})),{oldSocket,stale});
    await expect(conversation).not.toContainText('STALE CLOSED TURN');expect(await page.evaluate(()=>window.__layoutPlayback.length)).toBe(measurement.scheduled);
    fixture.source(target,source==='ar'?'أين المدخل؟':'Where is the entrance?',source);
    await expect(page.getByTestId(`source-${side}`)).toHaveText(source==='ar'?'أين المدخل؟':'Where is the entrance?');
    if(index%2===0){await page.locator('.layout-switch').click();await phase('listening');}
    await shot(`interrupt-${index+1}-capturing`);
    await page.waitForTimeout(tapTiming.holdMs + 30);
    await page.locator(`.speaker-${side} .hold-button`).dispatchEvent('pointerup',{pointerId:101+index,pointerType:'touch',button:0});await fixture.voice(false);await phase('translating');
    fixture.translate(target,'',target==='en'?'There by the blue door.':'هناك عند الباب الأزرق.',source,index===5?.3:8);await phase('speaking');await shot(`interrupt-${index+1}-translated`);
    checks.push({turn:index+1,side,...measurement,staleCaptionAbsent:true,staleAudioNotScheduled:true});
  }
  await phase('ready');await page.getByRole('button',{name:'Replay',exact:true}).click();await phase('speaking');await shot('replay-before-interrupt');
  const before=fixture.nonzeroCount();await hold(page,page.locator('.speaker-b .hold-button'));await phase('listening');await expect.poll(fixture.nonzeroCount).toBeGreaterThan(before);await shot('replay-interrupted');
  await page.keyboard.up('Space');await fixture.voice(false);await page.getByRole('button',{name:'End',exact:true}).click();await expect(page.locator('.home-start')).toBeFocused();
  expect(blockedNetwork).toEqual([]);
  await writeFile(`${directory}/receipt.json`,JSON.stringify({layout,providerTraffic:false,physicalPhoneVerified:false,kind:'fixture-only-controller-and-browser',checks,shots,blockedNetwork},null,2)+'\n');
});
