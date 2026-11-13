import type { Language } from './types';

/** Translation-only register guidance. Keep the target language set to documented `ar`. */
export const GEMINI_ARABIC_MSA_INSTRUCTION = 'Translate speech into clear Modern Standard Arabic (العربية الفصحى) for a diverse Hajj and Umrah audience. Preserve the meaning and direct address. Use standard Arabic vocabulary and grammar rather than regional colloquial forms.';
export const GEMINI_ARABIC_GULF_INSTRUCTION = 'Translate speech into natural Saudi Gulf Arabic for Hajj and Umrah visitors in Saudi Arabia. Preserve the meaning and direct address. Use Saudi Gulf vocabulary and phrasing rather than Egyptian colloquial forms.';

export type ArabicRegister = 'baseline' | 'msa' | 'gulf';
export function geminiArabicInstruction(register: ArabicRegister): string | undefined {
  return register === 'msa' ? GEMINI_ARABIC_MSA_INSTRUCTION : register === 'gulf' ? GEMINI_ARABIC_GULF_INSTRUCTION : undefined;
}

/** Keep the socket setup and its ephemeral credential constraints identical. */
export function geminiSetup(target: Language) {
  return {
    model: 'models/gemini-3.5-live-translate-preview',
    ...(target === 'ar' ? {systemInstruction:{parts:[{text:GEMINI_ARABIC_MSA_INSTRUCTION}]}} : {}),
    generationConfig: {
      responseModalities: ['AUDIO'],
      translationConfig: {targetLanguageCode:target === 'zh' ? 'zh-Hans' : target,echoTargetLanguage:false},
    },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
    sessionResumption: {},
  };
}
