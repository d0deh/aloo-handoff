import { describe, expect, it } from 'vitest';
import { metricsToCsv, parseMetrics, percentile, summarizeMetrics, type UtteranceMetric } from '../src/core/metrics';
const row = (patch:Partial<UtteranceMetric>={}):UtteranceMetric => ({id:'one',startedAt:'2026-11-12T00:00:00Z',provider:'gemini',languageA:'ar',languageB:'en',sourceLanguage:'ar',targetLanguage:'en',mode:'hold',firstSourceCaptionMs:50,firstAudioReceivedMs:150,playbackOnsetMs:600,firstTranslatedCaptionMs:100,endToAudioMs:500,audioSecondsSent:1,muted:false,outcome:'completed',...patch});
describe('local timing measurements',()=>{
  it('does not assign ambiguous legacy caption measurements to a provider timestamp',()=>{
    const old={...row(),firstCaptionMs:42} as Record<string,unknown>;
    delete old.firstSourceCaptionMs;delete old.firstTranslatedCaptionMs;delete old.firstAudioReceivedMs;delete old.playbackOnsetMs;
    expect(parseMetrics(JSON.stringify([old]))[0]).toMatchObject({firstSourceCaptionMs:null,firstTranslatedCaptionMs:null,firstAudioReceivedMs:null,playbackOnsetMs:null});
    const summary=summarizeMetrics([row({muted:true,firstAudioReceivedMs:200})])[0];expect(summary.receivedMedian).toBe(200);expect(summary.playbackMedian).toBeNull();
  });
  it('calculates conventional even median and nearest-rank p95 without treating missing observations as zero',()=>{
    expect(percentile([100,200,300,400],50)).toBe(250);expect(percentile([100,200,300,400],95)).toBe(400);expect(percentile([],95)).toBeNull();
    const summary=summarizeMetrics([row(),row({firstTranslatedCaptionMs:300,endToAudioMs:1500}),row({outcome:'cancelled',firstTranslatedCaptionMs:0,endToAudioMs:0}),row({muted:true,firstTranslatedCaptionMs:200,endToAudioMs:100}),row({firstTranslatedCaptionMs:null,endToAudioMs:null})])[0];
    expect(summary).toMatchObject({count:5,captionSamples:3,audioSamples:2,firstCaptionMedian:200,firstCaptionP95:300,endToAudioMedian:1000,endToAudioP95:1500});
  });
  it('groups modes and pairs separately so a slow provider sample is not compared to another language',()=>{
    expect(summarizeMetrics([row(),row({mode:'auto'}),row({languageB:'zh'}),row({provider:'openai',languageA:'fr'})])).toHaveLength(4);
  });
  it('separates Live, Saudi and unattributed legacy timings',()=>{
    const values=[row({playbackVoice:'live'}),row({playbackVoice:'saudi',endToAudioMs:1900}),row()];
    expect(summarizeMetrics(values).map(group=>group.playbackVoice)).toEqual(['live','saudi',undefined]);
    expect(parseMetrics(JSON.stringify(values)).map(metric=>metric.playbackVoice)).toEqual(['live','saudi',undefined]);
    expect(metricsToCsv(values).split('\r\n')[0]).toContain('playbackVoice');
  });
  it('parses damaged storage safely and strips transcript/audio fields',()=>{
    expect(parseMetrics('garbage')).toEqual([]);expect(parseMetrics('{}')).toEqual([]);
    const parsed=parseMetrics(JSON.stringify([{...row(),transcript:'private words',audio:'private bytes'},row({audioSecondsSent:-1}),row({firstTranslatedCaptionMs:-10})]));
    expect(parsed).toHaveLength(1);expect(parsed[0]).toEqual(row());expect('transcript' in parsed[0]).toBe(false);expect('audio' in parsed[0]).toBe(false);
  });
  it('allows speech fallback codes for Arabic only and drops arbitrary text',()=>{
    const data=[
      row({targetLanguage:'ar',speechFailure:'minute_limit'}),
      {...row({targetLanguage:'ar'}),speechFailure:'untrusted details'},
      row({speechFailure:'daily_limit'}),
    ];
    const parsed=parseMetrics(JSON.stringify(data));
    expect(parsed.map(value=>value.speechFailure)).toEqual(['minute_limit',undefined,undefined]);
    expect(metricsToCsv(parsed)).not.toContain('untrusted details');
  });
  it('exports only measurement fields with consistent quoting and blank missing latencies',()=>{
    const csv=metricsToCsv([row({id:'quoted"id',firstTranslatedCaptionMs:null})]);expect(csv).toContain('"quoted""id"');expect(csv).toContain('"hold","50","","150","600","500"');expect(csv).not.toContain('transcript');expect(csv.split('\r\n')).toHaveLength(2);
  });
});
