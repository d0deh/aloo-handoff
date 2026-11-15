import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseArguments } from '../scripts/live-check.mjs';
import { alternativeSetup, alternativeToken, checkFailed, fixtureDependencies, renderReport, runLiveCheck, type CheckOptions, type Speech } from '../scripts/live-check-runner';
import { inspectArabicMarkers, permitsPolishCaption, readPolishDialectSpeech, safePolishCaption } from '../scripts/polish-dialect';
import { GEMINI_ARABIC_MSA_INSTRUCTION } from '../src/providers/gemini-instruction';
import { encodePcm16 } from '../src/providers/pcm';
import type { SocketTransport } from '../src/providers/types';

afterEach(()=>vi.useRealTimers());
const baseArgs=['--diagnostic','polish-where','--source','en','--target','ar'];
const speech: Speech={frame:{sampleRate:16000,samples:new Float32Array(3200).fill(0.2)},sample:{requestedLanguage:'en',spokenLanguage:'en',fallback:false,file:'where.wav'}};

function socket(caption='أين المدخل؟',language='ar',source='en'): SocketTransport {
  let handlers: Parameters<SocketTransport['connect']>[1]|undefined;
  let emitted=false;
  return {async connect(_url,next){handlers=next;},send(value){
    const event=value as {setup?:unknown;realtimeInput?:{audio?:unknown}};
    if(event.setup){handlers?.message({setupComplete:{}});return;}
    if(!event.realtimeInput?.audio||emitted)return;
    emitted=true;
    handlers?.message({serverContent:{inputTranscription:{text:'Fixture source must stay private',languageCode:source},outputTranscription:{text:caption,languageCode:language},modelTurn:{parts:[{inlineData:{data:encodePcm16(Float32Array.from([0.2,-0.2])),mimeType:'audio/pcm;rate=24000'}}]},turnComplete:true}});
  },close(){handlers=undefined;}};
}
function options(extra:Partial<CheckOptions>={}):CheckOptions {
  return {...fixtureDependencies(),keys:{gemini:'fixture-private-key'},fixture:true,directions:[{provider:'gemini',source:'en',target:'ar'}],diagnostic:'polish-where',speech:()=>speech,polishSpeech:()=>speech,polishDialect:'msa',polishSample:'where',socketFactory:()=>socket(),timings:{setup:100,drain:200,quiet:20,pace:100},...extra};
}

describe('polish dialect diagnostics',()=>{
  it('allows only explicit fixed sample/direction combinations and no audio saving',()=>{
    expect(parseArguments([...baseArgs,'--polish-dialect','msa','--polish-sample','where'])).toMatchObject({polishDialect:'msa',polishSample:'where'});
    expect(parseArguments([...baseArgs,'--polish-dialect','gulf','--polish-sample','price-cost'])).toMatchObject({polishSample:'price-cost'});
    expect(permitsPolishCaption('price-cost')).toBe(true);
    for(const extra of [
      ['--polish-dialect','msa','--polish-sample','../private'],
      ['--polish-dialect','ar-SA','--polish-sample','where'],
      ['--polish-dialect','msa','--polish-sample','saudi'],
      ['--polish-dialect','msa','--polish-sample','where','--save-speech'],
      ['--polish-dialect','msa','--polish-tail','0','--polish-sample','where'],
      ['--polish-sample','where'],
    ])expect(()=>parseArguments([...baseArgs,...extra])).toThrow('invalid_arguments');
    expect(()=>readPolishDialectSpeech('../private' as 'where')).toThrow('sample_invalid');
    expect(parseArguments(['--diagnostic','reverse','--source','ar','--target','en','--polish-dialect','baseline','--polish-sample','saudi'])).toMatchObject({source:'ar',target:'en'});
  });

  it('changes the instruction identically in credential constraints and setup without a new target code',()=>{
    const setup={model:'models/gemini-3.5-live-translate-preview',generationConfig:{translationConfig:{targetLanguageCode:'ar',echoTargetLanguage:false}},inputAudioTranscription:{},outputAudioTranscription:{}};
    const variant={token:'production' as const,socket:'production' as const,polishDialect:'msa' as const};
    const changed=alternativeSetup(setup,variant);
    expect(changed).toMatchObject({systemInstruction:{parts:[{text:GEMINI_ARABIC_MSA_INSTRUCTION}]},generationConfig:{translationConfig:{targetLanguageCode:'ar'}}});
    expect(alternativeToken({bidiGenerateContentSetup:setup},variant)).toEqual({bidiGenerateContentSetup:changed});
    expect(alternativeSetup(changed,{...variant,polishDialect:'baseline'})).toEqual(setup);
  });

  it('keeps only approved bounded Arabic sample captions and reports signed latency plus wire codes',async()=>{
    vi.useFakeTimers();
    const pending=runLiveCheck(options());await vi.runAllTimersAsync();const report=await pending;
    expect(report.sessions).toBe(1);
    expect(report.attempts[0].polish).toMatchObject({dialect:'msa',sample:'where',codesMatch:true,captionStatus:'saved',caption:'أين المدخل؟',firstNonSilentAfterSpeechMs:-200});
    expect(report.attempts[0].polish?.markers?.standard).toContain('أين');
    expect(checkFailed(report)).toBe(false);
    const rendered=renderReport(report);
    expect(rendered).toContain('أين المدخل؟');
    for(const secret of ['fixture-private-key','auth_tokens/fixture-token','Fixture source must stay private'])expect(rendered).not.toContain(secret);
    expect(rendered).toContain('No audio, source captions');
  });

  it('marks wrong returned language codes as a failed comparison',async()=>{
    vi.useFakeTimers();
    const pending=runLiveCheck(options({socketFactory:()=>socket('أين المدخل؟','fr')}));await vi.runAllTimersAsync();const report=await pending;
    expect(report.attempts[0].polish?.codesMatch).toBe(false);expect(checkFailed(report)).toBe(true);
  });

  it('reports reverse wording checks only as booleans without retaining captions',async()=>{
    vi.useFakeTimers();
    const pending=runLiveCheck(options({polishDialect:'baseline',polishSample:'saudi',directions:[{provider:'gemini',source:'ar',target:'en'}],socketFactory:()=>socket('Where is the entrance? I want water.','en','ar')}));
    await vi.runAllTimersAsync();const report=await pending;
    expect(report.attempts[0].polish).toMatchObject({captionStatus:'not_authorized',codesMatch:true,reverseMeaning:{entrance:true,water:true,request:true}});
    expect(report.attempts[0].polish).not.toHaveProperty('caption');
    expect(renderReport(report)).not.toContain('Where is the entrance');
    expect(renderReport(report)).not.toContain('I want water');
  });

  it('integrates the no-tail and manual end signals without production padding',async()=>{
    vi.useFakeTimers();
    for(const tail of ['0','manual'] as const){
      const pending=runLiveCheck(options({polishDialect:undefined,polishTail:tail,polishSample:'short'}));await vi.runAllTimersAsync();const report=await pending;
      expect(report.attempts[0].inputPattern).toMatchObject({providerPaddingMs:0,endInput:'sent'});
      expect(report.attempts[0].polish?.captionStatus).toBe('not_authorized');
      if(tail==='manual'){
        expect(report.attempts[0].credentialRequest).toHaveProperty('bidiGenerateContentSetup.realtimeInputConfig.automaticActivityDetection.disabled',true);
        expect(report.attempts[0].setupMessage).toHaveProperty('setup.realtimeInputConfig.automaticActivityDetection.disabled',true);
      }
    }
  });

  it('fails closed for non-Arabic, control, credential and oversized caption content',()=>{
    expect(safePolishCaption('  أين  المدخل؟  ',[])).toBe('أين المدخل؟');
    for(const value of ['secret','أين sk-proj-private','أين auth_tokens/private','أين\u0000المدخل','أ'.repeat(401),'أين ```؟'])expect(safePolishCaption(value,[])).toBeUndefined();
    expect(safePolishCaption('أين المدخل؟',['المدخل'])).toBeUndefined();
    expect(permitsPolishCaption('saudi')).toBe(false);expect(permitsPolishCaption('egyptian')).toBe(false);expect(permitsPolishCaption('short')).toBe(false);
  });

  it('does not mistake substrings for dialect markers and preserves stronger versus shared evidence',()=>{
    const standard=inspectArabicMarkers('أَيْنَ المدخل؟ أُرِيدُ هذا الآن.');
    expect(standard.egyptian).toEqual([]);expect(standard.standard).toEqual(expect.arrayContaining(['أين','أريد','الآن']));
    const colloquial=inspectArabicMarkers('فين المدخل؟ عايز أروح دلوقتي.');
    expect(colloquial.egyptian).toEqual(expect.arrayContaining(['فين','عايز','دلوقتي']));
    expect(colloquial.strongEgyptian).not.toContain('فين');
    expect(inspectArabicMarkers('معايزة').egyptian).toEqual([]);
  });
});
