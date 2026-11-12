import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const guard = fileURLToPath(new URL('./cloudflare-env-guard.cjs', import.meta.url));

export function buildEnvironment(input, vars = {}) {
  const environment = { ...input, GEMINI_API_KEY: '', OPENAI_API_KEY: '', TESTER_PASSCODE: '',
    UPSTASH_REDIS_REST_TOKEN: '', UPSTASH_REDIS_REST_URL: '',
    NEXT_TELEMETRY_DISABLED: '1', WRANGLER_SEND_METRICS: 'false', WRANGLER_WRITE_LOGS: 'false',
    NODE_OPTIONS: `--require "${guard.replaceAll('\\', '/')}"` };
  // Static sitemap/social metadata needs its public origin at build time.
  // Never spread Wrangler vars: provider/passcode values remain runtime secrets.
  if (vars.SITE_URL !== undefined) {
    const site = new URL(vars.SITE_URL);
    if (site.protocol !== 'https:' || site.username || site.password || site.pathname !== '/' || site.search || site.hash) throw new Error('Invalid public Cloudflare origin');
    environment.SITE_URL = site.origin;
  }
  return environment;
}

export function runCloudflare(command = 'build', args = []) {
  if (!['build', 'deploy', 'preview'].includes(command)) throw new Error('Unknown Cloudflare command');
  const require = createRequire(import.meta.url);
  const cli = join(dirname(require.resolve('@opennextjs/cloudflare')), '../cli/index.js');
  const { vars } = JSON.parse(readFileSync(join(root,'wrangler.jsonc'),'utf8'));
  if (command !== 'build') assertEmptyBundledEnvironment();
  const status = spawnSync(process.execPath, [cli, command, ...args], {
    cwd: root, env: buildEnvironment(process.env, vars), stdio: 'inherit', windowsHide: true,
  }).status ?? 1;
  if (status === 0 && command === 'build') assertEmptyBundledEnvironment();
  return status;
}

function assertEmptyBundledEnvironment() {
  const content = readFileSync(join(root,'.open-next/cloudflare/next-env.mjs'),'utf8');
  const expected = ['production','development','test'].map(mode=>`export const ${mode} = {};\n`).join('');
  if (content !== expected) throw new Error('Cloudflare bundle contains dotenv data; rebuild with the guarded command');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = runCloudflare(process.argv[2] ?? 'build', process.argv.slice(3));
