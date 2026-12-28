import { env } from '../config/env.js'

// Asks Supabase if it is awake and accepts our key.
export async function isSupabaseReady(): Promise<boolean> {
  try {
    const response = await fetch(new URL('/auth/v1/health', env.SUPABASE_URL), {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(5000),
    })
    return response.ok
  } catch {
    return false
  }
}
