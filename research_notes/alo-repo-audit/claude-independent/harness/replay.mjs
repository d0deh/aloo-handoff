// Replays fixtures/scenarios.json through ALO's actual TapSpeech (bundled
// read-only from the ALO checkout) and candidate Smart Turn policies.
// Run: node replay.mjs  (after build_fixtures.py). Writes results/replay.json.
import {createRequire} from 'node:module';
import fs from 'node:fs';
const {build} = createRequire('C:/Users/Admin/Desktop/tarjimak/package.json')('esbuild');
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ALO = 'C:/Users/Admin/Desktop/tarjimak';
const out = path.join(here, 'results'); fs.mkdirSync(out, {recursive: true});
await build({entryPoints: [`${ALO}/src/core/tap.ts`], bundle: true, format: 'esm', platform: 'neutral', outfile: path.join(out, 'tap.bundle.mjs'), logLevel: 'silent'});
const {TapSpeech, tapTiming, endsMidSentence} = await import(pathToFileURL(path.join(out, 'tap.bundle.mjs')).href);

const data = JSON.parse(fs.readFileSync(path.join(here, 'fixtures', 'scenarios.json'), 'utf8'));
// Candidate open endings (copulas, wh-words, prepositions) with Arabic counterparts. Harness-only.
const EXTRA = new Set(['is','are','was','were','where','what','which','who','how','when','me','about','from','into','than',
  'وين','فين','كم','متى','ايش','وش','هو','هي','عند','لين','حتى']);
const PRESS = 300; // the tap lands 300 ms before speech onset (fixture lead is 600 ms)

/** Provider source words arrive `lag` ms after they are spoken; text is cumulative. */
function wordEvents(sc, lag) {
  let text = '';
  return sc.words.map(w => ({at: w.ms + lag, text: (text = text ? `${text} ${w.text}` : w.text)}));
}

/**
 * policy: 'alo' = current TapSpeech only.
 * 'st' = TapSpeech plus Smart Turn: once energy has been quiet `checkMs`, score
 * the turn so far (latency `infMs` later); release when p > threshold. Voice
 * invalidates an outstanding answer. TapSpeech stays as the ceiling.
 * 'silence' = plain energy-silence timer of `checkMs` (what a naive fast cut does).
 */
const CURRENT = {...tapTiming};
function run(sc, cfg) {
  // bbd5207 values: 1.6 s quiet, 4 s transcript limit, no unfinished rule.
  Object.assign(tapTiming, CURRENT, cfg.legacy ? {quietMs: 1600, unfinishedQuietMs: 1600, transcriptLimitMs: 4000} : {});
  try { return runPolicy(sc, cfg); } finally { Object.assign(tapTiming, CURRENT); }
}
function runPolicy(sc, {policy, lag = 600, checkMs = 300, threshold = 0.5, infMs = 40, rescore = false, wordsGate = false, extendMs = 4000}) {
  const tap = new TapSpeech(PRESS);
  const events = wordEvents(sc, lag);
  let ei = 0, quietSince = null, asked = null, askedAt = null, lastWords = '', lastWordAt = -1;
  for (let i = 0; i < sc.rms.length; i++) {
    const now = (i + 1) * sc.frameMs;
    if (now < PRESS) continue;
    while (ei < events.length && events[ei].at <= now) { tap.words(events[ei].at, policy === 'alo-words' && EXTRA.has(events[ei].text.trim().toLowerCase().split(/\s+/u).at(-1)) ? events[ei].text + ' and' : events[ei].text); lastWords = events[ei].text; lastWordAt = events[ei].at; ei++; }
    const voiced = tap.energy(sc.rms[i], now);
    if (voiced) { quietSince = null; asked = null; }
    else quietSince ??= now;
    const aloRelease = tap.releaseAt(now);
    if (policy === 'extend' && aloRelease && quietSince !== null) {
      // ALO would end: defer while Smart Turn says "unfinished", up to extendMs of quiet.
      const p = sc.smartTurn[i];
      if (p !== null && p < threshold && now - quietSince < extendMs && aloRelease === 'speech') continue;
      return {at: now, by: 'alo'};
    }
    if (aloRelease) return {at: now, by: 'alo'};
    if (policy === 'alo' || policy === 'alo-words' || policy === 'extend' || quietSince === null) continue;
    if (policy === 'early') {
      // Earlier end only when energy AND words have been quiet checkMs, the words do not
      // end mid-sentence, and Smart Turn is confident. Everything else keeps ALO's rule.
      if (now - quietSince >= checkMs && now - lastWordAt >= checkMs && !endsMidSentence(lastWords) &&
          sc.smartTurn[i] !== null && sc.smartTurn[i] > threshold) return {at: now + infMs, by: 'smart-turn'};
      continue;
    }
    const quietFor = now - quietSince;
    if (policy === 'silence') { if (quietFor >= checkMs) return {at: now, by: 'silence'}; continue; }
    // Smart Turn: ask once per quiet run (or every 500 ms if rescore), answer lands infMs later.
    if (quietFor >= checkMs && (asked === null || (rescore && now - askedAt >= 500))) { asked = sc.smartTurn[i]; askedAt = now; }
    if (asked !== null && now - askedAt >= infMs && asked > threshold) {
      // Optional guard: the provider's words must also have stopped growing for checkMs.
      if (wordsGate && now - lastWordAt < checkMs) continue;
      return {at: now, by: 'smart-turn', p: asked};
    }
  }
  return {at: null, by: 'none'};
}

function evaluate(sc, r) {
  // Early cut: the release lands inside an incomplete/sentence-gap pause (before speech resumes).
  for (const l of sc.labels) if (l.kind !== 'complete' && r.at !== null && r.at >= l.start && r.at < l.end + 100)
    return {outcome: l.kind === 'incomplete' ? 'early-cut' : 'split-at-sentence', wait: r.at - l.start};
  if (r.at !== null && r.at < sc.speechEnd) return {outcome: 'cut-mid-speech', wait: r.at - sc.speechEnd};
  return {outcome: r.at === null ? 'no-release' : 'ok', wait: r.at === null ? null : r.at - sc.speechEnd};
}

const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
const configs = [
  ['ALO bbd5207 timing (lag 600)', {policy: 'alo', lag: 600, legacy: true}],
  ['ALO current (lag 600)', {policy: 'alo', lag: 600}],
  ['ALO + extra open endings (lag 600)', {policy: 'alo-words', lag: 600}],
  ['ALO current (lag 300)', {policy: 'alo', lag: 300}],
  ['ALO current (lag 1200)', {policy: 'alo', lag: 1200}],
  ['Silence 800 ms', {policy: 'silence', checkMs: 800}],
  ['Silence 1500 ms', {policy: 'silence', checkMs: 1500}],
  ['Smart Turn 300 ms, p>0.5', {policy: 'st', checkMs: 300, threshold: .5}],
  ['Smart Turn 300 ms, p>0.7', {policy: 'st', checkMs: 300, threshold: .7}],
  ['Smart Turn 300 ms, p>0.9', {policy: 'st', checkMs: 300, threshold: .9}],
  ['Smart Turn 600 ms, p>0.7, rescore', {policy: 'st', checkMs: 600, threshold: .7, rescore: true}],
  ['Smart Turn 800 ms, p>0.8, rescore', {policy: 'st', checkMs: 800, threshold: .8, rescore: true}],
  ['Smart Turn 800 ms, p>0.8, rescore, words quiet', {policy: 'st', checkMs: 800, threshold: .8, rescore: true, wordsGate: true}],
  ['Hybrid early: 1200 ms quiet + words open-check + p>0.9', {policy: 'early', checkMs: 1200, threshold: .9}],
  ['Hybrid early: 1500 ms quiet + words open-check + p>0.95', {policy: 'early', checkMs: 1500, threshold: .95}],
  ['Hybrid extend: ALO, defer to 4 s while p<0.3', {policy: 'extend', threshold: .3, extendMs: 4000}],
];
const report = {tapTiming, model: data.model, model_sha256: data.model_sha256, session_load_ms: data.session_load_ms,
  cold_calls_ms: data.cold_calls_ms, inference: {}, rows: [], perScenario: []};
const allInf = data.scenarios.flatMap(s => s.inferenceMs), allFe = data.scenarios.flatMap(s => s.featureMs);
report.inference = {calls: allInf.length, inference_p50: pct(allInf, .5), inference_p95: pct(allInf, .95), feature_p50: pct(allFe, .5), feature_p95: pct(allFe, .95)};

for (const [name, cfg] of configs) {
  for (const cond of ['clean', 'babble20', 'babble10', 'all']) {
    const set = data.scenarios.filter(s => cond === 'all' || s.condition === cond);
    const res = set.map(sc => ({sc, ...evaluate(sc, run(sc, cfg))}));
    const pauses = res.filter(r => r.sc.labels.some(l => l.kind === 'incomplete'));
    const gaps = res.filter(r => r.sc.labels.some(l => l.kind === 'sentence-gap'));
    const completes = res.filter(r => r.outcome === 'ok');
    const waits = completes.map(r => r.wait);
    const shortPauses = pauses.filter(r => r.sc.labels.find(l => l.kind === 'incomplete').end - r.sc.labels.find(l => l.kind === 'incomplete').start <= 1500);
    report.rows.push({config: name, condition: cond, scenarios: set.length,
      earlyCutRate: +(pauses.filter(r => r.outcome === 'early-cut').length / pauses.length).toFixed(3),
      earlyCutShortPauses: +(shortPauses.filter(r => r.outcome === 'early-cut').length / shortPauses.length).toFixed(3),
      sentenceSplitRate: +(gaps.filter(r => r.outcome === 'split-at-sentence').length / gaps.length).toFixed(3),
      endWaitP50: pct(waits, .5), endWaitP95: pct(waits, .95), noRelease: res.filter(r => r.outcome === 'no-release').length,
      cutMidSpeech: res.filter(r => r.outcome === 'cut-mid-speech').length});
    if (cond === 'all') report.perScenario.push(...res.map(r => ({config: name, scenario: r.sc.name, condition: r.sc.condition, outcome: r.outcome, wait: r.wait})));
  }
}
// Smart Turn probability at the true end vs inside incomplete pauses (clean, 300 ms after quiet).
const at = (sc, ms) => sc.smartTurn[Math.round(ms / sc.frameMs) - 1];
report.probabilities = data.scenarios.map(sc => ({scenario: sc.name, condition: sc.condition,
  pEnd300: at(sc, sc.speechEnd + 300), pEnd800: at(sc, sc.speechEnd + 800),
  pPause300: sc.labels.filter(l => l.kind !== 'complete').map(l => at(sc, l.start + 300)),
  pPause800: sc.labels.filter(l => l.kind !== 'complete' && l.end - l.start > 800).map(l => at(sc, l.start + 800))}));
fs.writeFileSync(path.join(out, 'replay.json'), JSON.stringify(report, null, 1));
console.table(report.rows.filter(r => r.condition === 'all').map(({condition, scenarios, ...r}) => r));
console.table(report.rows.filter(r => r.condition !== 'all' && /current \(lag 600|p>0.5$|0.8, rescore$/.test(r.config)).map(({scenarios, ...r}) => r));
console.log(report.inference, 'load', report.session_load_ms, 'cold', report.cold_calls_ms);
