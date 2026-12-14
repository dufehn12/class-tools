import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: '수업 도구',
        short_name: '수업 도구',
        lang: 'ko',
        display: 'fullscreen',
        background_color: '#fff8e7',
        theme_color: '#ffb84d',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      // 글꼴은 미리 받지 않고, 처음 쓸 때 받아 저장해 둔다(오프라인에서도 쓰이게)
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp}'],
        runtimeCaching: [{ urlPattern: ({ request }) => request.destination === 'font', handler: 'CacheFirst',
          options: { cacheName: 'fonts', expiration: { maxEntries: 30 } } }],
      },
    }),
  ],
  test: { environment: 'jsdom' },
});
