import { defineConfig } from '@playwright/test';
import './tests/no-external-network';

// One capture-run identity is inherited by every matrix worker.
if(process.env.UPDATE_REDESIGN==='1')process.env.REDESIGN_RUN_ID??=`redesign-${Date.now()}`;

export default defineConfig({
  testDir: './tests',
  testMatch: ['**/e2e.spec.ts', '**/browser.spec.ts', '**/shell-actions.spec.ts', '**/storage-migration.spec.ts', '**/provider-availability.spec.ts', '**/motion*.spec.ts', '**/debug-design.spec.ts', '**/settings.spec.ts', '**/access-design.spec.ts', '**/install-design.spec.ts', '**/access-modal.spec.ts', '**/design-pass.spec.ts', '**/redesign-matrix.spec.ts', '**/fix-ui.spec.ts', '**/self-review-actions.spec.ts', '**/layout-home.spec.ts', '**/layout-conversation.spec.ts', '**/layout-leftovers.spec.ts', '**/auto-recovery-status.spec.ts', '**/auto-dock.spec.ts', '**/layout-interruptions.spec.ts', '**/layout-listener.spec.ts'],
  fullyParallel: false,
  workers: 1,
  timeout: 40_000,
  expect: { timeout: 8_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3000',
    browserName: 'chromium',
    viewport: { width: 390, height: 844 },
    permissions: ['microphone'],
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE ::1'],
    },
  },
  webServer: {
    command: 'npm start',
    // Nonsecret placeholders expose configured availability; external traffic is still blocked.
    env: { TESTER_PASSCODE: 'local-e2e-passcode', OPENAI_API_KEY: 'fixture-openai-key', GEMINI_API_KEY: 'fixture-gemini-key', NODE_OPTIONS: '--experimental-strip-types --import=./tests/no-external-network.ts' },
    url: 'http://localhost:3000',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
