import { languages, outputLanguages, supportsPair } from '../providers/languages';
import type { Language, Mode, ProviderId } from '../providers/types';

export const APP_NAME_AR = 'ألوو';
export const APP_NAME_EN = 'Aloo';
export type Settings = { provider: ProviderId; a: Language; b: Language; mode: Mode };
export const DEFAULT_SETTINGS: Settings = { provider: 'gemini', a: 'ar', b: 'en', mode: 'hold' };
/** The names testers see. */
export const providerNames: Record<ProviderId, string> = { gemini: 'Gemini', openai: 'GPT', 'gpt-live': 'GPT Voice' };
export const SETTINGS_STORAGE_KEY = 'alo.settings.v2';
export const LEGACY_SETTINGS_STORAGE_KEY = 'alo.settings';
export type ConversationLayout = 'upright' | 'face-to-face';
export const LAYOUT_STORAGE_KEY = 'alo.conversation-layout';
export const ARABIC_VOICE_STORAGE_KEY = 'alo.arabic-voice';
export type ArabicVoice = 'live' | 'saudi';

export function readArabicVoice(raw: string | null): ArabicVoice {
  return raw === 'live' ? 'live' : 'saudi';
}

export function readConversationLayout(raw: string | null): ConversationLayout {
  return raw === 'face-to-face' ? 'face-to-face' : 'upright';
}

export function changeProvider(settings: Settings, provider: ProviderId): Settings {
  const allowed = outputLanguages[provider];
  const a = allowed.includes(settings.a) ? settings.a : allowed[0];
  const b = allowed.includes(settings.b) && settings.b !== a ? settings.b : allowed.find(code => code !== a)!;
  return { ...settings, provider, a, b };
}

function decode(raw: string | null): Partial<Settings> {
  try { const value: unknown = JSON.parse(raw ?? 'null'); return value && typeof value === 'object' ? value as Partial<Settings> : {}; }
  catch { return {}; }
}

export function readSettings(raw: string | null, legacyRaw: string | null = null): Settings {
  const current = decode(raw);
  if ((current.provider === 'openai' || current.provider === 'gemini' || current.provider === 'gpt-live') &&
      current.a && current.b && supportsPair(current.provider, current.a, current.b) &&
      (current.mode === 'hold' || current.mode === 'auto')) return current as Settings;

  // A changed fresh-user default must not replace a saved provider choice,
  // including preferences migrated from the previous settings version.
  const saved = current.provider === 'openai' || current.provider === 'gemini' || current.provider === 'gpt-live' ? current : decode(legacyRaw);
  const provider = saved.provider === 'openai' || saved.provider === 'gemini' || saved.provider === 'gpt-live' ? saved.provider : DEFAULT_SETTINGS.provider;
  const known = (value: unknown): value is Language => languages.some(language => language.code === value);
  return changeProvider({
    ...DEFAULT_SETTINGS,
    a: known(saved.a) ? saved.a : DEFAULT_SETTINGS.a,
    b: known(saved.b) ? saved.b : DEFAULT_SETTINGS.b,
    mode: saved.mode === 'auto' ? 'auto' : 'hold',
  }, provider);
}
