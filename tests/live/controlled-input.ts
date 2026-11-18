type FixedSpeech={rate:number;samples:number[]};
declare global {interface Window {
  __aloEvidenceInputNodes?:WeakSet<AudioBufferSourceNode>;
  __aloControlledInput:{play:(language:'en'|'ar')=>{scheduledAt:number;language:string};close:()=>Promise<void>;cleanup:()=>{tracks:number;endedTracks:number;contexts:number;closedContexts:number;activeSources:number}};
}}

/** Controlled synthetic input only. The app still owns its gate/worklet/transport. */
export function installControlledInput(fixtures:Record<'en'|'ar',FixedSpeech>){
  const contexts:AudioContext[]=[],tracks:MediaStreamTrack[]=[],sources=new Set<AudioBufferSourceNode>();
  const inputs=window.__aloEvidenceInputNodes=new WeakSet<AudioBufferSourceNode>();
  let generator:AudioContext|undefined,destination:MediaStreamAudioDestinationNode|undefined;
  navigator.mediaDevices.getUserMedia=async()=>{
    generator=new AudioContext({latencyHint:'interactive'});contexts.push(generator);await generator.resume();
    destination=generator.createMediaStreamDestination();tracks.push(...destination.stream.getAudioTracks());return destination.stream;
  };
  window.__aloControlledInput={
    play:language=>{
      if(!generator||!destination||generator.state!=='running'||sources.size)throw Error('fixture_input_not_ready');
      const fixture=fixtures[language],buffer=generator.createBuffer(1,fixture.samples.length,fixture.rate);buffer.copyToChannel(Float32Array.from(fixture.samples),0);
      const source=generator.createBufferSource();source.buffer=buffer;source.loop=false;source.connect(destination);inputs.add(source);sources.add(source);
      source.addEventListener('ended',()=>{sources.delete(source);source.disconnect();});source.start(generator.currentTime+0.03);
      return {scheduledAt:performance.now()+30,language};
    },
    close:async()=>{for(const source of sources){try{source.stop();}catch{/* Already ended. */}}sources.clear();tracks.forEach(track=>track.stop());await Promise.all(contexts.map(context=>context.close()));},
    cleanup:()=>({tracks:tracks.length,endedTracks:tracks.filter(track=>track.readyState==='ended').length,contexts:contexts.length,closedContexts:contexts.filter(context=>context.state==='closed').length,activeSources:sources.size}),
  };
}
