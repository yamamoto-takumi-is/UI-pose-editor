import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: resolve(import.meta.dirname, 'dist-server'),
    emptyOutDir: true,
    target: 'node22',
    ssr: resolve(import.meta.dirname, 'src/server.ts'),
    rollupOptions: {
      output: {
        entryFileNames: 'server.js',
      },
    },
  },
});
