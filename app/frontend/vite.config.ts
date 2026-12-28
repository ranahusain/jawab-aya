import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Sends /api requests to the backend, so both share one address.
    proxy: { '/api': 'http://localhost:3001' },
  },
})
