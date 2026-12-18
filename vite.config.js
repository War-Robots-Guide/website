import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { configDefaults } from 'vitest/config'
import { getImageVersions } from './scripts/imageVersions.js'

const offlineShell = 'index.html?offline'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: '/',
  define: {
    __IMAGE_VERSIONS__: command === 'build' ? getImageVersions('public') : {},
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'WRGICON.png'],
      manifest: {
        name: 'War Robots Guide Database',
        short_name: 'WR Guide',
        description: 'Find optimal builds, check out tier lists, chart weapon DPS, and more at the WRG database!',
        theme_color: '#0a0e17',
        background_color: '#0a0e17',
        display: 'standalone',
        orientation: 'any',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'WRGICON.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'WRGICON.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'WRGICON.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'WRGICON.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          }
        ]
      },
      workbox: {
        // Keep route chunks out of the install-time precache so that React's
        // dynamic imports remain genuinely on-demand. Requested chunks are
        // cached below for subsequent visits.
        globPatterns: ['**/*.{css,ico,png,svg,webmanifest}', 'index.html'],
        globIgnores: ['images/**'],
        dontCacheBustURLsMatching: /\.[0-9a-f]{8}\./,
        manifestTransforms: [async (manifest) => ({
          manifest: manifest.map((entry) => {
            // Keep the shell revision tied to the build without precaching live URLs.
            if (entry.url === 'index.html') return { ...entry, url: offlineShell }
            // Match PilotSkillsTab's encoded filenames, including commas.
            if (entry.url.startsWith('pilot-skills/')) {
              return { ...entry, url: entry.url.split('/').map(encodeURIComponent).join('/') }
            }
            return entry
          }),
        })],
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request, sameOrigin }) => sameOrigin && request.mode === 'navigate',
            handler: 'NetworkOnly',
            options: {
              precacheFallback: { fallbackURL: offlineShell },
              plugins: [{
                // Workbox's fetchOptions do not apply to navigation requests.
                requestWillFetch: ({ request }) => new Request(request, { cache: 'no-cache' }),
              }],
            },
          },
          {
            // Only immutable, content-versioned URLs are safe to serve cache-first.
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && url.pathname.startsWith('/images/') && url.searchParams.has('v'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'item-images-v1',
              expiration: {
                maxEntries: 256,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/assets\/.*\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'lazy-route-scripts-v1',
              expiration: {
                maxEntries: 64,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && (url.pathname.startsWith('/backgrounds/') || url.pathname === '/banner.webp') && url.searchParams.has('v'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'route-backgrounds-v1',
              expiration: {
                maxEntries: 16,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      }
    })
  ],
  test: {
    exclude: [...configDefaults.exclude, 'tests/browser/**'],
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    globals: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('scheduler')) {
              return 'vendor-react';
            }
            if (id.includes('lucide')) {
              return 'vendor-lucide';
            }
            return 'vendor';
          }
        }
      }
    }
  }
}))
