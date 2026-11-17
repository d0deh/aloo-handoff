import type { NextConfig } from 'next';
import { execSync } from 'node:child_process';
import { securityHeaders, serviceWorkerCacheControl } from './config/security-headers.mjs';

// Shown beside the version in Settings so a cached old build is recognisable.
function buildCode() {
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); }
  catch { return 'local'; }
}
const config: NextConfig = {
  poweredByHeader:false,
  env: { ALO_BUILD: buildCode() },
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders(process.env.NODE_ENV === 'development') },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: serviceWorkerCacheControl }] }];
  },
};
export default config;
