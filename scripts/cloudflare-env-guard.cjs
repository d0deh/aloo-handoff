/* eslint-disable @typescript-eslint/no-require-imports */
// OpenNext otherwise embeds every local dotenv value in its Worker bundle.
// The build and inherited Next subprocesses must see no local dotenv files.
const fs = require('node:fs');
const { basename } = require('node:path');
const { fileURLToPath } = require('node:url');
const { syncBuiltinESMExports } = require('node:module');
const dotenv = path => {
  if (path instanceof URL) path = fileURLToPath(path);
  if (Buffer.isBuffer(path)) path = path.toString();
  return typeof path === 'string' && /^\.env(?:\.|$)/.test(basename(path));
};
const missing = () => Object.assign(new Error('Local dotenv files are excluded from Cloudflare builds'), { code: 'ENOENT' });
for (const method of ['statSync', 'readFileSync', 'openSync']) {
  const original = fs[method];
  fs[method] = function(path, ...args) { if (dotenv(path)) throw missing(); return original.call(this, path, ...args); };
}
const exists = fs.existsSync;
fs.existsSync = path => !dotenv(path) && exists(path);
for (const method of ['stat', 'readFile', 'open']) {
  const original = fs[method];
  fs[method] = function(path, ...args) {
    if (dotenv(path)) { const callback = args.at(-1); queueMicrotask(() => callback(missing())); return; }
    return original.call(this, path, ...args);
  };
  const promiseOriginal = fs.promises[method];
  fs.promises[method] = async function(path, ...args) { if (dotenv(path)) throw missing(); return promiseOriginal.call(this, path, ...args); };
}
process.loadEnvFile = () => {};
syncBuiltinESMExports();
