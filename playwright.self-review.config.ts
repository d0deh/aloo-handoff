import { defineConfig } from '@playwright/test';
import { deploymentTarget } from './scripts/deployment-targets.mjs';

const phase = process.env.SELF_REVIEW;
if (phase !== 'before' && phase !== 'after') throw new Error('SELF_REVIEW must be before or after');
process.env.SELF_REVIEW_RUN_ID ??= `self-review-${phase}-${Date.now()}`;

// Public preview reads only. browser-fixtures blocks every unmocked API write,
// external request and provider WebSocket before a connection can be made.
export default defineConfig({
  testDir: './tests',
  testMatch: ['**/redesign-matrix.spec.ts', '**/self-review-actions.spec.ts'],
  fullyParallel: false,
  workers: 2,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  outputDir: '.live-results/self-review',
  reporter: [['list']],
  use: {
    baseURL: deploymentTarget('alo-next').origin,
    browserName: 'chromium',
    viewport: { width: 375, height: 812 },
    permissions: ['microphone'],
    serviceWorkers: 'block',
    trace: 'off',
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] },
  },
});
