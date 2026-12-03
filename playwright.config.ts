import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173/kubeverse/';

export default defineConfig({
  testDir: './tests',
  testMatch: /(e2e|baseline)\/.*\.spec\.ts$/,
  retries: 0,
  workers: 2,
  timeout: 45_000,
  fullyParallel: true,
  use: { baseURL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile', use: { ...devices['iPhone 13'], reducedMotion: 'reduce' } },
  ],
});
