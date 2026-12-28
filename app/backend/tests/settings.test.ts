import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/app.js'
import { makeCsv } from '../src/services/csv.js'
import { database, json, makeToken, useFakeSupabase } from './fakeSupabase.js'

const login = () => `Bearer ${makeToken()}`
const sent = () => JSON.parse(String(database.mock.calls[0]?.[1].body)) as unknown

beforeEach(useFakeSupabase)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it.each(['patch', 'delete'] as const)('%s /api/me needs a login', async (method) => {
  expect((await request(app)[method]('/api/me')).status).toBe(401)
  expect(database).not.toHaveBeenCalled()
})

describe('changing the profile', () => {
  const change = (body: object) => request(app).patch('/api/me').set('Authorization', login()).send(body)
  const row = { display_name: 'Ayesha', reminder_days: 7, consented_at: '2026-12-27T10:00:00+00:00' }

  it('changes only what was sent, and only for this user', async () => {
    database.mockReturnValue(json([row]))
    const res = await change({ reminderDays: 7 })
    expect(res.status).toBe(200)
    expect(res.body.profile).toMatchObject({ displayName: 'Ayesha', reminderDays: 7 })
    expect(sent()).toEqual({ reminder_days: 7 })
    expect(new URL(database.mock.calls[0]?.[0] ?? '').searchParams.get('user_id')).toBe('eq.student-a')
  })

  it('cleans the name', async () => {
    database.mockReturnValue(json([row]))
    await change({ displayName: '  Ayesha ', consentedAt: '2000-01-01' })
    expect(sent()).toEqual({ display_name: 'Ayesha' })
  })

  it.each([{}, { reminderDays: 10 }, { reminderDays: '7' }, { displayName: ' ' }, { displayName: '123' }])(
    'refuses %j',
    async (body) => {
      expect((await change(body)).status).toBe(400)
      expect(database).not.toHaveBeenCalled()
    },
  )

  it('needs setup first', async () => {
    database.mockReturnValue(json([]))
    expect((await change({ reminderDays: 7 })).status).toBe(403)
  })
})

describe('downloading the list', () => {
  const application = {
    role: 'React intern',
    date_applied: '2026-12-03',
    type: 'internship',
    source: 'rozee',
    pay: 'paid',
    monthly_amount: 60000,
    job_link: 'https://example.com/job',
    job_description: 'Line one\nLine "two", three',
    cv_label: 'CV v2',
    contact: '+92 300 0000000',
    notes: '=HYPERLINK("https://example.com")',
    status: 'interview',
    interview_at: '2026-12-29T06:00:00+00:00',
    companies: { name: 'Company A', city: null },
    status_events: [
      { id: 2, status: 'interview', happened_on: '2026-12-16' },
      { id: 1, status: 'applied', happened_on: '2026-12-03' },
    ],
  }
  const download = () => request(app).get('/api/me/export').set('Authorization', login())

  it('makes a file for Excel', async () => {
    database.mockReturnValue(json([application]))
    const res = await download()
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8')
    const [header, ...rest] = res.text.replace('\uFEFF', '').split('\r\n')
    expect(header).toContain('"Company","City","Role","Date applied","Status"')
    expect(rest.join('')).toBe(
      '"Company A","","React intern","2026-12-03","Interview","2026-12-29 11:00","Internship","Rozee.pk","Paid",' +
        '"60000","CV v2","\'+92 300 0000000","https://example.com/job","Line one\nLine ""two"", three",' +
        '"\'=HYPERLINK(""https://example.com"")","2026-12-03 Applied; 2026-12-16 Interview"',
    )
  })

  it('reads every page of a very long list', async () => {
    database.mockReturnValueOnce(json(Array(1000).fill(application))).mockReturnValueOnce(json([application]))
    const res = await download()
    expect(database).toHaveBeenCalledTimes(2)
    expect(res.text.match(/"Company A"/g)).toHaveLength(1001)
  })

  it('works for an empty list', async () => {
    database.mockReturnValue(json([]))
    expect((await download()).text.trim().split('\r\n')).toHaveLength(1)
  })

  it.each(['=1+1', '+1', '-1', '@SUM(A1)', ' =1+1', '\t=1+1'])('stops %j from running as a formula', (text) => {
    expect(makeCsv([[text]])).toBe(`\uFEFF"'${text}"\r\n`)
  })
})

describe('deleting the account', () => {
  const remove = (body?: object) => request(app).delete('/api/me').set('Authorization', login()).send(body)

  it('deletes after the user typed DELETE', async () => {
    database.mockReturnValue(json(null))
    const res = await remove({ confirm: 'DELETE' })
    expect(res.status).toBe(200)
    expect(database.mock.calls[0]?.[0]).toContain('/rpc/delete_account')
    expect(sent()).toEqual({ p_confirm: 'DELETE' })
  })

  it.each([undefined, {}, { confirm: 'delete' }, { confirm: '' }])('does nothing for %j', async (body) => {
    expect((await remove(body)).status).toBe(400)
    expect(database).not.toHaveBeenCalled()
  })
})
