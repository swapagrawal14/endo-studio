import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the project site under /endo-studio/; Vercel and local dev serve at /.
export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/endo-studio/' : '/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2500, target: 'es2022' },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
} as any);
