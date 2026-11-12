import { register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Select fixture mode before loading any environment file or provider credentials.
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const fixture = process.argv.includes('--fixture');
  const args = process.argv.slice(2);
  const reportIndex = args.indexOf('--report');
  const reportPath = reportIndex >= 0 ? args[reportIndex + 1] : undefined;
  const unknown = args.filter((value, index) => value !== '--fixture' && !(reportIndex >= 0 && (index === reportIndex || index === reportIndex + 1)));
  if (unknown.length || (reportIndex >= 0 && (!reportPath || reportPath.startsWith('--')))) {
    console.error('Usage: npm run live:check -- [--fixture] [--report path]');
    process.exitCode = 1;
  } else {
    register('./live-check-loader.mjs', import.meta.url);
    const { main } = await import('./live-check-runner.ts');
    await main({ fixture, reportPath });
  }
}
