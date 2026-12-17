/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { serviceWorker } from './pwa/plugin.ts'

export default defineConfig({
  plugins: [react(), serviceWorker()],
  // Caminhos relativos: o app funciona em qualquer endereço do GitHub Pages
  // (ex.: https://usuario.github.io/app-financeiro/) sem precisar saber o nome do repositório.
  base: './',
  // Data/hora do build, exibida no app para conferir se o iPhone já pegou a versão nova.
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })),
  },
  test: {
    include: ['src/**/*.test.ts', 'pwa/*.test.ts'],
  },
})
