import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    alias: { 'server-only': 'next/dist/compiled/server-only/empty.js' },
    include: [
      'apps/demo/tests/**/*.test.tsx',
      'packages/*/tests/**/*.test.{ts,mjs}',
      'tests/**/*.test.{ts,mjs}',
    ],
  },
});
