import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { serviceWorker } from './scripts/sw-plugin';

export default defineConfig({
  plugins: [react(), serviceWorker()],
  // Göreli yollar: dist klasörü herhangi bir alt dizinden sunulabilir.
  base: './',
  server: { port: 5180 },
  preview: { port: 4180 },
});
