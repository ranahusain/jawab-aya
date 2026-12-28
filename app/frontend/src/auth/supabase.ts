import { AuthClient } from '@supabase/auth-js'

// Google sends people back with ?code=... or ?error=... in the address. This is
// read first, because the Supabase client cleans the address.
export const cameFromGoogle = /[?&#](code|error)=/.test(window.location.search + window.location.hash)

// Used only to sign in and out. All other data goes through our backend.
// This is the login part of Supabase alone, which keeps the download small.
export const auth = new AuthClient({
  url: `${import.meta.env.VITE_SUPABASE_URL}/auth/v1`,
  headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  storageKey: 'jawab-aya-login',
  flowType: 'pkce',
})

export async function signInWithGoogle() {
  const { error } = await auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/`,
      // Lets people with more than one Google account choose.
      queryParams: { prompt: 'select_account' },
    },
  })
  if (error) throw error
}

// Signs out on this device only.
export async function signOut() {
  await auth.signOut({ scope: 'local' })
}
