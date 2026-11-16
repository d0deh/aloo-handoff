import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { buildEnvironment, cloudflareOptions, readTargetConfig } from './cloudflare-build.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));

export function uploadSecrets(args, { env = process.env, read = readFileSync, run = spawnSync } = {}) {
  if (args[0] !== '--upload' || ![1,3].includes(args.length) || env.CI) return 'Upload requires --upload outside CI.';
  try {
    let target;
    try { target=cloudflareOptions(args.slice(1));readTargetConfig(target,read); }
    catch { return 'Configured Worker does not match the authorized target.'; }
    const require = createRequire(import.meta.url);
    const cli = join(dirname(require.resolve('wrangler/package.json')),'bin/wrangler.js');
    const options = { cwd: root, env: { ...buildEnvironment(env), WRANGLER_LOG: 'error', WRANGLER_LOG_SANITIZE: 'true' }, encoding: 'utf8', windowsHide: true, timeout: 30000, maxBuffer: 1024 * 1024 };
    // Check existence before reading any local key; never create a draft Worker.
    // Wrangler's error-only level also suppresses --json. Capture this read-only
    // response at log level; disk logging stays disabled and nothing is echoed.
    const existing = run(process.execPath,[cli,'deployments','list','--config',join(root,target.config),'--name',target.name,'--json'],{
      ...options, env: { ...options.env, WRANGLER_LOG: 'log' },
    });
    if (existing.status !== 0) return 'Existing Worker could not be verified; nothing uploaded.';
    let deployments;
    try { deployments = JSON.parse(existing.stdout); }
    catch { return 'Existing Worker response could not be verified; nothing uploaded.'; }
    if (!Array.isArray(deployments) || deployments.length === 0) return 'Deploy the authorized Worker before uploading secrets.';
    const local = parseEnv(read(join(root,'.env.local'),'utf8'));
    const key = local.GEMINI_API_KEY?.trim(), passcode = local.TESTER_PASSCODE?.trim(), openai = local.OPENAI_API_KEY?.trim();
    if (!key || !passcode) return 'Required local secrets are missing; nothing uploaded.';
    const result = run(process.execPath,[cli,'secret','bulk','--config',join(root,target.config),'--name',target.name],{
      ...options, input: JSON.stringify({ GEMINI_API_KEY: key, TESTER_PASSCODE: passcode, ...(target.name === 'alo-next' && openai ? { OPENAI_API_KEY: openai } : {}) }),
    });
    // Never echo child output, error objects or server bodies.
    return result.status === 0 ? null : 'Secret upload failed; child output was withheld.';
  } catch { return 'Secret upload stopped; private details were withheld.'; }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const error = uploadSecrets(process.argv.slice(2));
  console.log(error ?? 'Required secrets uploaded to the configured Worker.');
  process.exitCode = error ? 1 : 0;
}
