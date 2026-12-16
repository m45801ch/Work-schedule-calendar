import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    // 預設用 '/'，適用 Vercel、Netlify 與 Android App（Capacitor）
    // 只有 GitHub Pages 專案網址（https://<user>.github.io/Work-schedule-calendar/）
    // 需要用 --mode ghpages 建置，前綴才是 /Work-schedule-calendar/
    const BASE = mode === 'ghpages' ? '/Work-schedule-calendar/' : '/';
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
            cleanupOutdatedCaches: true,
            clientsClaim: true,
            skipWaiting: true,
            runtimeCaching: [
              {
                urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'images-cache',
                  expiration: {
                    maxEntries: 60,
                    maxAgeSeconds: 60 * 60 * 24 * 30 // 30 days
                  }
                }
              },
              {
                // 自動抓取的 TaiwanCalendar 年度假日 JSON：快取後可在離線時使用
                urlPattern: /^https:\/\/cdn\.jsdelivr\.net\/gh\/ruyut\/TaiwanCalendar\//,
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'taiwan-calendar-cache',
                  expiration: {
                    maxEntries: 20,
                    maxAgeSeconds: 60 * 60 * 24 * 30
                  }
                }
              },
              {
                // 字型與 Tailwind CDN：離線時也能用快取顯示
                urlPattern: /^https:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.tailwindcss\.com)\//,
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'cdn-cache',
                  expiration: {
                    maxEntries: 30,
                    maxAgeSeconds: 60 * 60 * 24 * 30
                  }
                }
              }
            ]
          },
          manifest: {
            name: 'Work Schedule Calendar',
            short_name: 'Schedule',
            lang: 'zh-TW',
            orientation: 'portrait',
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
