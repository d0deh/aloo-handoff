import { expect, it } from 'vitest';
import { panelCopy } from '../src/core/panel-copy';
import { messageFor } from '../src/core/messages';
import { languages } from '../src/providers/languages';
it('provides panel controls, statuses and processing notices for all ten languages', () => {
  for (const language of languages) {
    const copy=panelCopy[language.code];
    for(const value of Object.values(copy)) expect(value.length).toBeGreaterThan(0);
    expect(copy.notice.split('{provider}')).toHaveLength(2);
    expect(copy.notice).not.toContain('OpenAI'); expect(copy.notice).not.toContain('Google');
    for(const provider of ['OpenAI','Google Gemini']) {
      const notice=copy.notice.replace('{provider}',provider);
      expect(notice).toContain(provider);expect(notice).not.toContain('{provider}');
      expect(notice).not.toContain(provider==='OpenAI'?'Google Gemini':'OpenAI');
    }
    if(language.code!=='en') expect(copy.hold).not.toBe(panelCopy.en.hold);
  }
  expect(panelCopy.zh.hold).toBe('点一下说话');expect(panelCopy.ar.hold).toContain('اضغط');
});
it('distinguishes microphone, expiry, length and missing-output failures in both UI locales', () => {
  const codes=['mic_unavailable','session_expired','long_utterance','output_too_long','no_translation'];
  for(const locale of ['ar','en'] as const) {
    const values=codes.map(code=>messageFor(code,locale));expect(new Set(values).size).toBe(codes.length);
    for(const value of values) expect(value).not.toBe(messageFor('unknown',locale));
  }
});
