import { normalizeLanguage } from '../providers/languages';
import type { Language, Side } from '../providers/types';

/** Testing limits. Each open minute is billed, silence included. */
export const LIVE_SESSION_MS = 300000; // One session ends after five minutes.
export const LIVE_DAILY_STARTS = 6; // Sessions per UTC day across all testers: at most 30 billed minutes.

export type LiveExchange = { source: string; translation: string; side: Side | null; outputLanguage?: Language };
type Fragment = { type?: unknown; delta?: unknown; start_ms?: unknown; end_ms?: unknown; language?: unknown };

// GPT-Live transcript events carry no language. When the two chosen languages
// use different scripts, the script of the translation tells which one it is.
const scripts: Record<Language, RegExp> = { ar: /\p{Script=Arabic}/gu, ur: /\p{Script=Arabic}/gu, zh: /\p{Script=Han}/gu, hi: /\p{Script=Devanagari}/gu, bn: /\p{Script=Bengali}/gu, en: /\p{Script=Latin}/gu, id: /\p{Script=Latin}/gu, tr: /\p{Script=Latin}/gu, fr: /\p{Script=Latin}/gu, es: /\p{Script=Latin}/gu };
export function languageByScript(text: string, a: Language, b: Language): Language | undefined {
  if (scripts[a].source === scripts[b].source) return undefined;
  const count = (language: Language) => text.match(scripts[language])?.length ?? 0;
  const inA = count(a), inB = count(b);
  return inA > inB ? a : inB > inA ? b : undefined;
}

/** GPT-Live sends timestamped fragments, not turn identifiers or completion events. */
export class LiveFragments {
  private source = '';
  private translation = '';
  private outputLanguage?: Language;
  private lastOutputEnd = -1;
  private lastEnd = -1;
  private watermark = -1;
  private closed = false;
  constructor(private readonly a: Language, private readonly b: Language, private readonly complete: (turn: LiveExchange) => void) {}
  append(event: Fragment) {
    if (this.closed || typeof event.delta !== 'string' || typeof event.start_ms !== 'number' || typeof event.end_ms !== 'number' || !Number.isFinite(event.start_ms) || !Number.isFinite(event.end_ms) || event.start_ms < 0 || event.end_ms < event.start_ms || event.end_ms <= this.watermark) return;
    if (event.type === 'session.input_transcript.delta') {
      if (this.translation && event.start_ms >= this.lastOutputEnd) this.finish();
      this.lastEnd = Math.max(this.lastEnd, event.end_ms);
      this.source = (this.source + event.delta).slice(0, 4000);
    } else if (event.type === 'session.output_transcript.delta') {
      this.lastEnd = Math.max(this.lastEnd, event.end_ms);
      this.translation = (this.translation + event.delta).slice(0, 4000);
      this.lastOutputEnd = Math.max(this.lastOutputEnd, event.end_ms);
      const detected = typeof event.language === 'string' ? normalizeLanguage(event.language) : undefined;
      if (detected === this.a || detected === this.b) this.outputLanguage = detected;
      else this.outputLanguage = languageByScript(this.translation, this.a, this.b) ?? this.outputLanguage;
    }
  }
  finish() {
    if (this.source || this.translation) {
      this.complete(this.current());
    }
    this.watermark = Math.max(this.watermark, this.lastEnd);
    this.source = ''; this.translation = ''; this.outputLanguage = undefined; this.lastOutputEnd = -1; this.lastEnd = -1;
  }
  current(): LiveExchange {
    const side = this.outputLanguage === this.a ? 'b' : this.outputLanguage === this.b ? 'a' : null;
    return { source: this.source, translation: this.translation, side, ...(this.outputLanguage ? { outputLanguage: this.outputLanguage } : {}) };
  }
  close() { this.closed = true; this.source = ''; this.translation = ''; }
}

/** Owns microphone gating and bounded client lifetime; the server separately limits starts. */
export class LiveGate {
  private idle?: ReturnType<typeof setTimeout>;
  private limit?: ReturnType<typeof setTimeout>;
  private tail?: ReturnType<typeof setTimeout>;
  private closed = false;
  private playing = false;
  constructor(private readonly capture: (enabled: boolean) => void, private readonly pause: (reason: 'idle'|'session_limit') => void) {}
  start() { if (this.closed) return; this.capture(true); this.speech(); this.limit = setTimeout(() => this.stop('session_limit'), LIVE_SESSION_MS); }
  speech() { if (this.closed) return; clearTimeout(this.idle); this.idle = setTimeout(() => this.stop('idle'), 60000); }
  output() { if (this.closed) return; clearTimeout(this.tail); this.playing = true; this.capture(false); }
  drained() { if (this.closed || !this.playing) return; clearTimeout(this.tail); this.tail = setTimeout(() => { if (!this.closed) { this.playing = false; this.capture(true); } }, 250); }
  stop(reason: 'idle'|'session_limit') { if (this.closed) return; this.close(); this.pause(reason); }
  close() { if (this.closed) return; this.closed = true; clearTimeout(this.idle); clearTimeout(this.limit); clearTimeout(this.tail); this.capture(false); }
}
