import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'kokoro-web': fileURLToPath(
        new URL('./node_modules/kokoro-js/dist/kokoro.web.js', import.meta.url),
      ),
    },
  },
  optimizeDeps: {
    exclude: ['kokoro-js', 'kokoro-web'],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1400,
  },
})
