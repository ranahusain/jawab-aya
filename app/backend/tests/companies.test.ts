import request from 'supertest'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import app from '../src/app.js'
import { database, json, makeToken, useFakeSupabase } from './fakeSupabase.js'

beforeEach(useFakeSupabase)
afterEach(() => vi.unstubAllGlobals())

const get = (path: string) => request(app).get(path).set('Authorization', `Bearer ${makeToken()}`)
const sent = () => JSON.parse(String(database.mock.calls[0]?.[1].body)) as unknown
const id = '00000000-0000-4000-9000-000000000001'
const score = { state: 'open', students: 10, replied: 4, median_days: 12, internships_paid: 3, internships_total: 5 }
const row = { id, name: 'Example Company', city: 'Lahore', applied: true, total: 41, ...score }

it.each(['', '/cities', `/${id}`])('/api/companies%s needs a login', async (path) => {
  expect((await request(app).get(`/api/companies${path}`)).status).toBe(401)
})

it('lists companies with their scores', async () => {
  database.mockReturnValue(json([row]))
  const res = await get('/api/companies?search=exam&city=Lahore&scored=yes&sort=reply_rate&page=1')
  expect(sent()).toEqual({
    p_search: 'exam',
    p_city: 'Lahore',
    p_paid: false,
    p_scored: true,
    p_sort: 'reply_rate',
    p_limit: 20,
    p_offset: 20,
  })
  expect(res.body).toEqual({
    companies: [
      {
        id,
        name: 'Example Company',
        city: 'Lahore',
        applied: true,
        score: { state: 'open', students: 10, replied: 4, medianDays: 12, internshipsPaid: 3, internshipsTotal: 5 },
      },
    ],
    total: 41,
    nextPage: 2,
  })
})

it('shows an empty list', async () => {
  database.mockReturnValue(json([]))
  expect((await get('/api/companies')).body).toEqual({ companies: [], total: 0 })
})

it.each(['sort=best', 'page=-1', 'paid=maybe'])('refuses %s', async (query) => {
  expect((await get(`/api/companies?${query}`)).status).toBe(400)
})

it('shows one company with the user’s own application', async () => {
  const own = { id: 'a', role: 'QA intern', status: 'applied', date_applied: '2026-12-05' }
  database.mockReturnValue(json({ id, name: 'X', city: null, website: null, refreshed_on: '2026-12-21', own, ...score }))
  const { company } = (await get(`/api/companies/${id}`)).body
  expect(company).toMatchObject({ refreshedOn: '2026-12-21', own: { dateApplied: '2026-12-05' }, score: { medianDays: 12 } })
})

it('says when a company does not exist', async () => {
  database.mockReturnValue(json(null))
  expect((await get(`/api/companies/${id}`)).status).toBe(404)
  expect((await get('/api/companies/wrong-id')).status).toBe(404)
})
