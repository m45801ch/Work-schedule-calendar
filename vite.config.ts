import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [
        react(),
        VitePWA({
          registerType: 'autoUpdate',
          devOptions: {
            enabled: true
          },
          manifest: {
            name: 'Work Schedule Calendar',
            short_name: 'Schedule',
            start_url: '/',
            display: 'standalone',
            background_color: '#ffffff',
            theme_color: '#1e90ff',
            icons: [
              {
                src: '/lovepik-calendar-png-image_400219366_wh1200.png',
                sizes: '192x192',
                type: 'image/png'
              },
              {
                src: '/lovepik-calendar-png-image_400219366_wh1200.png',
                sizes: '512x512',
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
