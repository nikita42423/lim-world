import { defineConfig } from 'vite';

export default defineConfig({
  base: '/lim-world/',
  server: {
    open: true,
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1200,
  },
});
