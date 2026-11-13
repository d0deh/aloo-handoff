import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

const css=readFileSync('src/app/globals.css','utf8');
const colorBlocks=[
  ['dark',css.match(/:root\s*\{([^}]+)\}/)?.[1]],
  ['light',css.match(/:root\[data-theme=light\]\s*\{([^}]+)\}/)?.[1]],
] as const;

function luminance(hex:string){
  return [0,2,4].map(index=>parseInt(hex.slice(index,index+2),16)/255)
    .map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4)
    .reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
}
function contrast(a:string,b:string){
  const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);
  return (values[0]+.05)/(values[1]+.05);
}

it.each(colorBlocks)('keeps text and interactive voice states AA in %s',(_theme,block)=>{
  const color=(name:string)=>{
    const value=block?.match(new RegExp(`--${name}:#([a-fA-F0-9]{6})`))?.[1];
    if(!value)throw new Error(`Missing color ${name}`);
    return value;
  };
  for(const background of ['bg','surface','surface-2']){
    for(const foreground of ['text','muted','danger','voice-a','voice-b']){
      expect(contrast(color(foreground),color(background)),`${foreground}/${background}`).toBeGreaterThanOrEqual(4.5);
    }
  }
  for(const voice of ['voice-a','voice-b']){
    expect(contrast(color(voice),color('on-voice'))).toBeGreaterThanOrEqual(4.5);
  }
  const a=color('voice-a').match(/../g)!.map(value=>parseInt(value,16));
  const b=color('voice-b').match(/../g)!.map(value=>parseInt(value,16));
  for(let step=0;step<=32;step++){
    const mixed=a.map((value,index)=>Math.round(value+(b[index]-value)*step/32).toString(16).padStart(2,'0')).join('');
    expect(contrast(mixed,color('on-voice'))).toBeGreaterThanOrEqual(4.5);
  }
});

it('keeps the bright Start blend AA with dark text through every sampled stop',()=>{
  const root=colorBlocks[0][1]!;
  const color=(name:string)=>root.match(new RegExp(`--${name}:#([a-fA-F0-9]{6})`))![1];
  const a=color('start-a').match(/../g)!.map(value=>parseInt(value,16));
  const b=color('start-b').match(/../g)!.map(value=>parseInt(value,16));
  for(let step=0;step<=100;step++){
    const mixed=a.map((value,index)=>Math.round(value+(b[index]-value)*step/100).toString(16).padStart(2,'0')).join('');
    expect(contrast(mixed,color('on-start'))).toBeGreaterThanOrEqual(4.5);
  }
});
