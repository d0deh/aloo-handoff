import {readFileSync,writeFileSync} from 'node:fs';
/** Native Chromium fake-device WAV: committed speech plus silence, no synthesized content. */
export function prepareMicrophone(input,output,leadSeconds=25){
  const wav=readFileSync(input);
  if(wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE')throw new Error('fixture_invalid_wav');
  let format,data;
  for(let offset=12;offset+8<=wav.length;){
    const size=wav.readUInt32LE(offset+4),start=offset+8;
    if(start+size>wav.length)throw new Error('fixture_invalid_wav');
    if(wav.toString('ascii',offset,offset+4)==='fmt ')format=wav.subarray(start,start+size);
    if(wav.toString('ascii',offset,offset+4)==='data')data=wav.subarray(start,start+size);
    offset=start+size+(size%2);
  }
  if(!format||format.length<16||!data||format.readUInt16LE(0)!==1||format.readUInt16LE(2)!==1||format.readUInt16LE(14)!==16)throw new Error('fixture_requires_mono_pcm16');
  const rate=format.readUInt32LE(4),lead=Buffer.alloc(rate*2*leadSeconds),tail=Buffer.alloc(rate*2*30);
  const pcm=Buffer.concat([lead,data,tail]),header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);format.copy(header,20,0,16);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  writeFileSync(output,Buffer.concat([header,pcm]));
  return {rate,speechSeconds:data.length/(rate*2),leadSeconds};
}
