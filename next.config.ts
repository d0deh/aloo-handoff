import type { NextConfig } from 'next';
import { securityHeaders, serviceWorkerCacheControl } from './config/security-headers.mjs';
const config: NextConfig = {
  poweredByHeader:false,
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders(process.env.NODE_ENV === 'development') },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: serviceWorkerCacheControl }] }];
  },
};
export default config;
