import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  outputDir: 'qa/playwright',
  timeout: 150000,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:3000',
    video: 'on',
    actionTimeout: 10000,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: true,
  },
});
