import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLOUDFLARE_ACCOUNT, deploymentTarget } from './deployment-targets.mjs';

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

export function cloudflareOptions(args) {
  if (!args.length) return deploymentTarget();
  if (args.length !== 2 || args[0] !== '--target') throw Error('Only --target alo-test|alo-next is supported');
  return deploymentTarget(args[1]);
}

/** @param {{name:string,config:string,origin:string}} target
 * @param {(path:string,encoding:'utf8')=>string} [read] */
export function readTargetConfig(target, read = readFileSync) {
  const raw = read(join(root, target.config), 'utf8');
  const config = JSON.parse(raw);
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const permitted = ['$schema', 'name', 'account_id', 'main', 'compatibility_date', 'compatibility_flags', 'workers_dev', 'assets', 'services', 'durable_objects', 'exports', 'vars', 'observability'];
  if (config.name !== target.name || config.account_id !== CLOUDFLARE_ACCOUNT || config.main !== 'cloudflare/worker.ts' ||
      Object.keys(config).some(key => !permitted.includes(key)) || config.workers_dev === false ||
      !equal(config.services, [{binding:'WORKER_SELF_REFERENCE',service:target.name}]) ||
      !equal(config.durable_objects, {bindings:[{name:'ALO_LIMITS',class_name:'AloRateLimiter'}]}) ||
      !equal(config.exports, {AloRateLimiter:{type:'durable-object',storage:'sqlite'}}) ||
      !equal(config.vars, {DEPLOYMENT_PLATFORM:'cloudflare',DAILY_SESSION_BUDGET:'100',SITE_URL:target.origin}) ||
      !equal(config.assets, {directory:'.open-next/assets',binding:'ASSETS',html_handling:'none'}) ||
      !equal(config.observability, {enabled:false})) throw Error('Configured Worker does not match the authorized target.');
  return {config, fingerprint:createHash('sha256').update(raw).digest('hex')};
}

/** @param {string} command
 * @param {string[]} args
 * @param {{read?:(path:string,encoding?:'utf8')=>string,write?:(path:string,value:string)=>void,remove?:(path:string,options:{force:boolean})=>void,run?:(command:string,args:string[],options:import('node:child_process').SpawnSyncOptions)=>{status:number|null},env?:Record<string,string|undefined>}} [dependencies] */
export function runCloudflare(command = 'build', args = [], {read=(path)=>readFileSync(path,'utf8'),write=writeFileSync,remove=rmSync,run=spawnSync,env=process.env} = {}) {
  if (!['build', 'deploy', 'preview'].includes(command)) throw new Error('Unknown Cloudflare command');
  const target = cloudflareOptions(args);
  const {config,fingerprint} = readTargetConfig(target,read);
  const require = createRequire(import.meta.url);
  const cli = join(dirname(require.resolve('@opennextjs/cloudflare')), '../cli/index.js');
  const receiptPath = join(root,'.open-next/alo-target.json');
  const identity = () => ({target:target.name,origin:target.origin,configHash:fingerprint,
    workerHash:createHash('sha256').update(read(join(root,'.open-next/worker.js'))).digest('hex')});
  if (command === 'build') remove(receiptPath,{force:true});
  else {
    assertEmptyBundledEnvironment(read);
    if (JSON.stringify(JSON.parse(read(receiptPath,'utf8'))) !== JSON.stringify(identity())) throw Error('Cloudflare artifact target changed; rebuild with the guarded target command');
  }
  const status = run(process.execPath, [cli, command, '--config', join(root,target.config)], {
    cwd: root, env: buildEnvironment(env, config.vars), stdio: 'inherit', windowsHide: true,
  }).status ?? 1;
  if (status === 0 && command === 'build') {
    assertEmptyBundledEnvironment(read);
    write(receiptPath,JSON.stringify(identity())+'\n');
  }
  return status;
}

function assertEmptyBundledEnvironment(read = readFileSync) {
  const content = read(join(root,'.open-next/cloudflare/next-env.mjs'),'utf8');
  const expected = ['production','development','test'].map(mode=>`export const ${mode} = {};\n`).join('');
  if (content !== expected) throw new Error('Cloudflare bundle contains dotenv data; rebuild with the guarded command');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = runCloudflare(process.argv[2] ?? 'build', process.argv.slice(3));
