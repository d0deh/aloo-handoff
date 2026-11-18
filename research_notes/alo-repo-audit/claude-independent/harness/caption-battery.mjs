// Feeds ALO's actual updateSpeechText / speechSentenceLength (bundled read-only)
// with delta, snapshot, correction, repeated-final and out-of-order sequences.
// Run: node caption-battery.mjs
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
const {build} = createRequire('C:/Users/Admin/Desktop/tarjimak/package.json')('esbuild');
const here = path.dirname(fileURLToPath(import.meta.url));
const outfile = path.join(here, 'results', 'speech.bundle.mjs');
await build({entryPoints: ['C:/Users/Admin/Desktop/tarjimak/src/core/speech-sentences.ts'], bundle: true, format: 'esm', outfile, logLevel: 'silent'});
const {updateSpeechText, speechSentenceLength} = await import(pathToFileURL(outfile).href);

const cases = [
  ['deltas', ['المدخل ', 'من ', 'هنا.'], 'المدخل من هنا.'],
  ['cumulative snapshots', ['المدخل', 'المدخل من', 'المدخل من هنا.'], 'المدخل من هنا.'],
  ['correction keeps 2-word prefix', ['الباب الكبير هناك', 'الباب الكبير هنا.'], 'الباب الكبير هنا.'],
  ['correction changes first word', ['البوابة رقم خمسة', 'الباب رقم خمسة.'], 'الباب رقم خمسة.'],
  ['repeated final (identical)', ['السعر خمسين ريال.', 'السعر خمسين ريال.'], 'السعر خمسين ريال.'],
  ['repeated final after delta stream', ['السعر ', 'خمسين ريال.', 'السعر خمسين ريال.'], 'السعر خمسين ريال.'],
  ['out-of-order deltas', ['من ', 'المدخل ', 'هنا.'], '(no order signal: provider gives none)'],
  ['English delta without leading space', ['The gate', ' is', ' there.'], 'The gate is there.'],
];
let pass = 0;
for (const [name, seq, expected] of cases) {
  const got = seq.reduce((acc, u) => updateSpeechText(acc, u), '');
  const ok = got === expected; pass += ok;
  console.log(ok ? 'PASS' : 'FAIL', name.padEnd(36), JSON.stringify(got));
}
const sentences = [
  ['Arabic question mark', 'وين المدخل؟ ابغى اروح', false],
  ['decimal price', 'السعر 12.5 ريال وبعدين', false],
  ['currency then period', 'السعر خمسين ريال. شكرا', false],
  ['English abbreviation', 'Go to St. Mary gate now. Then left', false],
  ['short first sentence (<3 words)', 'Yes. I am coming', false],
];
for (const [name, text, complete] of sentences) console.log('SENT', name.padEnd(32), speechSentenceLength(text, complete), JSON.stringify(text.slice(0, speechSentenceLength(text, complete))));
console.log(`${pass}/${cases.length} text cases match expectation`);
