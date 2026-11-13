import {expect,it,vi} from 'vitest';
import {continueAfterInterruption} from './live/layout-plan';

const accepted={acceptedMs:1.4,stopMs:1.1,queueEmptyBeforeCapture:true,activePlaybackNodes:3,currentCaptionsClear:true,listenerHidden:true};

it.each([
 {patch:{acceptedMs:null},code:'interrupt_capture_latency_or_queue'},
 {patch:{acceptedMs:151},code:'interrupt_capture_latency_or_queue'},
 {patch:{acceptedMs:NaN},code:'interrupt_capture_latency_or_queue'},
 {patch:{queueEmptyBeforeCapture:false},code:'interrupt_capture_latency_or_queue'},
 {patch:{stopMs:null},code:'interrupt_playback_stop_latency'},
 {patch:{stopMs:151},code:'interrupt_playback_stop_latency'},
 {patch:{currentCaptionsClear:false},code:'interrupt_stale_current_caption'},
 {patch:{listenerHidden:false},code:'interrupt_stale_current_caption'},
 {patch:{activePlaybackNodes:0},code:'interrupt_missing_active_playback'},
])('retains $code evidence and refuses the next utterance before it can mint',({patch,code})=>{
 const observation={...accepted,...patch},violations:string[]=[],startInput=vi.fn(()=>({scheduledAt:30}));
 // The runner attaches this same observation to the completed turn before guarding it.
 const row={interruption:observation};
 expect(()=>continueAfterInterruption(row.interruption,violations,startInput)).toThrow('live_browser_interrupt_target_unmet');
 expect(startInput).not.toHaveBeenCalled();
 expect(violations).toEqual([code]);
 expect(row.interruption).toEqual({...accepted,...patch});
});

it('starts exactly one next input only after all stop, capture and caption targets pass',()=>{
 const violations:string[]=[],startInput=vi.fn(()=>({scheduledAt:30}));
 expect(continueAfterInterruption({...accepted,acceptedMs:150,stopMs:150},violations,startInput)).toEqual({scheduledAt:30});
 expect(startInput).toHaveBeenCalledOnce();expect(violations).toEqual([]);
});
