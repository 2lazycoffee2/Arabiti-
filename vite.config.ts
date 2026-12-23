import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // L'enregistrement est fait par src/utils/update.ts, qui choisit aussi le
      // moment de recharger la page.
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // L'audio pèse plusieurs dizaines de Mo : l'imposer à l'installation
        // serait absurde. Chaque clip est gardé à sa première écoute, et reste
        // disponible hors ligne ensuite.
        runtimeCaching: [
          {
            urlPattern: /\/audio\/.*\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'arabiti-audio',
              expiration: { maxEntries: 3000, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
              // Safari ne demande un son que par tranches : sans cela, la
              // réponse gardée en cache ne se lirait pas.
              rangeRequests: true,
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'arabiti-polices',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      manifest: {
        name: 'Arabiti',
        short_name: 'Arabiti',
        description: 'Apprendre l’arabe standard, de la première lettre au niveau B1.',
        lang: 'fr',
        theme_color: '#3a63a3',
        background_color: '#f5f2ec',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  base: '/Arabiti-/', // doit correspondre au nom du dépôt GitHub Pages
})
