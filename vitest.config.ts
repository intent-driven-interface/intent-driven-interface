import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    alias: { 'server-only': 'next/dist/compiled/server-only/empty.js' },
    include: [
      'apps/demo/src/**/*.test.{ts,tsx}',
      'packages/*/src/**/*.test.{ts,tsx}',
      'packages/*/tests/**/*.test.{ts,mjs}',
      'packages/*/tests/**/*.e2e.mjs',
    ],
  },
});
