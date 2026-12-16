import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    // GitHub Pages 專案網址：https://<user>.github.io/Work-schedule-calendar/
    // Vercel 部署在網域根目錄，要用 '/' 才能在 Vercel 正常載入
    // Android App（Capacitor）使用本機根目錄，也要用 '/'
    const BASE = process.env.VERCEL || mode === 'capacitor' ? '/' : '/Work-schedule-calendar/';
    return {
      base: BASE,
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          base: BASE,
          includeAssets: ['lovepik-calendar-png-image_400219366_wh1200.png', 'icon-192.png', 'icon-512.png'],
          devOptions: {
            enabled: true
          },
          workbox: {
            runtimeCaching: [
              {
                urlPattern: /\.(?:png|jpg|jpeg|svg|gif)$/,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'images-cache',
                  expiration: {
                    maxEntries: 50,
                    maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
                  }
                }
              }
            ]
          },
          manifest: {
            name: 'Work Schedule Calendar',
            short_name: 'Schedule',
            start_url: BASE,
            scope: BASE,
            display: 'standalone',
            background_color: '#ffffff',
            theme_color: '#1e90ff',
            icons: [
              {
                src: `${BASE}icon-192.png`,
                sizes: '192x192',
                type: 'image/png'
              },
              {
                src: `${BASE}icon-512.png`,
                sizes: '512x512',
                type: 'image/png'
              },
              {
                src: `${BASE}lovepik-calendar-png-image_400219366_wh1200.png`,
                sizes: '1200x1200',
                type: 'image/png'
              }
            ]
          }
        })
      ],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
