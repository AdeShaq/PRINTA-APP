/// <reference types="vitest/config" />
import path from 'path';
import { readFileSync } from 'fs';
import { defineConfig } from 'vite';

// `vite preview` serves the same security headers as production (vercel.json).
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'));
const securityHeaders: Record<string, string> = Object.fromEntries(
  vercel.headers[0].headers.map((h: { key: string; value: string }) => [h.key, h.value]),
);

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    sourcemap: false,
    // The QR poster chunk (jsPDF + html2canvas) is large but lazy-loaded only when a printer opens it.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Keep the PDF/canvas libraries (only used by the QR poster) out of the main bundle.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          appwrite: ['appwrite'],
        },
      },
    },
  },
  preview: {
    headers: securityHeaders,
  },
  test: {
    include: ['tests/**/*.test.{js,ts}'],
    environment: 'node',
  },
});
