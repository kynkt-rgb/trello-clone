/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // 5173 が使われていたら、5174 などにずらさずエラーで止める（CLAUDE.md「開発サーバーのポート」）
    strictPort: true,
    // /api/... へのアクセスをバックエンド（Spring Boot）へ転送する。
    // 画面と API が同じ場所（5173）に見えるので、CORS の設定がいらない（docs/tech-stack.md 5 章）
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
  test: {
    // ブラウザの代わりに jsdom を使って、コンポーネントを描画してテストする
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  },
})
