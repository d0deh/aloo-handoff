import type { Language } from './types';

/** Translation-only register guidance. Keep the target language set to documented `ar`. */
export const GEMINI_ARABIC_MSA_INSTRUCTION = 'Translate speech into clear Modern Standard Arabic (العربية الفصحى) for a diverse Hajj and Umrah audience. Preserve the meaning and direct address. Use standard Arabic vocabulary and grammar rather than regional colloquial forms.';
export const GEMINI_ARABIC_GULF_INSTRUCTION = 'Translate into plain, polite Saudi Gulf Arabic as spoken in Riyadh (Najdi). Speak with a Saudi Gulf accent and pronunciation: ج is pronounced as j, never as a hard g. Preserve every part of the meaning, including time words. Use everyday Saudi phrasing: وين المدخل؟, وش هذا؟, أبغى موية, بكم هذا؟, الحين, لازم أمشي. Never use Egyptian or Hijazi forms such as فين، إيه، ده، دي، عايز، دلوقتي، دحين، إزاي, or Levantine forms such as شو، هيدا، هلّق، بدي. Output only the translation.';

export type ArabicRegister = 'baseline' | 'msa' | 'gulf';
export function geminiArabicInstruction(register: ArabicRegister): string | undefined {
  return register === 'msa' ? GEMINI_ARABIC_MSA_INSTRUCTION : register === 'gulf' ? GEMINI_ARABIC_GULF_INSTRUCTION : undefined;
}

/** Every direction: interpret meaning, not words. Live translation commits
 * early, so the instruction states the setting it cannot hear. */
export const GEMINI_MEANING_INSTRUCTION = 'You interpret between two pilgrims talking face to face at Hajj and Umrah. Translate what the speaker means, not word for word: give idioms, greetings, polite phrases and set expressions the natural equivalent a native speaker would say. Keep names, numbers, prices, times and places exact. Never add, explain, answer or comment.';
export const GEMINI_ISLAMIC_PHRASES_INSTRUCTION = 'Keep everyday Islamic phrases such as InshaAllah, Alhamdulillah, MashaAllah and JazakAllah khair as Muslims commonly say them in this language.';
export function geminiInstruction(target: Language) {
  return `${GEMINI_MEANING_INSTRUCTION} ${target === 'ar' ? GEMINI_ARABIC_GULF_INSTRUCTION : GEMINI_ISLAMIC_PHRASES_INSTRUCTION}`;
}

/** Keep the socket setup and its ephemeral credential constraints identical. */
export function geminiSetup(target: Language) {
  return {
    model: 'models/gemini-3.5-live-translate-preview',
    systemInstruction:{parts:[{text:geminiInstruction(target)}]},
    generationConfig: {
      responseModalities: ['AUDIO'],
      translationConfig: {targetLanguageCode:target === 'zh' ? 'zh-Hans' : target,echoTargetLanguage:false},
    },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    sessionResumption: {},
  };
}
