export const tapTiming = {
  holdMs: 800, // Shorter presses latch on release.
  checkMs: 100, // Match the microphone packet cadence.
  quietMs: 2500, // Both words and above-floor energy have stopped: a thinking pause fits. Hold the button to pause longer.
  unfinishedQuietMs: 4000, // The words so far end mid-sentence ("and…", "عشان…"): wait longer.
  transcriptLimitMs: 6000, // Room noise cannot extend a turn without words; provider transcripts can lag.
  noSpeechMs: 7000, // Allow time for the speaker to begin.
  hardLimitMs: 30000, // Bound even continuous speech.
  floorWindowMs: 3000, // Old noise cannot set today's floor.
  floorPercentile: .2, // Speech peaks should not become the floor immediately.
  energyRatio: 2, // Compare RMS with the current room, not a fixed increment.
  silentRms: .001, // Ignore digital silence and very low-level noise.
};

/** A pressed turn only. Auto keeps its own capture and completion rules. */
export class TapSpeech {
  private levels: {at: number; rms: number}[] = [];
  private firstSpeechAt: number | null = null;
  private lastEnergyAt: number | null = null;
  private lastWordsAt: number | null = null;
  private unfinished = false;

  private readonly quietMs: number;
  private readonly unfinishedQuietMs: number;

  /** `unfinishedQuietMs` 0 turns the longer wait off. */
  constructor(private readonly pressedAt: number, timing: {quietMs?: number; unfinishedQuietMs?: number} = {}) {
    this.quietMs = timing.quietMs ?? tapTiming.quietMs;
    this.unfinishedQuietMs = Math.max(this.quietMs, timing.unfinishedQuietMs ?? tapTiming.unfinishedQuietMs);
  }

  energy(rms: number, now: number) {
    this.levels = this.levels.filter(level => now - level.at <= tapTiming.floorWindowMs).slice(-63);
    const levels = this.levels.map(level => level.rms).sort((a, b) => a - b);
    const floor = levels[Math.floor(levels.length * tapTiming.floorPercentile)] ?? 0;
    this.levels.push({at: now, rms});
    if (rms < tapTiming.silentRms || rms < floor * tapTiming.energyRatio) return false;
    this.firstSpeechAt ??= now;
    this.lastEnergyAt = now;
    return true;
  }

  /** `text` is the source transcript so far, when known. */
  words(now: number, text = '') {
    this.firstSpeechAt ??= now;
    this.lastWordsAt = now;
    this.unfinished = endsMidSentence(text);
  }

  releaseAt(now: number): 'silent' | 'speech' | null {
    const elapsed = now - this.pressedAt;
    if (this.firstSpeechAt === null) return elapsed >= tapTiming.noSpeechMs ? 'silent' : null;
    const wordsQuiet = now - (this.lastWordsAt ?? this.firstSpeechAt);
    const energyQuiet = now - (this.lastEnergyAt ?? this.firstSpeechAt);
    const quiet = this.unfinished ? this.unfinishedQuietMs : this.quietMs;
    return elapsed >= tapTiming.hardLimitMs || wordsQuiet >= tapTiming.transcriptLimitMs ||
      (wordsQuiet >= quiet && energyQuiet >= quiet) ? 'speech' : null;
  }
}

// Words that leave a sentence open in the two languages most pilgrims pair.
// Other languages keep the ordinary pause. A full stop or question mark wins.
const openEndings = new Set([
  'and','but','or','so','because','the','a','an','to','of','with','for','in','on','at','if','that','my','your','um','uh','like',
  'is','are','was','were','where','what','which','how','when','from','about','into','than',
  'و','او','أو','لكن','بس','عشان','علشان','لأن','لان','في','من','على','إلى','الى','مع','عن','اللي','الذي','التي','يعني','ثم','إذا','اذا','لو','امم','اه',
  'وين','فين','كم','متى','ايش','وش','عند','لين','حتى',
]);
export function endsMidSentence(text: string) {
  const trimmed = text.trim();
  if (!trimmed || /[.!?؟…]["»”]?$/u.test(trimmed)) return false;
  const last = trimmed.toLowerCase().replace(/[,،;؛:]+$/u, '').split(/\s+/u).at(-1) ?? '';
  return openEndings.has(last) || /[,،;؛:]$/u.test(trimmed);
}
