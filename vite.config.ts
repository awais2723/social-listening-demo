import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // the demo dataset is bundled on purpose, so chunks are larger than usual
  build: { chunkSizeWarningLimit: 1200 },
})
