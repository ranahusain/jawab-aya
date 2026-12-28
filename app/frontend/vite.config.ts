import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // Stops here if a setting is missing, so a broken website never goes online.
  const env = loadEnv(mode, import.meta.dirname)
  if (!env.VITE_SUPABASE_URL) throw new Error('VITE_SUPABASE_URL is missing. See .env.example')
  if (!env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY must be the publishable key. See .env.example')
  }

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      // Sends /api requests to the backend, so both share one address.
      proxy: { '/api': 'http://localhost:3001' },
    },
  }
})
