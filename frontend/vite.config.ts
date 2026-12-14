import vue from '@vitejs/plugin-vue';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  // The API reads the same .env at the repository root, so both agree on the port.
  const { PORT = '4000' } = loadEnv(mode, '..', 'PORT');

  return {
    plugins: [vue()],
    server: {
      port: 5180,
      // The browser only ever talks to one origin, so the API needs no CORS setup.
      proxy: { '/api': `http://localhost:${PORT || '4000'}` },
    },
    test: { environment: 'jsdom', include: ['test/**/*.test.ts'] },
  };
});
