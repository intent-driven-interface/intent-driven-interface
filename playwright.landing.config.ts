import { defineConfig } from '@playwright/test';

const port = 3101;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/landing',
  use: { browserName: 'chromium', baseURL, trace: 'retain-on-failure' },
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
  ],
  webServer: {
    command: `npm run build:landing && npm exec --workspace=landing -- next start --hostname 127.0.0.1 --port ${port}`,
    url: baseURL,
    timeout: 120_000,
  },
});
