import { expect, it } from 'vitest';
import { speechSentenceLength, updateSpeechText } from '../src/core/speech-sentences';
import { readArabicVoice } from '../src/core/settings';

it.each([
  'بكم سعر الحقيبة ١٢.٥٠ ريال. هل السعر يشمل التوصيل؟',
  'نلتقي الساعة 12:30. بعد صلاة العصر.',
  'اسأل عن د. سارة عند الاستقبال.',
  'سعر التذكرة 29. 50 ريال.',
])('keeps related terms whole until completion in %s',text=>{
  expect(speechSentenceLength(text,false)).toBe(0);
  expect(speechSentenceLength(text,true)).toBe(text.length);
});

it('streams a complete sentence when the next one has begun, including with a name',()=>{
  const sentence='تقدر تسأل سارة عن الحافلة؟';
  expect(speechSentenceLength(sentence+' ثم اتصل بي',false)).toBe(sentence.length);
  expect(speechSentenceLength('وين المدخل؟ ثم اتصل بي',false)).toBe(0);
  expect(speechSentenceLength('وين المدخل؟',true)).toBe(11);
});

it('accepts a cumulative correction without appending the old sentence',()=>{
  expect(updateSpeechText('رح عند بوابة ١٢.','رح عند بوابة ١٨.')).toBe('رح عند بوابة ١٨.');
  expect(updateSpeechText('رح عند بوابة ١٢.',' بعدها اتصل')).toBe('رح عند بوابة ١٢. بعدها اتصل');
});

it('replaces a correction that changes only the first word',()=>{
  expect(updateSpeechText('البوابة رقم خمسة','الباب رقم خمسة.')).toBe('الباب رقم خمسة.');
  expect(updateSpeechText('The gate is there','A gate is there.')).toBe('A gate is there.');
  expect(updateSpeechText('المدخل من هنا.','المدخل من هنا.')).toBe('المدخل من هنا.');
  expect(updateSpeechText('السعر خمسين ريال.','شكرا جزيلا.')).toBe('السعر خمسين ريال.شكرا جزيلا.');
  expect(updateSpeechText('The gate is','there.')).toBe('The gate isthere.');
});

it('uses Saudi by default and leaves an explicit Live choice alone',()=>{
  for (const preference of [null,'','unknown','saudi']) expect(readArabicVoice(preference)).toBe('saudi');
  expect(readArabicVoice('live')).toBe('live');
});
