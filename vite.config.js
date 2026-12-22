import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// base: './' → App läuft auch aus einem Unterordner / von einem USB-Stick-Webserver
const stamp = new Date();
const APP_VERSION = `${stamp.getUTCFullYear()}.${String(stamp.getUTCMonth() + 1).padStart(2, '0')}.${String(stamp.getUTCDate()).padStart(2, '0')}-${String(stamp.getUTCHours()).padStart(2, '0')}${String(stamp.getUTCMinutes()).padStart(2, '0')}`;

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  plugins: [
    // version.json: aktuelle Version auf dem Server – die App vergleicht damit und bietet ein Update an
    { name: 'app-version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: APP_VERSION }) }); } },
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // Registrierung in main.jsx (mit Update-Prüfung)
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Sjoelbak Worldcup – Turnier-App',
        short_name: 'Sjoelbak',
        description: 'Offline-Turnier-App: Resultate, TV-Rangliste & Show-Steuerung',
        theme_color: '#0F172A',
        background_color: '#0F172A',
        display: 'standalone',
        orientation: 'landscape',
        start_url: './',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,woff,woff2,png,jpg,webp,mp3}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 2500 },
});
