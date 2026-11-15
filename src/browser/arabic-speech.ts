import { decodePcm16Bytes } from '../providers/pcm';
import type { SpeakArabic } from '../core/conversation';

export const speakSaudiArabic: SpeakArabic = async (text, signal, onFrame) => {
  const response = await fetch('/api/arabic-voice', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }), signal, cache: 'no-store', redirect: 'error',
  });
  if (!response.ok || !response.body || response.headers.get('Content-Type') !== 'audio/pcm;rate=24000') {
    void response.body?.cancel().catch(() => {});
    throw new Error('speech_unavailable');
  }
  const reader = response.body.getReader();
  // Feed the scheduler 100 ms buffers, independent of transport chunk sizes.
  const packet = new Uint8Array(4800);
  let used = 0;
  let received = false;
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (signal.aborted) break;
      if (done) {
        if (used) onFrame(decodePcm16Bytes(packet.subarray(0, used)));
        if (!received) throw new Error('speech_unavailable');
        return;
      }
      received ||= value.length > 0;
      let offset = 0;
      while (offset < value.length && !signal.aborted) {
        const length = Math.min(packet.length - used, value.length - offset);
        packet.set(value.subarray(offset, offset + length), used);
        offset += length;
        used += length;
        if (used === packet.length) {
          onFrame(decodePcm16Bytes(packet));
          used = 0;
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
};
