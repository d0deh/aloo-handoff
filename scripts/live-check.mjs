import { register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function parseArguments(args) {
  const options = { fixture: false };
  const values = new Map([['--report','reportPath'],['--diagnostic','diagnostic'],['--source','source'],['--target','target'],['--experiment','experiment']]);
  for (let index = 0; index < args.length; index++) {
    const flag = args[index];
    if (flag === '--fixture' && !options.fixture) { options.fixture = true; continue; }
    if (flag === '--save-speech' && !options.saveSpeech) { options.saveSpeech = true; continue; }
    const name = values.get(flag);
    if (!name || name in options || !args[index+1] || args[index+1].startsWith('--')) throw new Error('invalid_arguments');
    options[name] = args[++index];
  }
  if (options.diagnostic) {
    const languages = new Set(['ar','en','zh','ur','hi','id','tr','fr','es','bn']);
    if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(options.diagnostic) || !languages.has(options.source) || !languages.has(options.target) || options.source === options.target) throw new Error('invalid_arguments');
  } else if (options.source || options.target) throw new Error('invalid_arguments');
  if (options.experiment) {
    const experiments = new Set(['long-speech','trailing-silence','continuous-silence','wait-30','target-control','echo','no-resumption','guide-transcripts','guide-rest','unlocked-token']);
    if (!options.diagnostic || !experiments.has(options.experiment) || options.source !== 'en' ||
      (options.experiment === 'target-control' ? !['es','fr'].includes(options.target) : options.experiment === 'long-speech' ? !['ar','zh'].includes(options.target) : options.target !== 'ar')) throw new Error('invalid_arguments');
  }
  if (options.saveSpeech && (options.fixture || !options.diagnostic || (options.experiment && options.experiment !== 'long-speech') || options.source !== 'en' || !['ar','zh'].includes(options.target))) throw new Error('invalid_arguments');
  return options;
}

// Select fixture mode before loading any environment file or provider credentials.
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  let options;
  try { options = parseArguments(process.argv.slice(2)); }
  catch {
    console.error('Usage: npm run live:check -- [--fixture] [--report path] [--diagnostic label --source en --target ar] [--experiment name] [--save-speech]');
    process.exitCode = 1;
  }
  if (options) {
    register('./live-check-loader.mjs', import.meta.url);
    const { main } = await import('./live-check-runner.ts');
    await main(options);
  }
}
