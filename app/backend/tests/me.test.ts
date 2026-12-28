import { type webcrypto, generateKeyPairSync, sign } from 'node:crypto'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/app.js'

// A made-up Supabase project with its own signing key.
const ours = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const stranger = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const publicKey: webcrypto.JsonWebKey = ours.publicKey.export({ format: 'jwk' })
const jwks = { keys: [{ ...publicKey, kid: 'test-key', alg: 'ES256', use: 'sig', key_ops: ['verify'] }] }

function makeToken({ key = ours.privateKey, role = 'authenticated', expiresIn = 3600 } = {}) {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const content = [
    encode({ alg: 'ES256', typ: 'JWT', kid: 'test-key' }),
    encode({ sub: 'student-a', role, iat: now, exp: now + expiresIn }),
  ].join('.')
  const signature = sign('sha256', Buffer.from(content), { key, dsaEncoding: 'ieee-p1363' })
  return `${content}.${signature.toString('base64url')}`
}

const row = { display_name: 'Ayesha', reminder_days: 14, consented_at: '2026-12-27T10:00:00+00:00' }
const profile = { displayName: 'Ayesha', reminderDays: 14, consentedAt: row.consented_at }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('/api/me', () => {
  const database = vi.fn<(url: string, init: RequestInit) => Response>()

  beforeEach(() => {
    database.mockReset()
    vi.stubGlobal('fetch', async (input: string | URL, init: RequestInit = {}) => {
      const url = String(input)
      return url.endsWith('/.well-known/jwks.json') ? json(jwks) : database(url, init)
    })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  const getMe = (token: string) => request(app).get('/api/me').set('Authorization', `Bearer ${token}`)
  const consent = (body: object) =>
    request(app).post('/api/me/consent').set('Authorization', `Bearer ${makeToken()}`).send(body)

  it('refuses a request without a token', async () => {
    const res = await request(app).get('/api/me')
    expect(res.status).toBe(401)
  })

  it.each([
    ['broken', () => 'not-a-token'],
    ['expired', () => makeToken({ expiresIn: -60 })],
    ['signed by someone else', () => makeToken({ key: stranger.privateKey })],
    ['for a visitor', () => makeToken({ role: 'anon' })],
  ])('refuses a token that is %s', async (_name, token) => {
    const res = await getMe(token())
    expect(res.status).toBe(401)
    expect(database).not.toHaveBeenCalled()
  })

  it('shows an empty profile before consent', async () => {
    database.mockReturnValue(json([]))
    const res = await getMe(makeToken())
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ profile: null })
    expect(res.headers['cache-control']).toBe('private, no-store')
  })

  it('reads the profile with the user’s own token', async () => {
    database.mockReturnValue(json([row]))
    const token = makeToken()
    const res = await getMe(token)
    expect(res.body).toEqual({ profile })
    const headers = new Headers(database.mock.calls[0]?.[1].headers)
    expect(headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('hides database errors from the user', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    database.mockReturnValue(json({ message: 'secret detail', code: 'XX000' }, 500))
    const res = await getMe(makeToken())
    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Something went wrong' })
  })

  it('saves only the name, without spaces around it', async () => {
    database.mockReturnValue(json(row, 201))
    const res = await consent({ displayName: '  Ayesha ', understood: true, consented_at: '2000-01-01' })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ profile })
    expect(JSON.parse(String(database.mock.calls[0]?.[1].body))).toEqual({ display_name: 'Ayesha' })
  })

  it('returns the saved profile when setup is sent twice', async () => {
    database
      .mockReturnValueOnce(json({ message: 'duplicate key', code: '23505' }, 409))
      .mockReturnValueOnce(json([row]))
    const res = await consent({ displayName: 'Someone', understood: true })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ profile })
  })

  it.each([
    ['the box is not ticked', { displayName: 'Ayesha', understood: false }],
    ['the box is missing', { displayName: 'Ayesha' }],
    ['the name is empty', { displayName: '   ', understood: true }],
    ['the name has no letter', { displayName: '123', understood: true }],
    ['the name is too long', { displayName: 'a'.repeat(51), understood: true }],
  ])('saves nothing when %s', async (_name, body) => {
    const res = await consent(body)
    expect(res.status).toBe(400)
    expect(database).not.toHaveBeenCalled()
  })

  // The second name has an invisible joining character, which Urdu text can use.
  it.each(['عائشہ', 'نور\u200cجہاں'])('accepts a name in Urdu', async (name) => {
    database.mockReturnValue(json({ ...row, display_name: name }, 201))
    const res = await consent({ displayName: name, understood: true })
    expect(res.body.profile.displayName).toBe(name)
  })
})
