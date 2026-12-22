import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.{ts,tsx}'],
    testTimeout: 20_000,
    // Server test files create and migrate a real database in beforeAll: slow when the whole
    // suite runs in parallel on a busy machine.
    hookTimeout: 30_000,
  },
});
