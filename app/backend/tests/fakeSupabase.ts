import { type webcrypto, generateKeyPairSync, sign } from 'node:crypto'
import { vi } from 'vitest'

// A made-up Supabase project with its own signing key.
const ours = generateKeyPairSync('ec', { namedCurve: 'P-256' })
export const stranger = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const publicKey: webcrypto.JsonWebKey = ours.publicKey.export({ format: 'jwk' })
const jwks = { keys: [{ ...publicKey, kid: 'test-key', alg: 'ES256', use: 'sig', key_ops: ['verify'] }] }

export function makeToken({ key = ours.privateKey, role = 'authenticated', expiresIn = 3600 } = {}) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const content = [
    encode({ alg: 'ES256', typ: 'JWT', kid: 'test-key' }),
    encode({ sub: 'student-a', role, iat: now, exp: now + expiresIn }),
  ].join('.')
  const signature = sign('sha256', Buffer.from(content), { key, dsaEncoding: 'ieee-p1363' })
  return `${content}.${signature.toString('base64url')}`
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// Answers every database call. Each test decides what it returns.
export const database = vi.fn<(url: string, init: RequestInit) => Response>()

// Replaces the internet, so tests never reach the real project.
export function useFakeSupabase() {
  database.mockReset()
  vi.stubGlobal('fetch', async (input: string | URL, init: RequestInit = {}) => {
    const url = String(input)
    return url.endsWith('/.well-known/jwks.json') ? json(jwks) : database(url, init)
  })
}
