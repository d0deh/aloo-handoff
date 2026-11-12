import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const css = await readFile(join(root,'src/app/globals.css'),'utf8');
const tokens = css.match(/:root\s*\{([^}]+)\}/)?.[1];
if (!tokens) throw new Error('Missing design token block');
const offlineCss = `/* Generated from globals.css by scripts/build-offline.mjs. */
@font-face { font-family:OfflineLatin; src:url('/offline-fonts/latin.woff2') format('woff2'); font-weight:400; font-display:swap; }
@font-face { font-family:OfflineArabic; src:url('/offline-fonts/arabic.woff2') format('woff2'); font-weight:400; font-display:swap; }
:root {${tokens} --font-latin:OfflineLatin; --font-arabic:OfflineArabic; }
* { box-sizing:border-box; }
html { color-scheme:light; background:var(--paper); }
body { margin:0; background:var(--paper); color:var(--ink); font-family:var(--font-latin),system-ui,sans-serif; font-size:var(--text-md); line-height:1.5; }
:lang(ar) { font-family:var(--font-arabic),system-ui,sans-serif; line-height:1.7; }
.offline-page { display:flex; flex-direction:column; justify-content:center; align-items:flex-start; gap:var(--s6); max-inline-size:560px; min-block-size:100dvh; margin-inline:auto; padding-block:max(var(--s6),env(safe-area-inset-top)) max(var(--s6),env(safe-area-inset-bottom)); padding-inline:max(var(--s6),env(safe-area-inset-left)) max(var(--s6),env(safe-area-inset-right)); }
[dir=rtl] .offline-page { padding-inline:max(var(--s6),env(safe-area-inset-right)) max(var(--s6),env(safe-area-inset-left)); }
h1,p { margin:0; } h1 { font-size:var(--text-xl); font-weight:400; }
button { font:inherit; min-block-size:var(--touch); min-inline-size:var(--touch); padding:var(--s3) var(--s6); color:var(--paper); background:var(--primary); border:0; border-radius:var(--radius); cursor:pointer; touch-action:manipulation; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; -webkit-tap-highlight-color:transparent; }
button:disabled { background:var(--muted); cursor:default; }
button:focus-visible { outline:2px solid var(--primary); outline-offset:var(--s1); }
[role=alert] { font-size:var(--text-sm); color:var(--danger); }
`;
await writeFile(join(root,'public/offline.css'),offlineCss);
await mkdir(join(root,'public/offline-fonts'),{recursive:true});
await copyFile(join(root,'src/app/fonts/IBMPlexSans-Regular.woff2'),join(root,'public/offline-fonts/latin.woff2'));
await copyFile(join(root,'src/app/fonts/IBMPlexSansArabic-Regular.woff2'),join(root,'public/offline-fonts/arabic.woff2'));
const files=['offline.html','offline.css','offline.js','icon.svg','offline-fonts/latin.woff2','offline-fonts/arabic.woff2'];
const hash=createHash('sha256');
for (const file of files) hash.update(await readFile(join(root,'public',file)));
const template=await readFile(join(root,'scripts/service-worker.template.js'),'utf8');
await writeFile(join(root,'public/sw.js'),template.replace('__OFFLINE_VERSION__',hash.digest('hex').slice(0,16)));
