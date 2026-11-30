import { defineConfig } from '@playwright/test';

const deploymentURL = URL.parse(process.env.DEPLOYMENT_BASE_URL ?? '');
if (
  !deploymentURL ||
  deploymentURL.protocol !== 'https:' ||
  deploymentURL.href !== `${deploymentURL.origin}/`
) {
  throw new Error(
    'Set DEPLOYMENT_BASE_URL to the deployed HTTPS origin without a path, query, fragment, or credentials.'
  );
}

export default defineConfig({
  testDir: './tests/deployment',
  outputDir: './test-results/deployment',
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    browserName: 'chromium',
    baseURL: deploymentURL.origin,
    trace: 'retain-on-failure',
  },
});
