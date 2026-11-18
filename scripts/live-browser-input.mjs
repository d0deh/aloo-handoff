import {readFileSync,writeFileSync} from 'node:fs';
function readPcm(input){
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
  return {format,data,rate:format.readUInt32LE(4)};
}
/** Known synthetic source only; caller keeps returned samples in test memory. */
export function readSpeechFixture(input){const {data,rate}=readPcm(input);return {rate,samples:Array.from({length:data.length/2},(_,index)=>data.readInt16LE(index*2)/32768)};}
function writePcm(output,format,pcm){
  const header=Buffer.alloc(44);
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16);format.copy(header,20,0,16);header.write('data',36);header.writeUInt32LE(pcm.length,40);
  writeFileSync(output,Buffer.concat([header,pcm]));
}
/** Native Chromium fake-device WAV: committed speech plus silence, no synthesized content. */
export function prepareMicrophone(input,output,leadSeconds=25){
  const {format,data,rate}=readPcm(input);
  writePcm(output,format,Buffer.concat([Buffer.alloc(rate*2*leadSeconds),data,Buffer.alloc(rate*2*30)]));
  return {rate,speechSeconds:data.length/(rate*2),leadSeconds};
}
/** Six distinct scheduled fixture utterances. The fake device is explicitly non-looping. */
export function prepareMicrophoneSequence(inputs,output,leadSeconds=25,spacingSeconds=22){
  const waves=inputs.map(readPcm);
  const {format,rate}=waves[0];
  if(waves.some(wave=>wave.rate!==rate||wave.data.length>=spacingSeconds*rate*2))throw Error('fixture_sequence_format');
  const pcm=Buffer.alloc((leadSeconds+spacingSeconds*(waves.length-1)+30)*rate*2);
  for(let index=0;index<waves.length;index++)waves[index].data.copy(pcm,(leadSeconds+index*spacingSeconds)*rate*2);
  writePcm(output,format,pcm);
  return {rate,leadSeconds,spacingSeconds,turns:waves.length};
}
