import { AuthClient } from '@supabase/auth-js'
import { readGoogleAnswer } from './google'

// Used only to sign in and out. All other data goes through our backend.
// This is the login part of Supabase alone, which keeps the download small.
export const auth = new AuthClient({
  url: `${import.meta.env.VITE_SUPABASE_URL}/auth/v1`,
  headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
  storageKey: 'jawab-aya-login',
  // google.ts reads Google's answer from the address.
  detectSessionInUrl: false,
})

async function finishSignIn() {
  const answer = readGoogleAnswer()
  if (!answer) return true
  if (answer === 'failed') return false
  const { error } = await auth.signInWithIdToken({ provider: 'google', ...answer })
  return !error
}

// Runs once, when the page opens. False if someone came back from Google and
// the sign-in didn't work.
export const signInFinished = finishSignIn().catch(() => false)

// Signs out on this device only.
export async function signOut() {
  await auth.signOut({ scope: 'local' })
}
