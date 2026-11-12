import {defineConfig} from '@playwright/test';
if(process.env.ALO_LIVE_BROWSER!=='1'||process.env.CI)throw new Error('Use the explicit live browser launcher outside CI.');
const baseURL=process.env.ALO_LIVE_URL??'http://localhost:3100';
export default defineConfig({
  testDir:'./tests/live',testMatch:'**/*.live.ts',fullyParallel:false,workers:1,retries:0,maxFailures:1,timeout:90000,
  reporter:'./tests/live/safe-reporter.ts',outputDir:'./test-results/live-private',
  use:{baseURL,trace:'off',video:'off',screenshot:'off'},
  webServer:baseURL==='http://localhost:3100'?{
    command:'node node_modules/next/dist/bin/next start --port 3100',url:baseURL,reuseExistingServer:false,timeout:60000,
    stdout:'ignore',stderr:'ignore',env:{NODE_ENV:'production'},
  }:undefined,
});
