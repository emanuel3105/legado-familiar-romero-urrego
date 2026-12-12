import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: '/legado-familiar-romero-urrego/',
  plugins: [
    react(),

    VitePWA({
      registerType: 'autoUpdate',

      manifest: {
        id: './',
        name: 'Legado Familiar - Familia Romero Urrego',
        short_name: 'Legado Familiar',
        description: 'Nuestra historia, nuestras raices y nuestro legado familiar.',
        lang: 'es',
        theme_color: '#344936',
        background_color: '#f4f0e5',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',

        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },

      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: [
          '**/*.{js,css,html,ico,png,svg,woff2}'
        ],
        runtimeCaching: []
      },

      devOptions: {
        enabled: false
      }
    })
  ]
})

