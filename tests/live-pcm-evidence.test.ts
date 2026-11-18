import {describe,expect,it} from 'vitest';
import {compareFirst300ms,compareFirstWord} from './live/pcm-evidence';

describe('memory-only source onset evidence',()=>{
 const rate=16000;
 const source=Array.from({length:rate},(_,index)=>Math.sin(index*0.031+index*index*0.000007)*(0.08+index/rate*0.1));
 it('finds the whole first300ms after silence and gain change',()=>{
   const captured=[...Array(rate).fill(0),...source.map(value=>value*0.65),...Array(rate).fill(0)];
   expect(compareFirst300ms(source,captured)).toMatchObject({status:'not_clipped',comparedMs:300,headCorrelation:1,missingPrefixMs:0});
 });
 it('detects a missing first60ms',()=>{
   const captured=[...Array(rate).fill(0),...source.slice(960),...Array(rate).fill(0)];
   expect(compareFirst300ms(source,captured)).toMatchObject({status:'clipped',missingPrefixMs:60});
 });
 it('does not claim clipping for unrelated or absent audio',()=>{
   expect(compareFirst300ms(source,[]).status).toBe('inconclusive');
   expect(compareFirst300ms(source,Array(rate).fill(0)).status).toBe('inconclusive');
 });
 it('separates exact, alternate and unknown words without saving captions',()=>{
   expect(compareFirstWord('\u200f«فِين المدخل؟»','ar')).toEqual({expected:'فين',observed:'فين',exactMatch:true,questionWord:true});
   expect(compareFirstWord('أين المدخل؟','ar')).toEqual({expected:'فين',observed:'أين',exactMatch:false,questionWord:true});
   expect(compareFirstWord('private text','en')).toEqual({expected:'where',observed:'other',exactMatch:false,questionWord:false});
   expect(compareFirstWord('“Where is it?”','en')).toMatchObject({observed:'where',exactMatch:true});
 });
});
