import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

function rewritePlaygroundFrameUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  if (url === '/playground-frame' || url.startsWith('/playground-frame?')) {
    return '/playground-frame.html' + url.slice('/playground-frame'.length);
  }
  return url;
}

// Serve the clean production URL `/playground-frame` in dev and preview too, so
// the preview iframe never relies on a redirect (service workers reject
// redirected navigation responses).
const playgroundFramePlugin: Plugin = {
  name: 'playground-frame-clean-url',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      req.url = rewritePlaygroundFrameUrl(req.url);
      next();
    });
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, _res, next) => {
      req.url = rewritePlaygroundFrameUrl(req.url);
      next();
    });
  },
};

export default defineConfig({
  // Publish at the site root so assets work on the custom domain and Pages host.
  base: '/',
  plugins: [react(), tailwindcss(), playgroundFramePlugin],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname || process.cwd(), '.'),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              // Keep React in its own long-cache chunk without pulling lazy
              // libraries such as DOMPurify or QR helpers into the entry page.
              name: 'react-vendor',
              test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
              minSize: 1,
              priority: 30,
            },
            {
              // Keep pdf-lib and its parser dependencies together. Splitting
              // these CommonJS/ESM interop modules into the generic vendor
              // chunk can break browser-side PDFDocument.load at runtime.
              name: 'pdf-vendor',
              test: /node_modules[\\/](?:pdf-lib|pako|@pdf-lib)[\\/]/,
              minSize: 1,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  server: {
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
    allowedHosts: process.env.FREECODE_PREVIEW_HOST ? [process.env.FREECODE_PREVIEW_HOST] : [],
  },
});
