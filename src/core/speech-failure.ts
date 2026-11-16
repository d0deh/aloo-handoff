const reasons = ['first_audio_timeout','http_429','daily_limit','minute_limit','error','conversation_live'] as const;
export type SpeechFailureReason = typeof reasons[number];

export function isSpeechFailureReason(value:unknown): value is SpeechFailureReason {
  return reasons.some(reason=>reason===value);
}

export class SpeechPlaybackError extends Error {
  constructor(readonly reason:SpeechFailureReason) { super(reason); }
}
