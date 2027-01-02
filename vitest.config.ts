import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    pool: 'forks',
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['intelligent-layer/duplicate-task-detector/**/*.ts'],
      exclude: ['**/*.test.ts', '**/types.ts'],
      reporter: ['text', 'json-summary'],
      thresholds: {
        branches: 100,
      },
    },
    // Keep deterministic sequential execution.
    fileParallelism: false,
    // The suite is small, so a single worker keeps memory use predictable on
    // low-RAM machines while the emulator and dev server are running.
    maxWorkers: 1,
    minWorkers: 1,
  },
});
