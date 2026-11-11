import { languages, outputLanguages, supportsPair } from '../providers/languages';
import type { Language, Mode, ProviderId } from '../providers/types';

export const APP_NAME_AR = 'ترجمك';
export const APP_NAME_EN = 'Tarjimak';
export const APP_TITLE = `${APP_NAME_AR} · ${APP_NAME_EN}`;
export type Settings = { provider: ProviderId; a: Language; b: Language; mode: Mode };
export const DEFAULT_SETTINGS: Settings = { provider: 'openai', a: 'en', b: 'zh', mode: 'hold' };
export const SETTINGS_STORAGE_KEY = 'tarjimak.settings.v2';
export const LEGACY_SETTINGS_STORAGE_KEY = 'tarjimak.settings';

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
  if ((current.provider === 'openai' || current.provider === 'gemini') &&
      current.a && current.b && supportsPair(current.provider, current.a, current.b) &&
      (current.mode === 'hold' || current.mode === 'auto')) return current as Settings;

  // The previous Gemini default wasn't an explicit choice on the new debug screen.
  // Preserve compatible language/mode preferences while adopting the new default.
  const legacy = decode(legacyRaw);
  const known = (value: unknown): value is Language => languages.some(language => language.code === value);
  return changeProvider({
    ...DEFAULT_SETTINGS,
    a: known(legacy.a) ? legacy.a : DEFAULT_SETTINGS.a,
    b: known(legacy.b) ? legacy.b : DEFAULT_SETTINGS.b,
    mode: legacy.mode === 'auto' ? 'auto' : 'hold',
  }, 'openai');
}
