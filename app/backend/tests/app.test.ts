import request from 'supertest'
import { describe, expect, it } from 'vitest'
import app from '../src/app.js'

describe('app', () => {
  it('says that the server is working', async () => {
    const res = await request(app).get('/api/health')
    expect(res.status).toBe(200)
    expect(res.body.status).toBe('ok')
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
