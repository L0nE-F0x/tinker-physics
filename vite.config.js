import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    open: true,
    host: true
  },
  build: {
    target: 'esnext'
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'favicon-48.png', 'apple-touch-icon.png', 'og-image.png'],
      workbox: {
        // the Rapier WASM is base64-inlined into the JS bundle (~2.6 MB), so the
        // precache size limit must be raised for it to work fully offline
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}']
      },
      manifest: {
        name: 'Tinker — Physics Sandbox',
        short_name: 'Tinker',
        description:
          'Build wild Rube-Goldberg machines in a 3D physics sandbox. Drag pieces, hit Action, watch them go. 54 pieces, 10 puzzles, real physics.',
        theme_color: '#0b1020',
        background_color: '#0b1020',
        display: 'standalone',
        orientation: 'landscape',
        start_url: '.',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
});
