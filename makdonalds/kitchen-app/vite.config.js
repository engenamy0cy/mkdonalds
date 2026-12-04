import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: {
      '/ws': {
        target: 'ws://127.0.0.1:8888',
        ws: true,
        changeOrigin: true,
      },
    },
  },
})
