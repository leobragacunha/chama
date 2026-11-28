import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Cores da marca (docs/00-marca.md, assets/colors.json)
const FLAME = '#FF4F1A';
const CREAM = '#F5F1EA';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // PWA (T009): torna o Chama instalável na tela inicial do celular.
    // Gera no build o manifesto (nome, ícones, cores) e um service worker que guarda os arquivos
    // do app para abrir rápido. Os ícones vêm de assets/favicon/, copiados para public/.
    VitePWA({
      // Quando sai uma versão nova, o service worker se atualiza sozinho na próxima abertura.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Chama',
        short_name: 'Chama',
        description: 'Organize as partidas do seu grupo e divida times equilibrados.',
        lang: 'pt-BR',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: FLAME,
        background_color: CREAM,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Guarda apenas os arquivos do próprio app (JS, CSS, HTML, ícones, fontes).
        // Dados do Supabase NÃO são guardados: o app sempre busca o estado atual do grupo.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,ttf}'],
        // Rotas da SPA (ex.: /convite/abc) abrem o index.html mesmo sem rede.
        navigateFallback: 'index.html',
      },
    }),
  ],
  resolve: {
    alias: {
      // "@/..." aponta para "src/..." (exigido pelo shadcn/ui; espelhado em tsconfig.json)
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
