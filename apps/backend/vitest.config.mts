import { defineConfig } from 'vitest/config';

export default defineConfig(() => ({
  root: import.meta.dirname,
  cacheDir: '../../node_modules/.vite/apps/backend',
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    name: 'backend',
    watch: false,
    globals: true,
    environment: 'node',
    include: ['{src,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}'],
    passWithNoTests: true,
    reporters: ['default'],
    // Integration tests share one PostgreSQL test database; files must not run concurrently
    fileParallelism: false,
    globalSetup: ['./tests/global-setup.ts'],
    env: {
      // Overrides .env: tests run against jellyblogdb_test, never the dev database
      POSTGRES_DB: 'jellyblogdb_test',
      JWT_SECRET: 'test-secret-not-for-production',
      S3_ENCRYPTION_KEY: 'test-s3-encryption-key',
      // Keep the test output clean and avoid spawning pino-pretty workers
      LOG_LEVEL: 'silent',
      LOG_PRETTY: 'false',
    },
    coverage: {
      reportsDirectory: '../../coverage/apps/backend',
      provider: 'v8' as const,
    }
  },
}));
