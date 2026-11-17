import { decodePcm16Bytes } from '../providers/pcm';
import type { SpeakArabic } from '../core/conversation';
import { speechFirstAudioMs } from '../core/speech-sentences';
import { SpeechPlaybackError } from '../core/speech-failure';

const SAUDI_LIMIT_STORAGE_KEY='alo.saudi-limit-day';
const utcDay=()=>new Date().toISOString().slice(0,10);
/** The server's Saudi quota resets at UTC midnight. Until then, waiting for it delays every Arabic reply. */
export function saudiLimitReached(){
  try{return localStorage.getItem(SAUDI_LIMIT_STORAGE_KEY)===utcDay();}catch{return false;}
}

async function responseFailure(response:Response) {
  const body=await response.json().catch(()=>null);
  if(response.status===504&&body?.error==='speech_first_audio_timeout')return new SpeechPlaybackError('first_audio_timeout');
  if(response.status!==429)return new SpeechPlaybackError('error');
  if(body?.error==='speech_minute_limit')return new SpeechPlaybackError('minute_limit');
  if(body?.error==='daily_budget_exhausted'){
    try{localStorage.setItem(SAUDI_LIMIT_STORAGE_KEY,utcDay());}catch{/* The conversation still stops retrying. */}
    return new SpeechPlaybackError('daily_limit');
  }
  return new SpeechPlaybackError('http_429');
}

export const speakSaudiArabic: SpeakArabic = async (text, signal, onFrame) => {
  const deadline = new AbortController();
  const timeout = setTimeout(()=>deadline.abort(),speechFirstAudioMs+500);
  const requestSignal=AbortSignal.any([signal,deadline.signal]);
  const response = await fetch('/api/arabic-voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }), signal:requestSignal, cache: 'no-store', redirect: 'error',
  }).catch(error=>{clearTimeout(timeout);if(deadline.signal.aborted&&!signal.aborted)throw new SpeechPlaybackError('first_audio_timeout');throw error;});
  if(!response.ok){
    try { throw await responseFailure(response); }
    finally {clearTimeout(timeout);}
  }
  if (!response.body || response.headers.get('Content-Type') !== 'audio/pcm;rate=24000') {
    clearTimeout(timeout);
    void response.body?.cancel().catch(() => {});
    throw new Error('speech_unavailable');
  }
  const reader = response.body.getReader();
  // Play the first complete samples as they arrive. Only a split sample needs
  // to wait for another transport chunk.
  let trailing: number|undefined;
  let received = false;
  try {
    while (!requestSignal.aborted) {
      const { done, value } = await reader.read();
      if (requestSignal.aborted) break;
      if (done) {
        if (!received||trailing!==undefined) throw new Error('speech_unavailable');
        return;
      }
      if (!value.length) continue;
      let bytes=value;
      if (trailing!==undefined) {
        bytes=new Uint8Array(value.length+1);
        bytes[0]=trailing;bytes.set(value,1);
      }
      trailing=bytes.length%2?bytes[bytes.length-1]:undefined;
      const length=bytes.length-(trailing===undefined?0:1);
      if (length) {
        clearTimeout(timeout);
        received=true;
        onFrame(decodePcm16Bytes(bytes.subarray(0,length)));
      }
    }
    if (!signal.aborted) throw new Error('speech_unavailable');
  } catch(error) {
    if(deadline.signal.aborted&&!signal.aborted)throw new SpeechPlaybackError('first_audio_timeout');
    throw error;
  } finally {
    clearTimeout(timeout);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
};
