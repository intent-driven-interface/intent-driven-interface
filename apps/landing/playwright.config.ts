import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.LANDING_E2E_PORT ?? 0);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error(
    'LANDING_E2E_PORT must be 0 (automatic) or a TCP port between 1 and 65535.'
  );
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.e2e.ts',
  outputDir: './test-results',
  workers: 3,
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    {
      name: 'tablet',
      use: {
        viewport: { width: 768, height: 1024 },
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'mobile',
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
    { name: 'phone-webkit', use: { ...devices['iPhone 13'] } },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] } },
  ],
  webServer: {
    command: `npm run build && next start --hostname 127.0.0.1 --port ${port}`,
    // Playwright exports named captures to its workers; its baseURL fixture reads this one.
    wait: {
      stdout:
        /Local:\s+(?<PLAYWRIGHT_TEST_BASE_URL>http:\/\/127\.0\.0\.1:\d+)\s/,
    },
    timeout: 120_000,
  },
});
