import { createClient } from '@supabase/supabase-js'
import { env } from '../config/env.js'

const serverAuth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }

// Only checks login tokens. It never signs anyone in.
export const authClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
  auth: serverAuth,
})

// Talks to the database without a login. Only for things that any visitor can do.
export const visitorClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
  auth: serverAuth,
})

// Every other database call uses the user's own token, so the database's privacy
// rules decide what they can see and change.
export function createUserClient(token: string) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    auth: serverAuth,
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
}

export type UserClient = ReturnType<typeof createUserClient>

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
