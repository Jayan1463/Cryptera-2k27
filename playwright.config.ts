import { defineConfig } from '@playwright/test';
const testPort = Number(process.env.C7_TEST_PORT || 3000);
export default defineConfig({
  testDir: './tests',
  outputDir: 'qa/playwright',
  timeout: 150000,
  workers: 1,
  use: {
    baseURL: `http://127.0.0.1:${testPort}`,
    video: 'on',
    actionTimeout: 10000,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: testPort !== 3000 ? undefined : {
    command: 'npm run dev -- --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
  },
});
