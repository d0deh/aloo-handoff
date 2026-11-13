import {expect,it} from 'vitest';
import {DEFAULT_SETTINGS,LAYOUT_STORAGE_KEY,readConversationLayout,readSettings} from '../src/core/settings';

it('defaults fresh and unreadable preferences to Gemini with Arabic and English',()=>{
  const expected={provider:'gemini',a:'ar',b:'en',mode:'hold'};
  expect(DEFAULT_SETTINGS).toEqual(expected);
  for(const raw of [null,'{broken','{}','null'])expect(readSettings(raw)).toEqual(expected);
});

it.each(['openai','gemini'] as const)('preserves an explicit saved %s provider and its language/mode choices',provider=>{
  const saved={provider,a:provider==='gemini'?'ar':'zh',b:'en',mode:'auto'};
  expect(readSettings(JSON.stringify(saved))).toEqual(saved);
  expect(readSettings(null,JSON.stringify(saved))).toEqual(saved);
});

it('repairs incompatible languages without discarding a saved OpenAI choice',()=>{
  expect(readSettings(JSON.stringify({provider:'openai',a:'ar',b:'en',mode:'auto'}))).toEqual({provider:'openai',a:'en',b:'zh',mode:'auto'});
});

it('keeps current settings ahead of older saved provider preferences',()=>{
  const current={provider:'openai',a:'fr',b:'es',mode:'hold'};
  expect(readSettings(JSON.stringify(current),JSON.stringify({provider:'gemini',a:'ar',b:'en',mode:'auto'}))).toEqual(current);
});

it('keeps conversation layout separate and defaults absent or invalid values to upright',()=>{
  expect(LAYOUT_STORAGE_KEY).toBe('alo.conversation-layout');
  for(const raw of [null,'','upright','split','FACE-TO-FACE','{}','"face-to-face"'])expect(readConversationLayout(raw)).toBe('upright');
  expect(readConversationLayout('face-to-face')).toBe('face-to-face');
  expect(readSettings(JSON.stringify({...DEFAULT_SETTINGS,layout:'face-to-face'})).provider).toBe(DEFAULT_SETTINGS.provider);
  expect(DEFAULT_SETTINGS).not.toHaveProperty('layout');
});
