import request from 'supertest'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import app from '../src/app.js'
import { database, json, makeToken, useFakeSupabase } from './fakeSupabase.js'

beforeEach(() => {
  useFakeSupabase()
  database.mockImplementation(() => new Response(null, { status: 204 }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const send = (body: object) => request(app).post('/api/feedback').send(body)
const saved = () => JSON.parse(String(database.mock.calls[0]?.[1].body)) as unknown

it('saves feedback without a login', async () => {
  const res = await send({ rating: 'confusing', message: '  Line one\nLine two ', contact: '', fromDemo: true })
  expect(res.status).toBe(201)
  expect(saved()).toEqual({
    p_rating: 'confusing',
    p_message: 'Line one\nLine two',
    p_contact: '',
    p_from_demo: true,
  })
})

it('needs only the choice', async () => {
  expect((await send({ rating: 'easy' })).status).toBe(201)
})

it('never passes on who sent it', async () => {
  const token = makeToken()
  await send({ rating: 'easy', userId: 'student-a' }).set('Authorization', `Bearer ${token}`)
  expect(new Headers(database.mock.calls[0]?.[1].headers).get('Authorization')).not.toContain(token)
  expect(JSON.stringify(saved())).not.toContain('student-a')
})

it.each([
  {},
  { rating: 'great' },
  { rating: 'easy', message: 'a'.repeat(1001) },
  { rating: 'easy', contact: 'a'.repeat(101) },
  { rating: 'easy', message: 'bad \u0000 text' },
])('refuses wrong feedback %#', async (body) => {
  expect((await send(body)).status).toBe(400)
  expect(database).not.toHaveBeenCalled()
})

it('explains the daily limit', async () => {
  database.mockImplementation(() => json({ code: 'P0001', message: 'feedback_limit' }, 400))
  const res = await send({ rating: 'easy' })
  expect(res.status).toBe(429)
  expect(res.body.error).toContain('tomorrow')
})

it('hides the details of other problems', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  database.mockImplementation(() => json({ code: 'XX000', message: 'secret detail' }, 400))
  const res = await send({ rating: 'easy' })
  expect(res.status).toBe(500)
  expect(res.text).not.toContain('secret')
})
