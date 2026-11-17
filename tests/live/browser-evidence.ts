import type {Page} from '@playwright/test';

export type Probe={firstInput:number;lastInput:number;inputFrames:number;sourceAt:number;translationAt:number;playbackAt:number;playbackPeak:number;micRequests:number;playbackEndedAt?:number;readyAt?:number;generationCompleteAt?:number;turnCompleteAt?:number;firstWordPresent?:boolean;lastAudibleAt?:number;lastWireAudioAt?:number;lastNonzeroWireAt?:number;lastWireSourceAt?:number;lastWireTranslationAt?:number;playbackNodesStarted?:number;playbackNodesEnded?:number;scheduledPlaybackSeconds?:number;maximumPlaybackQueueMs?:number;wireSource?:boolean;wireTranslation?:boolean;wireAudioSeconds?:number;wireNonzeroSeconds?:number;sourceLanguageCodes?:string[];sourceCodesByTarget?:Record<string,string[]>;renderedSourceAnySide?:boolean;renderedTranslationAnySide?:boolean;recoveryAction?:string|null;translationUpdates?:{delta:number;cumulative:number;other:number}};
export type NativeCleanup={sockets:number;closedSockets:number;tracks:number;endedTracks:number;pendingMicrophones:number};
type VoiceTiming = {
  firstWireAt?:number; providerRate?:number; bufferRate?:number; contextRate?:number;
  previousEnd?:number; firstScheduledAt?:number; sampleAt?:number; endAt?:number;
  gaps:number; gapMs:number; overlaps:number; overlapMs:number; late:number; playbackRate?:number;
  peak:number; maximumGain:number; micEnabled?:boolean; captureDispatchMs?:number; ttsAt?:number; ttsRequestAt?:number; ttsStatus?:number;
  firstTranslationAt?:number;
};
declare global {interface Window {__aloLive:Probe;__aloLiveCleanup:()=>NativeCleanup;__aloResetLive:(side:'a'|'b',language:string)=>void;__aloVoiceResult:()=>unknown}}

/** Signed observation from the last non-silent capture-worklet packet. */
export function playbackAfterInputMs(probe:Pick<Probe,'playbackAt'|'lastInput'>) {
  return probe.playbackAt&&probe.lastInput ? Math.round(probe.playbackAt-probe.lastInput) : null;
}

/** Runs in the page. Retains native handles only; receipts contain counts and times. */
export function installLiveProbe({manualInstall=false,firstLanguage='en',voice=false}={}){
  const probe:Probe=window.__aloLive={firstInput:0,lastInput:0,inputFrames:0,sourceAt:0,translationAt:0,playbackAt:0,playbackPeak:0,micRequests:0};
  const emptyTiming=():VoiceTiming=>({gaps:0,gapMs:0,overlaps:0,overlapMs:0,late:0,peak:0,maximumGain:0});
  let timing=emptyTiming();
  const longTasks:PerformanceEntry[]=[];
  const observer=voice&&PerformanceObserver.supportedEntryTypes.includes('longtask')?new PerformanceObserver(list=>longTasks.push(...list.getEntries())):null;
  observer?.observe({type:'longtask',buffered:true});
  let pressAt=0;
  if(voice){
    addEventListener('pointerdown',event=>{
      if(event.target instanceof Element&&event.target.closest('.hold-button'))pressAt=performance.now();
    },true);
    const enabled=Object.getOwnPropertyDescriptor(MediaStreamTrack.prototype,'enabled')!;
    Object.defineProperty(MediaStreamTrack.prototype,'enabled',{...enabled,set(value:boolean){
      if(value&&pressAt)timing.captureDispatchMs??=performance.now()-pressAt;
      enabled.set!.call(this,value);
    }});
    const nativeFetch = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const observe = input === '/api/arabic-voice';
      const turn = timing;
      if (observe) turn.ttsRequestAt ??= performance.now();
      const response = await nativeFetch(input, init);
      if (observe) turn.ttsStatus ??= response.status;
      if (!observe || !response.ok || !response.body) return response;
      const reader = response.body.getReader();
      const stream = new ReadableStream<Uint8Array>({
        async pull(controller) {
          try {
            const item = await reader.read();
            if (item.done) { reader.releaseLock(); controller.close(); }
            else { turn.ttsAt ??= performance.now(); controller.enqueue(item.value); }
          } catch (error) { reader.releaseLock(); controller.error(error); }
        },
        cancel: reason => reader.cancel(reason).finally(() => reader.releaseLock()),
      });
      return new Response(stream, { status: response.status, headers: response.headers });
    };
  }
  window.__aloVoiceResult=()=>{
    const tasks=longTasks.concat(observer?.takeRecords()??[]).filter(entry=>timing.firstScheduledAt!==undefined&&entry.startTime<=(timing.endAt??performance.now())&&entry.startTime+entry.duration>=timing.firstScheduledAt);
    const first=timing.ttsAt??timing.firstWireAt;
    return {...timing,nativeAudioSessionAvailable:'audioSession' in navigator,firstChunkToMeterMs:first!==undefined&&probe.playbackAt?Math.round(probe.playbackAt-first):null,
      firstChunkToOutputEstimateMs:first!==undefined&&timing.sampleAt!==undefined?Math.round(timing.sampleAt-first):null,
      liveChunkToMeterMs:timing.firstWireAt!==undefined&&probe.playbackAt?Math.round(probe.playbackAt-timing.firstWireAt):null,
      translatedTextToMeterMs:timing.firstTranslationAt!==undefined&&probe.playbackAt?Math.round(probe.playbackAt-timing.firstTranslationAt):null,
      voicedInputEndToMeterMs:probe.lastInput&&probe.playbackAt?Math.round(probe.playbackAt-probe.lastInput):null,
      longTaskCount:observer?tasks.length:null,longTaskMs:observer?Math.round(tasks.reduce((sum,item)=>sum+item.duration,0)):null};
  };
  let sourceSide:'a'|'b'='a';
  window.__aloResetLive=(side,language)=>{
    sourceSide=side;firstLanguage=language;
    timing=emptyTiming();pressAt=0;
    for(const key of Object.keys(probe) as (keyof Probe)[])if(key!=='micRequests')delete probe[key];
    Object.assign(probe,{firstInput:0,lastInput:0,inputFrames:0,sourceAt:0,translationAt:0,playbackAt:0,playbackPeak:0});
  };
  const tracks:MediaStreamTrack[]=[],sockets:WebSocket[]=[];
  let pendingMicrophones=0;
  const microphone=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia=async constraints=>{
    probe.micRequests++;pendingMicrophones++;
    try{const stream=await microphone(constraints);tracks.push(...stream.getAudioTracks());return stream;}
    finally{pendingMicrophones--;}
  };
  const NativeSocket=window.WebSocket;
  window.WebSocket=class extends NativeSocket {
    constructor(url:string|URL,protocols?:string|string[]){
      super(url,protocols);sockets.push(this);
      let target='unknown',turnTranslation='';
      const send=this.send?.bind(this);
      if(send)this.send=data=>{
        try{const value=typeof data==='string'?JSON.parse(data):null;const selected=value?.setup?.generationConfig?.translationConfig?.targetLanguageCode;if(['en','ar'].includes(selected))target=selected;}catch{/* Preserve native send errors below. */}
        send(data);
      };
      this.addEventListener('message',async event=>{
        const receivedAt=voice?performance.now():0;
        try{
          const raw=typeof event.data==='string'?event.data:event.data instanceof ArrayBuffer?new TextDecoder().decode(event.data):await event.data.text();
          const value=JSON.parse(raw);
          const content=value.serverContent;
          if(value.serverContent?.generationComplete)probe.generationCompleteAt=performance.now();
          if(value.serverContent?.turnComplete)probe.turnCompleteAt=performance.now();
          if(value.serverContent?.modelTurn?.parts?.some((part:{inlineData?:{data?:string}})=>part.inlineData?.data))probe.lastWireAudioAt=performance.now();
          if(content?.inputTranscription?.text){probe.wireSource=true;probe.lastWireSourceAt=performance.now();}
          if(content?.outputTranscription?.text){
            probe.wireTranslation=true;probe.lastWireTranslationAt=performance.now();if(voice)timing.firstTranslationAt??=receivedAt;
            // Counts only: how each update relates to this turn's text so far. The
            // text itself stays in this closure and is cleared at turn end.
            const update:string=content.outputTranscription.text,updates=probe.translationUpdates??={delta:0,cumulative:0,other:0};
            if(!turnTranslation||/^\s/u.test(update))updates.delta++;else if(update.startsWith(turnTranslation))updates.cumulative++;else updates.other++;
            turnTranslation=(update.startsWith(turnTranslation)&&turnTranslation?update:turnTranslation+update).slice(-2000);
          }
          if(value.serverContent?.turnComplete)turnTranslation='';
          const code=content?.inputTranscription?.languageCode;
          if(typeof code==='string'&&/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(code))probe.sourceLanguageCodes=Array.from(new Set([...(probe.sourceLanguageCodes??[]),code]));
          if(typeof code==='string'&&/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(code)){
            probe.sourceCodesByTarget??={};
            probe.sourceCodesByTarget[target]=Array.from(new Set([...(probe.sourceCodesByTarget[target]??[]),code]));
          }
          for(const part of content?.modelTurn?.parts??[]){
            if(!part.inlineData?.mimeType?.startsWith('audio/pcm')||typeof part.inlineData.data!=='string')continue;
            const bytes=atob(part.inlineData.data),rate=Number(/rate=(\d+)/.exec(part.inlineData.mimeType)?.[1]??24000);
            if(voice){timing.firstWireAt??=receivedAt;timing.providerRate??=rate;}
            let nonzero=0;
            for(let index=0;index+1<bytes.length;index+=2)if(bytes.charCodeAt(index)||bytes.charCodeAt(index+1))nonzero++;
            probe.wireAudioSeconds=(probe.wireAudioSeconds??0)+bytes.length/(rate*2);
            probe.wireNonzeroSeconds=(probe.wireNonzeroSeconds??0)+nonzero/rate;
            if(nonzero)probe.lastNonzeroWireAt=performance.now();
          }
        }catch{/* Only completion flags are retained. */}
      });
    }
  };
  if(typeof AudioBufferSourceNode!=='undefined'){
    const start=AudioBufferSourceNode.prototype.start;
    const outputs=new WeakMap<AudioBufferSourceNode,GainNode>();
    const connect=AudioBufferSourceNode.prototype.connect;
    if(voice)AudioBufferSourceNode.prototype.connect=function(this:AudioBufferSourceNode,...args:unknown[]){
      if(args[0] instanceof GainNode)outputs.set(this,args[0]);
      return Reflect.apply(connect,this,args);
    } as typeof connect;
    AudioBufferSourceNode.prototype.start=function(...args:Parameters<AudioBufferSourceNode['start']>){
      if(window.__aloEvidenceInputNodes?.has(this))return start.apply(this,args);
      const data=this.buffer?.getChannelData(0);
      if(probe.firstInput&&this.buffer){
        if(voice){
          const now=this.context.currentTime,when=args[0]??0,actual=Math.max(now,when);
          const rate=this.playbackRate.value;
          const gap=1000*(actual-(timing.previousEnd??actual));
          if(gap>0.1){timing.gaps++;timing.gapMs+=gap;}
          if(gap< -0.1){timing.overlaps++;timing.overlapMs-=gap;}
          if(when<now)timing.late++;
          timing.previousEnd=actual+this.buffer.duration/rate;
          timing.bufferRate=this.buffer.sampleRate;timing.contextRate=this.context.sampleRate;timing.playbackRate=rate;
          timing.maximumGain=Math.max(timing.maximumGain,outputs.get(this)?.gain.value??0);
          timing.firstScheduledAt??=performance.now();
          timing.micEnabled??=tracks.some(track=>track.enabled);
          const onset=data?.findIndex(sample=>Math.abs(sample)>0.0001)??-1;
          for(const sample of data??[])timing.peak=Math.max(timing.peak,Math.abs(sample));
          if(timing.sampleAt===undefined&&onset>=0){
            const firstSample=actual+onset/this.buffer.sampleRate/rate,context=this.context as AudioContext;
            const stamp=context.getOutputTimestamp?.();
            timing.sampleAt=stamp?.performanceTime?stamp.performanceTime!+(firstSample-stamp.contextTime!)*1000:performance.now()+1000*(firstSample-now+(context.baseLatency||0)+(context.outputLatency||0));
          }
          const turn=timing;this.addEventListener('ended',()=>{turn.endAt=performance.now();});
        }
        probe.playbackNodesStarted=(probe.playbackNodesStarted??0)+1;
        probe.scheduledPlaybackSeconds=(probe.scheduledPlaybackSeconds??0)+this.buffer.duration;
        probe.maximumPlaybackQueueMs=Math.max(probe.maximumPlaybackQueueMs??0,1000*(Math.max(this.context.currentTime,args[0]??0)+this.buffer.duration-this.context.currentTime));
        this.addEventListener('ended',()=>{probe.playbackNodesEnded=(probe.playbackNodesEnded??0)+1;});
      }
      if(data?.some(sample=>Math.abs(sample)>0.0001))this.addEventListener('ended',()=>{probe.playbackEndedAt=performance.now();});
      return start.apply(this,args);
    };
  }
  window.__aloLiveCleanup=()=>({sockets:sockets.length,closedSockets:sockets.filter(socket=>socket.readyState===NativeSocket.CLOSED).length,tracks:tracks.length,endedTracks:tracks.filter(track=>track.readyState==='ended').length,pendingMicrophones});
  // Chromium automation cannot accept a browser-chrome install sheet. Exercise
  // the app's real manual-install fallback, and label that limit in the receipt.
  if(manualInstall)window.addEventListener('beforeinstallprompt',event=>event.stopImmediatePropagation(),{capture:true});
  const NativeWorklet=window.AudioWorkletNode;
  window.AudioWorkletNode=class extends NativeWorklet {
    constructor(context:BaseAudioContext,name:string,options?:AudioWorkletNodeOptions){
      super(context,name,options);if(name!=='alo-capture'||options?.processorOptions?.evidenceReference)return;
      this.port.addEventListener('message',event=>{
        const samples=event.data.samples as Float32Array|undefined;if(!samples)return;
        let squares=0;for(const sample of samples)squares+=sample*sample;
        if(Math.sqrt(squares/samples.length)>0.001){const now=performance.now();probe.firstInput ||= now;probe.lastInput=now;probe.inputFrames++;}
      });
      this.port.start();
    }
  };
  const sample=()=>{
    const now=performance.now();
    const targetSide=sourceSide==='a'?'b':'a';
    if(probe.firstInput){
      probe.renderedSourceAnySide ||= Array.from(document.querySelectorAll('[data-testid^="source-"]')).some(node=>!!node.textContent?.trim());
      probe.renderedTranslationAnySide ||= Array.from(document.querySelectorAll('[data-testid^="translation-"]')).some(node=>!!node.textContent?.trim());
      const action=document.querySelector('.session-primary')?.getAttribute?.('aria-label');
      probe.recoveryAction=action&&['Pause','Resume','Reconnect','Home','Use tap to talk'].includes(action)?action:null;
    }
    const source=probe.firstInput?document.querySelector(`[data-testid="source-${sourceSide}"]`)?.textContent?.trim():undefined;
    if(source){probe.sourceAt ||= now;probe.firstWordPresent=firstLanguage==='en'?/^where\b/i.test(source):/^(?:فين|أين|اين)/.test(source);}
    if(probe.firstInput&&document.querySelector(`[data-testid="translation-${targetSide}"]`)?.textContent?.trim())probe.translationAt ||= now;
    for(const meter of document.querySelectorAll<HTMLElement>(`.voice-meter[data-side="${targetSide}"][data-audio-source="playback"]`)){
      const level=Number(meter.style.getPropertyValue('--voice-level'));
      if(level>0){probe.playbackAt ||= now;probe.playbackPeak=Math.max(probe.playbackPeak,level);probe.lastAudibleAt=now;}
    }
    if(probe.playbackEndedAt&&document.querySelector('.conversation')?.getAttribute('data-phase')==='ready'&&Array.from(document.querySelectorAll<HTMLElement>('.hold-button')).every(button=>button.getAttribute('aria-disabled')!=='true'))probe.readyAt ||= now;
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}

export function nativeCleanupComplete(state:NativeCleanup,minimumSockets=2,minimumTracks=1){
  return state.pendingMicrophones===0&&state.sockets>=minimumSockets&&state.closedSockets===state.sockets&&state.tracks>=minimumTracks&&state.endedTracks===state.tracks;
}

/** Refuse even a masked password field: passcode evidence must show an empty input. */
export async function safeScreenshot(page:Pick<Page,'locator'|'screenshot'>,path:string,fullPage=true){
  const empty=await page.locator('input[type=password]').evaluateAll(inputs=>inputs.every(input=>!(input as HTMLInputElement).value));
  if(!empty)throw new Error('live_browser_filled_passcode_screenshot_forbidden');
  await page.screenshot({path,fullPage,animations:'disabled',caret:'hide'});
}
