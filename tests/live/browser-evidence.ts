import type {Page} from '@playwright/test';

export type Probe={firstInput:number;lastInput:number;inputFrames:number;sourceAt:number;translationAt:number;playbackAt:number;playbackPeak:number;micRequests:number};
export type NativeCleanup={sockets:number;closedSockets:number;tracks:number;endedTracks:number;pendingMicrophones:number};
declare global {interface Window {__aloLive:Probe;__aloLiveCleanup:()=>NativeCleanup}}

/** Signed observation from the last non-silent capture-worklet packet. */
export function playbackAfterInputMs(probe:Pick<Probe,'playbackAt'|'lastInput'>) {
  return probe.playbackAt&&probe.lastInput ? Math.round(probe.playbackAt-probe.lastInput) : null;
}

/** Runs in the page. Retains native handles only; receipts contain counts and times. */
export function installLiveProbe({manualInstall=false}={}){
  const probe:Probe=window.__aloLive={firstInput:0,lastInput:0,inputFrames:0,sourceAt:0,translationAt:0,playbackAt:0,playbackPeak:0,micRequests:0};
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
    constructor(url:string|URL,protocols?:string|string[]){super(url,protocols);sockets.push(this);}
  };
  window.__aloLiveCleanup=()=>({sockets:sockets.length,closedSockets:sockets.filter(socket=>socket.readyState===NativeSocket.CLOSED).length,tracks:tracks.length,endedTracks:tracks.filter(track=>track.readyState==='ended').length,pendingMicrophones});
  // Chromium automation cannot accept a browser-chrome install sheet. Exercise
  // the app's real manual-install fallback, and label that limit in the receipt.
  if(manualInstall)window.addEventListener('beforeinstallprompt',event=>event.stopImmediatePropagation(),{capture:true});
  const NativeWorklet=window.AudioWorkletNode;
  window.AudioWorkletNode=class extends NativeWorklet {
    constructor(context:BaseAudioContext,name:string,options?:AudioWorkletNodeOptions){
      super(context,name,options);if(name!=='alo-capture')return;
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
    if(document.querySelector('[data-testid="source-a"]')?.textContent?.trim())probe.sourceAt ||= now;
    if(document.querySelector('[data-testid="translation-b"]')?.textContent?.trim())probe.translationAt ||= now;
    for(const meter of document.querySelectorAll<HTMLElement>('.voice-meter[data-side="b"][data-audio-source="playback"]')){
      const level=Number(meter.style.getPropertyValue('--voice-level'));
      if(level>0){probe.playbackAt ||= now;probe.playbackPeak=Math.max(probe.playbackPeak,level);}
    }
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
