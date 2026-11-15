export type LayoutLanguage='en'|'ar';
export type LayoutSide='a'|'b';
export type LayoutPlan={name:string;mode:'hold'|'auto';first:LayoutLanguage;turns:number;controlled:boolean;sameDirection:boolean;nearOnset:boolean;interruptAfter:number[];unitLimit:number;tap?:boolean};
export const nativeLayoutSequence={leadSeconds:25,spacingSeconds:22};
export function nativeHoldWait(clock:{microphoneAt:number;now:number},turn:number){
 const remaining=clock.microphoneAt+1000*(nativeLayoutSequence.leadSeconds+nativeLayoutSequence.spacingSeconds*turn)-100-clock.now;
 if(remaining<0)throw Error('live_browser_missed_native_onset');
 return remaining;
}

export const layoutPlans:LayoutPlan[]=[
 {name:'voice-pair',mode:'hold',first:'en',turns:2,controlled:true,sameDirection:false,nearOnset:false,interruptAfter:[],unitLimit:2,tap:true},
 {name:'uncle-tap',mode:'hold',first:'en',turns:2,controlled:true,sameDirection:false,nearOnset:false,interruptAfter:[],unitLimit:2,tap:true},
 {name:'layout-six-hold',mode:'hold',first:'en',turns:6,controlled:false,sameDirection:false,nearOnset:false,interruptAfter:[],unitLimit:6},
 {name:'layout-six-auto',mode:'auto',first:'en',turns:6,controlled:false,sameDirection:false,nearOnset:false,interruptAfter:[],unitLimit:2},
 {name:'layout-cold-ar-hold',mode:'hold',first:'ar',turns:1,controlled:false,sameDirection:false,nearOnset:false,interruptAfter:[],unitLimit:2},
 {name:'layout-cold-ar-auto',mode:'auto',first:'ar',turns:1,controlled:false,sameDirection:false,nearOnset:false,interruptAfter:[],unitLimit:2},
 {name:'layout-six-pacing',mode:'hold',first:'en',turns:6,controlled:true,sameDirection:false,nearOnset:false,interruptAfter:[2,3],unitLimit:6},
 ...(['en','ar'] as const).flatMap(first=>(['hold','auto'] as const).map(mode=>({name:`layout-onset-${first}-${mode}`,mode,first,turns:2,controlled:false,sameDirection:true,nearOnset:true,interruptAfter:[],unitLimit:mode==='hold'?3:2}))),
 {name:'layout-ten-interrupt',mode:'hold',first:'en',turns:10,controlled:true,sameDirection:false,nearOnset:false,interruptAfter:[1,2,3,4,5,6,7,8,9],unitLimit:10},
];

export function plannedTurn(plan:LayoutPlan,index:number){
 if(!Number.isInteger(index)||index<0||index>=plan.turns)throw Error('fixture_invalid_turn');
 const side:LayoutSide=plan.sameDirection||index%2===0?'a':'b';
 const language:LayoutLanguage=side==='a'?plan.first:plan.first==='en'?'ar':'en';
 return {side,language,target:(language==='en'?'ar':'en') as LayoutLanguage,interrupt:plan.interruptAfter.includes(index+1)};
}

/** Preserve the waveform finding while refusing to blame a deliberately late press. */
export function appClippingInterpretation(waveform:string,pressToReferenceSpeechMs:number|null,nearNativeHold:boolean,setupBeforeSource=true){
 if(!setupBeforeSource)return {verdict:'inconclusive',reason:'late_fixture_setup'};
 if(nearNativeHold&&(pressToReferenceSpeechMs===null||pressToReferenceSpeechMs<=0))return {verdict:'inconclusive',reason:pressToReferenceSpeechMs===null?'missing_press_timing':'late_fixture_press'};
 return {verdict:waveform,reason:'same_processed_reference'};
}

type InterruptionObservation={acceptedMs:number|null;stopMs:number|null;queueEmptyBeforeCapture:boolean|null;activePlaybackNodes:number;currentCaptionsClear:boolean;listenerHidden:boolean};
/** Refuse the next synthetic utterance (and its mint) after any known failure. */
export function continueAfterInterruption<T>(observation:InterruptionObservation,violations:string[],startInput:()=>T):T{
 const {acceptedMs,stopMs}=observation,prior=violations.length;
 if(acceptedMs===null||!Number.isFinite(acceptedMs)||acceptedMs<0||acceptedMs>150||observation.queueEmptyBeforeCapture!==true)violations.push('interrupt_capture_latency_or_queue');
 if(observation.activePlaybackNodes>0&&(stopMs===null||!Number.isFinite(stopMs)||stopMs<0||stopMs>150))violations.push('interrupt_playback_stop_latency');
 if(!observation.currentCaptionsClear||!observation.listenerHidden)violations.push('interrupt_stale_current_caption');
 if(observation.activePlaybackNodes<=0)violations.push('interrupt_missing_active_playback');
 if(violations.length>prior)throw Error('live_browser_interrupt_target_unmet');
 return startInput();
}
