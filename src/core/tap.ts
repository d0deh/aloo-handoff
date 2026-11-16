export const tapTiming = {
  holdMs: 800, // Shorter presses latch on release.
  checkMs: 100, // Match the microphone packet cadence.
  quietMs: 1600, // Both words and above-floor energy have stopped. Hold the button to pause longer.
  transcriptLimitMs: 4000, // Room noise cannot extend a turn without words.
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

  constructor(private readonly pressedAt: number) {}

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

  words(now: number) {
    this.firstSpeechAt ??= now;
    this.lastWordsAt = now;
  }

  releaseAt(now: number): 'silent' | 'speech' | null {
    const elapsed = now - this.pressedAt;
    if (this.firstSpeechAt === null) return elapsed >= tapTiming.noSpeechMs ? 'silent' : null;
    const wordsQuiet = now - (this.lastWordsAt ?? this.firstSpeechAt);
    const energyQuiet = now - (this.lastEnergyAt ?? this.firstSpeechAt);
    return elapsed >= tapTiming.hardLimitMs || wordsQuiet >= tapTiming.transcriptLimitMs ||
      (wordsQuiet >= tapTiming.quietMs && energyQuiet >= tapTiming.quietMs) ? 'speech' : null;
  }
}
