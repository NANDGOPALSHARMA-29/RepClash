import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'REP-CLASH',
        short_name: 'REP-CLASH',
        description: 'Count. Compete. Conquer. Camera-based push-up counter and fitness tracker.',
        theme_color: '#090b0a',
        background_color: '#090b0a',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,ico,png,webp,svg,woff2,ttf}'],
        // Keep the MediaPipe runtime out of the landing page installation.
        globIgnores: ['**/vision_wasm*.js', '**/poseLandmarker-*.js', '**/poseWorker-*.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        // Never cache API or sensitive authentication responses.
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(?:poseLandmarker|poseWorker)-[\w-]+\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'pose-runtime', expiration: { maxEntries: 3 } },
          },
          {
            urlPattern: /\/assets\/vision_wasm[\w-]+\.(js|wasm)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'pose-wasm', expiration: { maxEntries: 4 } },
          },
          {
            urlPattern:
              /^https:\/\/cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@[^/]+\/wasm\//,
            handler: 'CacheFirst',
            options: { cacheName: 'pose-assets-v1', cacheableResponse: { statuses: [0, 200] } },
          },
          {
            urlPattern: /^\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
