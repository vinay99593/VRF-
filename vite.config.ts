import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const allowedPreviewHosts = [
    '.run.app',
    '.aistudio.google.com',
    'localhost',
    '127.0.0.1',
  ];

  const allowedCorsOrigins: (string | RegExp)[] = [
    /^https?:\/\/(?:(?:[^:]+\.)?localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/,
    /^https:\/\/[a-z0-9-]+\.(?:[a-z0-9-]+\.)*run\.app(?::\d+)?$/i,
    /^https:\/\/(?:[a-z0-9-]+\.)*aistudio\.google\.com(?::\d+)?$/i,
  ];

  if (process.env.APP_URL) {
    try {
      const appUrl = new URL(process.env.APP_URL);
      if (!allowedPreviewHosts.includes(appUrl.hostname)) {
        allowedPreviewHosts.push(appUrl.hostname);
      }
      allowedCorsOrigins.push(appUrl.origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }

  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: allowedPreviewHosts,
      cors: {
        origin: allowedCorsOrigins,
        credentials: true,
      },
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    preview: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: allowedPreviewHosts,
    },
  };
});
