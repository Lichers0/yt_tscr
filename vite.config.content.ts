import { defineConfig } from 'vite';
import { resolve } from 'path';

// Content script build (IIFE, no code splitting, all inlined)
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        content: resolve(__dirname, 'src/content/index.ts'),
      },
      output: {
        format: 'iife',
        entryFileNames: '[name].js',
      },
    },
    outDir: 'dist',
    emptyOutDir: false, // Don't clear dist (panel already built)
  },
});
