import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Vite configuration.
// - react():       JSX + fast refresh
// - tailwindcss(): Tailwind CSS v4
// - VitePWA():     generates the web app manifest + a service worker,
//                  which makes the app installable and usable offline.
export default defineConfig({
  // The app is cached by the service worker, so a bigger bundle is fine.
  build: { chunkSizeWarningLimit: 1500 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate', // silently update the service worker when a new version is deployed
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Work Progress Tracker',
        short_name: 'Progress',
        description: 'Track your work, study and other hours locally on your own device.',
        theme_color: '#4f46e5',
        background_color: '#0f172a',
        display: 'standalone', // opens in its own window when installed
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Single page app: unknown URLs fall back to index.html when offline.
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
})
