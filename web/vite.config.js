import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// ✅ Updated Vite config to proxy API calls to Node.js backend
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: {
      '/api': 'http://localhost:8080',
      '/uploads': 'http://localhost:8080',
      '/outputs': 'http://localhost:8080',
    },
  },
})
