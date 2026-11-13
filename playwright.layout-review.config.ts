import {defineConfig} from '@playwright/test';
import {deploymentTarget} from './scripts/deployment-targets.mjs';

const phase=process.env.LAYOUT_REVIEW;
if(phase!=='before'&&phase!=='after')throw new Error('LAYOUT_REVIEW must be before or after');
// Reuse the deny-by-default browser-fixtures guard: the sole remote origin is
// alo-next, public GET/HEAD only. Every API request and provider socket is mocked.
process.env.SELF_REVIEW=phase;
process.env.SELF_REVIEW_RUN_ID??=`layout-review-${phase}-${Date.now()}`;
export default defineConfig({
  testDir:'./tests',testMatch:['**/redesign-matrix.spec.ts','**/self-review-actions.spec.ts','**/layout-interruptions.spec.ts'],
  fullyParallel:false,workers:2,timeout:300_000,expect:{timeout:10_000},
  outputDir:'.live-results/layout-review',reporter:[['list']],
  use:{baseURL:deploymentTarget('alo-next').origin,browserName:'chromium',viewport:{width:375,height:812},permissions:['microphone'],serviceWorkers:'block',trace:'off',screenshot:'only-on-failure',
    launchOptions:{args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']}},
});
