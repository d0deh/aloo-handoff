import type { Language, ProviderId } from './types';
export const languages: {code: Language; native: string; ar: string; en: string; rtl?: boolean}[] = [
  {code:'ar',native:'العربية',ar:'العربية',en:'Arabic',rtl:true},
  {code:'en',native:'English',ar:'الإنجليزية',en:'English'},
  {code:'zh',native:'中文',ar:'الصينية (الماندرين)',en:'Mandarin Chinese'},
  {code:'ur',native:'اردو',ar:'الأردية',en:'Urdu',rtl:true},
  {code:'hi',native:'हिन्दी',ar:'الهندية',en:'Hindi'},
  {code:'id',native:'Bahasa Indonesia',ar:'الإندونيسية',en:'Indonesian'},
  {code:'tr',native:'Türkçe',ar:'التركية',en:'Turkish'},
  {code:'fr',native:'Français',ar:'الفرنسية',en:'French'},
  {code:'es',native:'Español',ar:'الإسبانية',en:'Spanish'},
  {code:'bn',native:'বাংলা',ar:'البنغالية',en:'Bengali'},
];
export const outputLanguages: Record<ProviderId, readonly Language[]> = {
  openai: ['en','zh','hi','id','fr','es'],
  gemini: ['ar','en','zh','ur','hi','id','tr','fr','es','bn'],
  'gpt-live': ['ar','en','zh','ur','hi','id','tr','fr','es','bn'],
};
export function supportsPair(provider: ProviderId, a: Language, b: Language) {
  return a !== b && outputLanguages[provider].includes(a) && outputLanguages[provider].includes(b);
}
export function normalizeLanguage(code?: string): Language | undefined {
  const base = code?.toLowerCase().split('-')[0];
  return languages.find(language => language.code === base)?.code;
}
