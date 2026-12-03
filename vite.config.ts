import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  // Publish at the site root so assets work on the custom domain and Pages host.
  base: '/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname || process.cwd(), '.'),
    },
  },
  build: {
    // Temporary diagnostic: keep PDF parser function names readable in browser QA.
    minify: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              // Keep pdf-lib and its parser dependencies together. Splitting
              // these CommonJS/ESM interop modules into the generic vendor
              // chunk can break browser-side PDFDocument.load at runtime.
              name: 'pdf-vendor',
              test: /node_modules[\\/](?:pdf-lib|pako|@pdf-lib)[\\/]/,
              minSize: 1,
              priority: 20,
            },
            {
              name: 'vendor',
              test: /node_modules[\\/]/,
              minSize: 20000,
              maxSize: 240000,
              priority: 10,
            },
            {
              name: 'shared',
              minShareCount: 2,
              minSize: 12000,
              priority: 5,
            },
          ],
        },
      },
    },
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
});
