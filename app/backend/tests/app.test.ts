import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../src/app.js'

describe('app', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('says that the server and Supabase are working', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('http://supabase.test/auth/v1/health')
  })

  it.each([
    ['refuses the key', () => Promise.resolve(new Response('{}', { status: 401 }))],
    ['is not reachable', () => Promise.reject(new Error('offline'))],
  ])('reports a problem when Supabase %s', async (_name, reply) => {
    vi.stubGlobal('fetch', vi.fn(reply))
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(503)
    expect(res.body.status).toBe('error')
  })

  it('returns a JSON 404 for an unknown address', async () => {
    const res = await request(app).get('/api/unknown')
    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Not found' })
  })

  it('refuses broken JSON without showing details', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{broken')
    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'The request is not valid' })
  })
})
