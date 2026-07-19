import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    setupFiles: ['./test/setup.ts'],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // One DB connection shared across the suite — run serially.
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
  },
});
