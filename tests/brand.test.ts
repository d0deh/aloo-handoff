import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';

const css=readFileSync('src/app/globals.css','utf8');
const color=(name:string)=>{
 const hex=css.match(new RegExp(`--${name}:#([a-fA-F0-9]{6})`))?.[1];
 if(!hex)throw new Error(`missing_color_${name}`);
 return [0,2,4].map(index=>parseInt(hex.slice(index,index+2),16)/255)
  .map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4)
  .reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0);
};
function contrast(a:string,b:string){const values=[color(a),color(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05);}
it('keeps all normal text and meaningful control boundaries AA on each conversation surface',()=>{
 for(const background of ['paper','mint','blue']){
  for(const foreground of ['ink','primary','muted','danger'])expect(contrast(foreground,background),`${foreground}/${background}`).toBeGreaterThanOrEqual(4.5);
  expect(contrast('line',background),`control boundary/${background}`).toBeGreaterThanOrEqual(3);
 }
 expect(contrast('paper','primary'),'selected/action text').toBeGreaterThanOrEqual(4.5);
});
