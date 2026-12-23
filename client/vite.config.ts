import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Served from https://achalrajyaguru.github.io/ice-breaker/ on GitHub Pages.
export default defineConfig({
  base: '/ice-breaker/',
  plugins: [react()],
  test: { environment: 'jsdom', setupFiles: ['src/__tests__/setup.ts'] },
})
