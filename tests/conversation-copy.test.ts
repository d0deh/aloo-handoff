import { describe, expect, it } from 'vitest';
import { participantRecovery, recoveryActions } from '../src/core/conversation-copy';
import { panelCopy } from '../src/core/panel-copy';
import { languages } from '../src/providers/languages';
import { messageFor } from '../src/core/messages';

describe('participant recovery copy',()=>{
  it('keeps existing Arabic and English recovery meanings',()=>{
    for(const language of ['ar','en'] as const){
      for(const code of ['mic_denied','connection_failed','daily_budget_exhausted','no_translation','long_utterance']){
        expect(participantRecovery(language,code)).toBe(messageFor(code,language));
      }
    }
  });
  it('has a participant-language message and action for every supported language',()=>{
    for(const {code} of languages){
      expect(participantRecovery(code,'paused')).toBe(panelCopy[code].paused);
      expect(participantRecovery(code,'idle')).toBe(panelCopy[code].idle);
      for(const message of ['mic_denied','mic_unavailable','session_expired','daily_budget_exhausted','rate_limited','long_utterance','no_translation','ambiguous_direction','tester_access_required','unsupported_pair','unknown']){
        expect(participantRecovery(code,message).length).toBeGreaterThan(3);
        if(code!=='en')expect(participantRecovery(code,message)).not.toBe(participantRecovery('en',message));
      }
      for(const action of Object.values(recoveryActions[code]))expect(action.trim()).not.toBe('');
    }
  });
  it('uses RTL and Chinese scripts in the matrix participant recovery messages',()=>{
    for(const code of ['paused','idle','mic_denied','connection_failed','no_translation']){
      expect(participantRecovery('ur',code)).toMatch(/[\u0600-\u06ff]/u);
      expect(participantRecovery('zh',code)).toMatch(/[\u4e00-\u9fff]/u);
    }
  });
});
