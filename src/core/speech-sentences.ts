export const speechTextLimit = 600;
export const shortSpeechTurnLimit = 160;
export const speechFirstAudioMs = 3500;

/** Prefer explicit boundaries. A decimal, amount, time or abbreviation may
 * contain punctuation even when its speech is still part of the same clause. */
export function speechSentenceLength(text: string, complete: boolean): number {
  for (const match of text.matchAll(/[.!?؟…]+["»”]?(?=\s|$)/gu)) {
    const start = match.index;
    const end = start + match[0].length;
    if (!complete && end === text.length) continue;
    const before = text.slice(0,start).trimEnd();
    const after = text.slice(end).trimStart();
    if (/[\p{N}\p{Sc}]$/u.test(before) || /^[\p{N}\p{Sc}]/u.test(after) ||
      /(?:^|\s)(?:ريال[ًا]?|دولار[ًا]?|دينار[ًا]?|درهم[ًا]?|هللة|يورو)$/u.test(before)) continue;
    const lastWord=before.split(/\s+/u).at(-1)??'';
    if (match[0].startsWith('.') && /^(?:\p{L}(?:\.\p{L})*|Mr|Mrs|Ms|Dr|Prof|St|etc)$/iu.test(lastWord)) continue;
    if (complete || (before.match(/[\p{L}\p{N}]+/gu)?.length??0)>=3) return end;
  }
  return complete ? text.length : 0;
}

/** Gemini often sends deltas. Also accept cumulative snapshots and corrections
 * with a shared multi-word prefix or the same last two words, without
 * appending the whole sentence again. */
export function updateSpeechText(previous: string, update: string): string {
  if (!previous || /^\s/u.test(update)) return previous+update;
  if (update.startsWith(previous)) return update;
  const prefix=previous.match(/^\S+\s+\S+\s+/u)?.[0];
  if (prefix&&update.startsWith(prefix)) return update;
  const words=(text: string) => text.replace(/[.!?؟…,،]+["»”]?$/u,'').trim().split(/\s+/u);
  const before=words(previous), after=words(update);
  const sameEnd=before.length>=3 && Math.abs(after.length-before.length)<=1 && after.slice(-2).join(' ')===before.slice(-2).join(' ');
  return sameEnd ? update : previous+update;
}
