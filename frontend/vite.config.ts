/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { appVersionDefine } from './scripts/appVersion'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  const apiTarget = env.API_PROXY_TARGET || 'http://localhost:8000'
  const allowTunnel = env.ALLOW_TUNNEL === '1'

  return {
    define: appVersionDefine(),
    plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'SDF Lift',
        short_name: 'SDF Lift',
        description: 'Suivi d’entraînement de musculation mobile-first',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'fr',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Offline-first: every JS/CSS chunk (including lazy views) is precached.
        globPatterns: [
          '**/*.{js,css,html,svg,png,ico,webmanifest}',
          // Material 3 theme font (Latin subset covers FR/EN) so it works offline.
          '**/google-sans-flex-latin-wght-*.woff2',
        ],
        // Future FastAPI routes must never be served from the SPA fallback.
        // /classic/ is the classic interface (its own index.html, precached above).
        navigateFallbackDenylist: [/^\/api\//, /^\/classic\//],
      },
    }),
  ],
  test: {
    exclude: ['**/node_modules/**', 'classic/**', 'public/**'],
    server: {
      deps: {
        // Its 2025 color spec uses an extension-less ESM import that plain
        // Node rejects; let Vite transform it like it does in the app build.
        inline: ['@material/material-color-utilities'],
      },
    },
  },
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  server: {
    // Dev: forward API calls to the local FastAPI backend (phase 3)
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
    // Preview (build de prod) : même proxy, + accès tunnel uniquement si ALLOW_TUNNEL=1
    preview: {
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
      ...(allowTunnel ? { allowedHosts: ['.trycloudflare.com'] } : {}),
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor')) {
              return 'vendor-charts'
            }
            if (id.includes('motion') || id.includes('framer')) return 'vendor-motion'
            if (id.includes('@dnd-kit')) return 'vendor-dnd'
            if (
              id.includes('react-dom') ||
              id.includes('/react/') ||
              id.includes('\\react\\') ||
              id.includes('scheduler')
            ) {
              return 'vendor-react'
            }
            return 'vendor'
          },
        },
      },
    },
  }
})
