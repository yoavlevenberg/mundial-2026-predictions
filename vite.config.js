import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'

// Static demo: relative base so it works from any GitHub Pages sub-path.
export default defineConfig({
  base: './',
  logLevel: 'error',
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
});
