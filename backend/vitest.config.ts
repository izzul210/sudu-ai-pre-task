import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      // Business rules on their own. Needs no database.
      { test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      // The whole API over HTTP, against a real PostgreSQL.
      { test: { name: 'api', include: ['test/api/**/*.test.ts'], hookTimeout: 30_000 } },
    ],
  },
});
