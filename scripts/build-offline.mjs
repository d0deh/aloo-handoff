import {readFile, writeFile, mkdir, copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {staticAssetHeaders} from '../config/security-headers.mjs';
const root = fileURLToPath(new URL('../', import.meta.url));
const settings = await readFile(join(root,'src/core/settings.ts'),'utf8');
const appName = language => {
  const value = settings.match(new RegExp(`export const APP_NAME_${language} = ['"]([^'"\\r\\n]+)['"];`))?.[1];
  if (!value) throw new Error(`Missing APP_NAME_${language} definition`);
  return value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
};
const arabicName = appName('AR'), englishName = appName('EN');
const offlineHtml = (await readFile(join(root,'public/offline.html'),'utf8'))
  .replace(/data-app-name-ar="[^"]*"/,`data-app-name-ar="${arabicName}"`)
  .replace(/data-app-name-en="[^"]*"/,`data-app-name-en="${englishName}"`)
  .replace(/<title>[^<]*<\/title>/,`<title>${arabicName} · غير متصل</title>`)
  .replace(/<main class="offline-page" aria-label="[^"]*">/,`<main class="offline-page" aria-label="${arabicName}">`);
await writeFile(join(root,'public/offline.html'),offlineHtml);
const css = await readFile(join(root,'src/app/globals.css'),'utf8');
const tokens = css.match(/:root\s*\{([^}]+)\}/)?.[1];
if (!tokens) throw new Error('Missing design token block');
const light = css.match(/:root\[data-theme=light\]\s*\{([^}]+)\}/)?.[1];
if (!light) throw new Error('Missing light theme token block');
const sharedMotion = ['press','reduced-motion'].map(name=>{
  const rules=css.match(new RegExp(`/\\* shared-${name}:start \\*/([\\s\\S]*?)/\\* shared-${name}:end \\*/`))?.[1];
  if(!rules)throw new Error(`Missing shared ${name} rules`);
  return rules;
}).join('\n');
const offlineCss = `/* Generated from globals.css by scripts/build-offline.mjs. */
@font-face { font-family:OfflineLatin; src:url('/offline-fonts/latin.woff2') format('woff2'); font-weight:400 600; font-display:swap; }
@font-face { font-family:OfflineArabic; src:url('/offline-fonts/arabic.woff2') format('woff2'); font-weight:400 600; font-display:swap; }
:root {${tokens} --font-latin:OfflineLatin; --font-arabic:OfflineArabic; }
* { box-sizing:border-box; }
:root[data-theme=light] {${light}}
html { background:var(--bg); }
body { margin:0; background:var(--bg); color:var(--text); font-family:var(--font-latin),system-ui,sans-serif; font-size:var(--text-md); line-height:1.5; }
:lang(ar) { font-family:var(--font-arabic),system-ui,sans-serif; line-height:1.7; }
.offline-page { display:flex; flex-direction:column; justify-content:center; align-items:stretch; gap:var(--s6); max-inline-size:560px; min-block-size:100dvh; margin-inline:auto; padding-block:max(var(--s6),env(safe-area-inset-top)) max(var(--s6),env(safe-area-inset-bottom)); padding-inline:max(var(--s6),env(safe-area-inset-left)) max(var(--s6),env(safe-area-inset-right)); }
.offline-page img { border-radius:var(--radius); }
[dir=rtl] .offline-page { padding-inline:max(var(--s6),env(safe-area-inset-right)) max(var(--s6),env(safe-area-inset-left)); }
h1,p { margin:0; } h1 { font-size:var(--text-xl); font-weight:600; }
button { font:inherit; font-weight:600; min-block-size:var(--touch); min-inline-size:var(--touch); padding:var(--s3) var(--s4); color:var(--text); background:var(--surface-2); border:1px solid var(--line-strong); border-radius:var(--pill); cursor:pointer; touch-action:manipulation; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; -webkit-tap-highlight-color:transparent; }
button:disabled { background:var(--muted); cursor:default; }
button:focus-visible { outline:2px solid var(--voice-b); outline-offset:var(--s1); }
[role=alert] { font-size:var(--text-sm); color:var(--danger); }
${sharedMotion}
`;
await writeFile(join(root,'public/offline.css'),offlineCss.trimEnd()+'\n');
await mkdir(join(root,'public/offline-fonts'),{recursive:true});
await copyFile(join(root,'src/app/fonts/IBMPlexSans-400.woff2'),join(root,'public/offline-fonts/latin.woff2'));
await copyFile(join(root,'src/app/fonts/IBMPlexSansArabic-500.woff2'),join(root,'public/offline-fonts/arabic.woff2'));
const files=['offline.html','offline.css','offline.js','icon.svg','offline-fonts/latin.woff2','offline-fonts/arabic.woff2'];
const hash=createHash('sha256');
for (const file of files) {
  const bytes = await readFile(join(root, 'public', file));
  // Git for Windows may check out text assets with CRLF. The offline shell
  // should get a new version only when its content changes.
  hash.update(file.endsWith('.woff2') ? bytes : bytes.toString('utf8').replaceAll('\r\n', '\n'));
}
const template=await readFile(join(root,'scripts/service-worker.template.js'),'utf8');
await writeFile(join(root,'public/sw.js'),template.replace('__OFFLINE_VERSION__',hash.digest('hex').slice(0,16)));
await writeFile(join(root,'public/_headers'),staticAssetHeaders());
