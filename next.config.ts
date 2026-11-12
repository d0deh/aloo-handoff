import type { NextConfig } from 'next';
const config: NextConfig = {
  poweredByHeader:false,
  async headers() {
    const development=process.env.NODE_ENV==='development';
    // Static Next pages need inline bootstrap scripts/styles. This is the
    // documented non-nonce policy; eval remains confined to development.
    const policy=[
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${development?" 'unsafe-eval'":''}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self'",
      `connect-src 'self' https://api.openai.com/v1/realtime/translations/calls wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained${development?' ws://localhost:3000 ws://127.0.0.1:3000':''}`,
      "media-src 'self' blob:",
      "worker-src 'self'",
      "manifest-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; ');
    return [{source:'/(.*)',headers:[
      {key:'Content-Security-Policy',value:policy},
      {key:'Strict-Transport-Security',value:'max-age=31536000; includeSubDomains'},
      {key:'X-Content-Type-Options',value:'nosniff'},
      {key:'X-Frame-Options',value:'DENY'},
      {key:'Referrer-Policy',value:'no-referrer'},
      {key:'Permissions-Policy',value:'microphone=(self), screen-wake-lock=(self), camera=(), geolocation=()'},
    ]},{source:'/sw.js',headers:[{key:'Cache-Control',value:'no-cache, no-store, must-revalidate'}]}];
  },
};
export default config;
