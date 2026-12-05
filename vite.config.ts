import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages 하위 경로 및 Cloudflare Pages / Vercel 루트 경로 모두에서
// 에셋 및 public/data/playlist.json 경로가 깨지지 않도록 상대 경로(base: './')를 사용합니다.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
  },
})
