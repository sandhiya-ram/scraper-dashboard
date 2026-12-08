
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  base: '/scraper-dashboard/',
  build: {
    outDir: '../docs',
    emptyOutDir: true,
  },
})
