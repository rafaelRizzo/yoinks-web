// Vite com Tailwind v4 e proxy de /api para o servidor local (yt-dlp)
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import {defineConfig} from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {alias: {'@': path.resolve(import.meta.dirname, 'src')}},
  server: {proxy: {'/api': 'http://127.0.0.1:4747'}},
})
