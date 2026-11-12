import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import sharp from 'sharp';
import { markPaths, markViewBox } from './brand-art.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export function readPalette(css) {
  const result = {};
  for (const name of ['paper', 'ink', 'primary', 'mint', 'blue']) {
    const value = css.match(new RegExp(`--${name}\\s*:\\s*(#[a-fA-F0-9]{6})\\s*;`))?.[1];
    if (!value) throw new Error(`Missing CSS color token: ${name}`);
    result[name] = value;
  }
  return result;
}

// The greeting strokes share the path source used by the app's brand component.
// Their optical center sits 25 units below the original presentation geometry.
// Maskable artwork stays within the centered 40%-radius safe circle.
export function iconSvg(colors, maskable = false) {
  const scale = maskable ? 1 : 1.18;
  const paths = markPaths.map((path,index) => `<path d="${path.d}"${path.transform ? ` transform="${path.transform}"` : ''} fill="${index === 0 ? colors.paper : colors.blue}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="${markViewBox}"><!-- Generated from shared brand paths and globals.css tokens by scripts/build-icons.mjs. --><rect width="512" height="512" fill="${colors.primary}"/><g transform="translate(256 256) scale(${scale}) translate(-256 -256)"><g transform="translate(0 25)">${paths}</g></g></svg>`;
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
