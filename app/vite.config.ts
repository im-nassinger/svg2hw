import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths, so the same build works at a domain root or in a subfolder
  // (e.g. nassinger.com/projects/svg2hw/).
  base: './',
  plugins: [react()],
})
