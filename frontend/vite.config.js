import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    // Las llamadas a /api se mandan al backend: no hay que escribir localhost:3001 en el código
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
