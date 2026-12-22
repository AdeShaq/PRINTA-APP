/// <reference types="vitest/config" />
import path from 'path';
import { readFileSync } from 'fs';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'icon-192x192.png', 'icon-512x512.png'],
        manifest: {
          name: 'PRINTA',
          short_name: 'PRINTA',
          description: 'Modern Printing Management Application',
          theme_color: '#1E293B',
          background_color: '#F8FAFC',
          display: 'standalone',
          orientation: 'portrait',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png'
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png'
            },
            {
              src: 'maskable-icon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ]
        }
      })
    ],
    // `vite preview` serves the same security headers as production (vercel.json).
    preview: {
      headers: Object.fromEntries(
        JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')).headers[0].headers
          .map((h: { key: string; value: string }) => [h.key, h.value]),
      ),
    },
    build: {
      // The QR poster (jsPDF + html2canvas) is a large chunk, loaded only when a printer opens it.
      chunkSizeWarningLimit: 800,
    },
    test: {
      include: ['tests/**/*.test.{js,ts}'],
      environment: 'node',
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      }
    }
  };
});
