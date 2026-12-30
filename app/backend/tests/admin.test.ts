import request from 'supertest'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import app from '../src/app.js'
import { database, json, makeToken, useFakeSupabase } from './fakeSupabase.js'

beforeEach(useFakeSupabase)
afterEach(() => vi.unstubAllGlobals())

const a = '00000000-0000-4000-9000-000000000001'
const b = '00000000-0000-4000-9000-000000000002'
const record = { companyName: 'Example', personCode: 'P1', dateApplied: '2026-11-01', agreed: true }

type Call = ['get' | 'post' | 'put' | 'delete', string, object?]
const calls: Call[] = [
  ['get', ''],
  ['get', `/history?companies=${a}`],
  ['put', `/companies/${a}`, { name: 'Example' }],
  ['post', `/companies/${a}/reject`],
  ['post', `/companies/${a}/merge`, { otherId: b }],
  ['post', `/companies/${a}/not-duplicate`, { otherId: b }],
  ['post', `/companies/${a}/pause`, { paused: true }],
  ['post', '/reports/1/check'],
  ['post', '/records', record],
  ['delete', '/records/1'],
  ['post', '/scores/refresh'],
]
const send = ([method, path, body]: Call) =>
  request(app)[method](`/api/admin${path}`).set('Authorization', `Bearer ${makeToken()}`).send(body)
const sent = () => ({
  name: String(database.mock.calls[0]?.[0]).split('/').at(-1),
  values: JSON.parse(String(database.mock.calls[0]?.[1].body)) as unknown,
})

it.each(calls)('%s %s needs a login', async (method, path, body) => {
  expect((await request(app)[method](`/api/admin${path}`).send(body)).status).toBe(401)
  expect(database).not.toHaveBeenCalled()
})

it.each(calls)('%s %s is refused for a normal user', async (...call) => {
  database.mockReturnValue(json({ code: 'P0001', message: 'not_admin' }, 400))
  const res = await send(call)
  expect(res.status).toBe(403)
  expect(res.body.error).toBe('Only admins can do this')
})

it('sends the page with names the website knows', async () => {
  database.mockReturnValue(json({ pending: [{ suggested_on: '2026-12-26', similar: null }], actions: [] }))
  expect((await send(['get', ''])).body).toEqual({ pending: [{ suggestedOn: '2026-12-26', similar: null }], actions: [] })
})

it('keeps the company in the address when merging', async () => {
  database.mockReturnValue(json(null))
  expect((await send(['post', `/companies/${a}/merge`, { otherId: b }])).status).toBe(200)
  expect(sent()).toEqual({ name: 'admin_merge', values: { p_keep_id: a, p_other_id: b } })
})

it('completes a web address', async () => {
  database.mockReturnValue(json(null))
  await send(['put', `/companies/${a}`, { name: ' Example ', city: '', website: 'example.com' }])
  expect(sent().values).toMatchObject({ p_name: 'Example', p_website: 'https://example.com' })
})

it.each([
  ['a name instead of a code', { personCode: 'Ayesha' }, 'personCode'],
  ['no agreement', { agreed: false }, 'agreed'],
  ['a wrong date', { dateApplied: '2026-02-31' }, 'dateApplied'],
  ['no company', { companyName: ' ' }, 'companyName'],
])('refuses a record with %s', async (_name, change, field) => {
  const res = await send(['post', '/records', { ...record, ...change }])
  expect(res.status).toBe(400)
  expect(res.body.fields).toHaveProperty(field)
  expect(database).not.toHaveBeenCalled()
})

it('says when a person is already there', async () => {
  database.mockReturnValue(json({ code: 'P0001', message: 'record_exists' }, 400))
  expect((await send(['post', '/records', record])).status).toBe(409)
})

it('tells Settings who is an admin', async () => {
  database.mockReturnValue(json(false))
  const res = await request(app).get('/api/me/admin').set('Authorization', `Bearer ${makeToken()}`)
  expect(res.body).toEqual({ isAdmin: false })
})

const report = (body: object) =>
  request(app).post(`/api/companies/${a}/reports`).set('Authorization', `Bearer ${makeToken()}`).send(body)

it('sends a report', async () => {
  database.mockReturnValue(json(null))
  expect((await report({ reason: 'works_here', message: ' Hello ' })).status).toBe(201)
  expect(sent().values).toEqual({ p_company_id: a, p_reason: 'works_here', p_message: 'Hello' })
})

it('refuses a report without a reason, or with the automatic one', async () => {
  expect((await report({})).body.fields).toEqual({ reason: 'Choose one first' })
  expect((await report({ reason: 'many_entries' })).status).toBe(400)
})
