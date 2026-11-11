import { describe, expect, it } from 'vitest';
import { metricsToCsv, parseMetrics, percentile, summarizeMetrics, type UtteranceMetric } from '../src/core/metrics';
const row = (patch:Partial<UtteranceMetric>={}):UtteranceMetric => ({id:'one',startedAt:'2026-11-12T00:00:00Z',provider:'gemini',languageA:'ar',languageB:'en',sourceLanguage:'ar',targetLanguage:'en',mode:'hold',firstCaptionMs:100,endToAudioMs:500,audioSecondsSent:1,muted:false,outcome:'completed',...patch});
describe('local timing measurements',()=>{
  it('calculates conventional even median and nearest-rank p95 without treating missing observations as zero',()=>{
    expect(percentile([100,200,300,400],50)).toBe(250);expect(percentile([100,200,300,400],95)).toBe(400);expect(percentile([],95)).toBeNull();
    const summary=summarizeMetrics([row(),row({firstCaptionMs:300,endToAudioMs:1500}),row({outcome:'cancelled',firstCaptionMs:0,endToAudioMs:0}),row({muted:true,firstCaptionMs:200,endToAudioMs:100}),row({firstCaptionMs:null,endToAudioMs:null})])[0];
    expect(summary).toMatchObject({count:5,captionSamples:3,audioSamples:2,firstCaptionMedian:200,firstCaptionP95:300,endToAudioMedian:1000,endToAudioP95:1500});
  });
  it('groups modes and pairs separately so a slow provider sample is not compared to another language',()=>{
    expect(summarizeMetrics([row(),row({mode:'auto'}),row({languageB:'zh'}),row({provider:'openai',languageA:'fr'})])).toHaveLength(4);
  });
  it('parses damaged storage safely and strips transcript/audio fields',()=>{
    expect(parseMetrics('garbage')).toEqual([]);expect(parseMetrics('{}')).toEqual([]);
    const parsed=parseMetrics(JSON.stringify([{...row(),transcript:'private words',audio:'private bytes'},row({audioSecondsSent:-1}),row({firstCaptionMs:-10})]));
    expect(parsed).toHaveLength(1);expect(parsed[0]).toEqual(row());expect('transcript' in parsed[0]).toBe(false);expect('audio' in parsed[0]).toBe(false);
  });
  it('exports only measurement fields with consistent quoting and blank missing latencies',()=>{
    const csv=metricsToCsv([row({id:'quoted"id',firstCaptionMs:null})]);expect(csv).toContain('"quoted""id"');expect(csv).toContain('"hold","","500"');expect(csv).not.toContain('transcript');expect(csv.split('\r\n')).toHaveLength(2);
  });
});
