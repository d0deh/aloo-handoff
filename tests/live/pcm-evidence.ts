/** Pure comparison. Samples stay in test memory; only this summary is saved. */
export function compareFirst300ms(reference:readonly number[],sent:readonly number[],rate=16000){
  const head=Math.round(rate*0.3),onset=reference.findIndex(value=>value!==0);
  const unavailable={status:'inconclusive' as const,reason:'insufficient_audio',comparedMs:300,alignmentMs:null,anchorCorrelation:null,headCorrelation:null,headNormalizedError:null,missingPrefixMs:null};
  if(onset<0||reference.length-onset<head||sent.length<head)return unavailable;
  const source=reference.slice(onset),anchorStart=Math.min(head,Math.max(0,source.length-head)),anchorLength=Math.min(Math.round(rate*0.5),source.length-anchorStart);
  function similarity(offset:number,start:number,length:number,stride:number){
    let dot=0,a2=0,b2=0;
    for(let index=start;index<start+length;index+=stride){const a=source[index]??0,b=sent[offset+index]??0;dot+=a*b;a2+=a*a;b2+=b*b;}
    return a2&&b2?dot/Math.sqrt(a2*b2):0;
  }
  let best=-1,offset=0;
  for(let candidate=-head;candidate<sent.length-anchorStart-anchorLength;candidate+=2){
    const score=similarity(candidate,anchorStart,anchorLength,4);if(score>best){best=score;offset=candidate;}
  }
  const coarse=offset;best=-1;
  for(let candidate=coarse-8;candidate<=coarse+8;candidate++){
    const score=similarity(candidate,anchorStart,anchorLength,1);if(score>best){best=score;offset=candidate;}
  }
  if(best<0.8)return {...unavailable,reason:'source_alignment_uncertain',anchorCorrelation:Math.round(best*10000)/10000};
  let anchorDot=0,anchorPower=0;
  for(let index=anchorStart;index<anchorStart+anchorLength;index++){anchorDot+=(source[index]??0)*(sent[offset+index]??0);anchorPower+=(source[index]??0)**2;}
  const gain=anchorDot/anchorPower;
  let error=0,power=0,missing=0;
  for(let index=0;index<head;index++){const expected=source[index]*gain,actual=sent[offset+index]??0;error+=(expected-actual)**2;power+=expected**2;}
  const bin=Math.round(rate*0.01);
  for(let start=0;start<head;start+=bin){
    let expected=0,actual=0;
    for(let index=start;index<Math.min(start+bin,head);index++){expected+=(source[index]*gain)**2;actual+=(sent[offset+index]??0)**2;}
    if(expected>1e-8&&actual<expected*0.1)missing=start+bin;else if(expected>1e-8)break;
  }
  const correlation=similarity(offset,0,head,1),normalizedError=Math.sqrt(error/Math.max(power,1e-12));
  const status=correlation>=0.9&&normalizedError<=0.45&&missing<=bin?'not_clipped':missing>=bin*2&&best>=0.9?'clipped':'inconclusive';
  return {status,reason:status==='inconclusive'?'head_changed_or_processed':status==='clipped'?'missing_source_prefix':'source_head_present',comparedMs:300,
    alignmentMs:Math.round(offset/rate*10000)/10,anchorCorrelation:Math.round(best*10000)/10000,headCorrelation:Math.round(correlation*10000)/10000,
    headNormalizedError:Math.round(normalizedError*10000)/10000,missingPrefixMs:Math.round(missing/rate*1000)};
}

/** Normalize presentation marks without accepting an alternate as an exact match. */
export function compareFirstWord(caption:string,language:'en'|'ar'){
  const first=caption.normalize('NFKC').replace(/[\p{Cf}\p{M}]/gu,'').match(/[\p{L}]+/u)?.[0]?.toLowerCase()??'';
  const expected=language==='en'?'where':'فين';
  const known=language==='en'?['where']:['فين','أين','اين','وين'];
  return {expected,observed:known.includes(first)?first:first?'other':'absent',exactMatch:first===expected,questionWord:known.includes(first)};
}

/** Original source versus browser-processed signal: timing/energy, not byte equality. */
export function compareSourceEnvelope(reference:readonly number[],processed:readonly number[],rate=16000){
  const width=Math.round(rate/100),head=30;
  const envelope=(values:readonly number[])=>Array.from({length:Math.floor(values.length/width)},(_,frame)=>{
    let energy=0;for(let index=frame*width;index<(frame+1)*width;index++)energy+=values[index]**2;return Math.sqrt(energy/width);
  });
  const raw=envelope(reference),onset=raw.findIndex(value=>value>0),source=raw.slice(Math.max(0,onset)),actual=envelope(processed),anchorStart=30,anchorLength=Math.min(50,source.length-anchorStart);
  if(onset<0||anchorLength<10||actual.length<head)return {comparedMs:300,alignmentMs:null,anchorCorrelation:null,headEnvelopeCorrelation:null,headEnergyCoverage:null};
  const correlation=(offset:number,start:number,length:number)=>{
    let a=0,b=0,ab=0,a2=0,b2=0;
    for(let index=start;index<start+length;index++){const x=source[index],y=actual[offset+index]??0;a+=x;b+=y;ab+=x*y;a2+=x*x;b2+=y*y;}
    const divisor=Math.sqrt(Math.max(0,a2-a*a/length)*Math.max(0,b2-b*b/length));return divisor?(ab-a*b/length)/divisor:0;
  };
  let best=-1,offset=0;
  for(let candidate=-head;candidate<actual.length-anchorStart-anchorLength;candidate++){const score=correlation(candidate,anchorStart,anchorLength);if(score>best){best=score;offset=candidate;}}
  let active=0,present=0;const threshold=Math.max(...source.slice(0,head))*0.02;
  for(let index=0;index<head;index++)if(source[index]>threshold){active++;if((actual[offset+index]??0)>0.00003)present++;}
  return {comparedMs:300,alignmentMs:offset*10,anchorCorrelation:Math.round(best*10000)/10000,
    headEnvelopeCorrelation:Math.round(correlation(offset,0,head)*10000)/10000,headEnergyCoverage:active?Math.round(present/active*10000)/10000:null};
}
