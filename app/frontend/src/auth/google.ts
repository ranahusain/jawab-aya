// Google sends people straight back to this site, so its sign-in page and
// emails name this site and not Supabase. Google's answer is an ID token: a
// signed note that says who the person is. Supabase checks it and signs them in.

// Not a secret. It is part of the address of Google's sign-in page.
const clientId = '769393418299-889er27iiolnm26cnjeig8g2g4ipuist.apps.googleusercontent.com'
const storageKey = 'jawab-aya-google'

// Must be listed in Google Cloud under Clients, Authorized redirect URIs.
const returnAddress = () => `${window.location.origin}/`

const toHex = (bytes: Uint8Array) => [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
const randomText = () => toHex(crypto.getRandomValues(new Uint8Array(32)))

async function hash(text: string) {
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))))
}

// Two secrets stay in this browser until Google answers. `state` shows that the
// answer belongs to a sign-in started here, and `nonce` that the token is new.
export async function goToGoogle() {
  const state = randomText()
  const nonce = randomText()
  localStorage.setItem(storageKey, JSON.stringify({ state, nonce }))
  const address = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  address.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: returnAddress(),
    response_type: 'id_token',
    scope: 'openid email profile',
    state,
    nonce: await hash(nonce),
    // Lets people with more than one Google account choose.
    prompt: 'select_account',
  }).toString()
  window.location.assign(address)
}

export type GoogleAnswer = { token: string; nonce: string } | 'failed' | null

// Null when this page was not opened by Google.
export function readGoogleAnswer(): GoogleAnswer {
  const answer = new URLSearchParams(window.location.hash.slice(1))
  const token = answer.get('id_token')
  if (!token && !answer.has('error')) return null

  // The token must not stay in the address or the browser history.
  window.history.replaceState(null, '', window.location.pathname)
  const saved = localStorage.getItem(storageKey)
  localStorage.removeItem(storageKey)
  if (!token || !saved) return 'failed'
  const { state, nonce } = JSON.parse(saved) as { state: string; nonce: string }
  return answer.get('state') === state ? { token, nonce } : 'failed'
}
