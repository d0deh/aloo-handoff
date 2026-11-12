import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function readPalette(css) {
  const result = {};
  for (const name of ['paper', 'ink', 'primary', 'mint']) {
    const value = css.match(new RegExp(`--${name}\\s*:\\s*(#[a-fA-F0-9]{6})\\s*;`))?.[1];
    if (!value) throw new Error(`Missing CSS color token: ${name}`);
    result[name] = value;
  }
  return result;
}

// Hand-drawn opposing speech panels. No text/raster art is embedded in the mark.
// The unscaled silhouette lies well within the centered 40%-radius safe circle.
const panel = 'M164 160H220Q240 160 240 180V292Q240 320 212 320H192L152 360V320H164Q136 320 136 292V188Q136 160 164 160Z';
export function iconSvg(colors, maskable = false) {
  const scale = maskable ? 1 : 1.18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><!-- Generated from globals.css tokens by scripts/build-icons.mjs. --><rect width="512" height="512" fill="${colors.primary}"/><g transform="translate(256 256) scale(${scale}) translate(-256 -256)"><path d="${panel}" fill="${colors.paper}"/><path d="${panel}" transform="rotate(180 256 256)" fill="${colors.mint}"/></g></svg>`;
}
export function icoFromPngs(images) {
  const directory = Buffer.alloc(6 + images.length * 16);
  directory.writeUInt16LE(1, 2); directory.writeUInt16LE(images.length, 4);
  let offset = directory.length;
  images.forEach(({size, buffer}, index) => {
    const entry = 6 + index * 16;
    directory[entry] = size === 256 ? 0 : size; directory[entry + 1] = size === 256 ? 0 : size;
    directory.writeUInt16LE(1, entry + 4); directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(buffer.length, entry + 8); directory.writeUInt32LE(offset, entry + 12);
    offset += buffer.length;
  });
  return Buffer.concat([directory, ...images.map(image => image.buffer)]);
}
export async function buildIcons() {
  const colors = readPalette(await readFile(join(root, 'src/app/globals.css'), 'utf8'));
  const svg = iconSvg(colors), maskable = iconSvg(colors, true);
  const publicDir = join(root, 'public'); await mkdir(publicDir, {recursive:true});
  await writeFile(join(publicDir, 'icon.svg'), svg + '\n');
  await writeFile(join(publicDir, 'icon-maskable.svg'), maskable + '\n');
  for (const [name, size, source] of [
    ['icon-192.png',192,svg], ['icon-512.png',512,svg],
    ['icon-maskable-512.png',512,maskable], ['apple-touch-icon.png',180,svg],
  ]) await sharp(Buffer.from(source)).resize(size,size).png().toFile(join(publicDir,name));
  const favicon = [];
  for(const size of [16,32]) favicon.push({size,buffer:await sharp(Buffer.from(svg)).resize(size,size).png().toBuffer()});
  await writeFile(join(publicDir,'favicon.ico'),icoFromPngs(favicon));
  const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="${colors.paper}"/><svg x="400" y="115" width="400" height="400" viewBox="0 0 512 512">${svg.match(/<rect[\s\S]*<\/svg>$/)[0].replace(/<\/svg>$/,'')}</svg></svg>`;
  await sharp(Buffer.from(og)).png().toFile(join(publicDir,'opengraph.png'));
  await writeFile(join(root,'src/server/theme.generated.json'),JSON.stringify(colors,null,2)+'\n');
}
if(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildIcons();
