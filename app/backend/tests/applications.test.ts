import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/app.js'
import { database, json, makeToken, useFakeSupabase } from './fakeSupabase.js'

const id = '00000000-0000-4000-8000-000000000001'
const row = {
  id,
  company_id: 'company-a',
  role: 'React intern',
  date_applied: '2026-12-03',
  type: 'internship',
  source: 'linkedin',
  pay: 'paid',
  monthly_amount: 60000,
  job_link: null,
  job_description: null,
  cv_label: 'CV v2',
  contact: null,
  notes: null,
  status: 'interview',
  interview_at: '2026-12-29T06:00:00+00:00',
  ask_again_on: null,
  companies: { name: 'Company A' },
  status_events: [
    { id: 3, status: 'interview', happened_on: '2026-12-16' },
    { id: 4, status: 'replied', happened_on: '2026-12-14' },
    { id: 1, status: 'applied', happened_on: '2026-12-03' },
  ],
}
const application = {
  id,
  companyId: 'company-a',
  companyName: 'Company A',
  role: 'React intern',
  dateApplied: '2026-12-03',
  type: 'internship',
  source: 'linkedin',
  pay: 'paid',
  monthlyAmount: 60000,
  jobLink: null,
  jobDescription: null,
  cvLabel: 'CV v2',
  contact: null,
  notes: null,
  status: 'interview',
  interviewAt: '2026-12-29T06:00:00+00:00',
  askAgainOn: null,
  timeline: [
    { id: 1, status: 'applied', date: '2026-12-03' },
    { id: 4, status: 'replied', date: '2026-12-14' },
    { id: 3, status: 'interview', date: '2026-12-16' },
  ],
}
const valid = { companyName: 'Company A', role: 'React intern', dateApplied: '2026-12-03' }

const login = () => `Bearer ${makeToken()}`
const save = (body: object) =>
  request(app).post('/api/applications').set('Authorization', login()).send(body)

// The name of the database function that a call was made to, and what it was sent.
const calls = () => database.mock.calls.map(([url]) => new URL(url).pathname.split('/').at(-1))
const sentTo = (name: string) => {
  const call = database.mock.calls.find(([url]) => new URL(url).pathname.endsWith(`/${name}`))
  return JSON.parse(String(call?.[1].body)) as Record<string, unknown>
}

beforeEach(useFakeSupabase)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('saving an application', () => {
  const answer = (changes: Record<string, () => Response> = {}) =>
    database.mockImplementation((url) => {
      const name = new URL(url).pathname.split('/').at(-1) ?? ''
      const answers: Record<string, () => Response> = {
        find_repeat: () => json([]),
        create_application: () => json(id),
        applications: () => json([row]),
        ...changes,
      }
      return answers[name]?.() ?? json({}, 404)
    })

  it('needs a login', async () => {
    const res = await request(app).post('/api/applications').send(valid)
    expect(res.status).toBe(401)
  })

  it('saves the three required values', async () => {
    answer()
    const res = await save(valid)
    expect(res.status).toBe(201)
    expect(res.body).toEqual({ application })
    expect(sentTo('create_application')).toEqual({
      p_company_name: 'Company A',
      p_role: 'React intern',
      p_date_applied: '2026-12-03',
    })
  })

  it('cleans the optional values', async () => {
    answer()
    await save({ ...valid, jobLink: 'www.linkedin.com/jobs/1', cvLabel: ' CV v2 ', notes: '  ', monthlyAmount: 60000 })
    expect(sentTo('create_application')).toMatchObject({
      p_job_link: 'https://www.linkedin.com/jobs/1',
      p_cv_label: 'CV v2',
      p_monthly_amount: 60000,
    })
    expect(sentTo('create_application')).not.toHaveProperty('p_notes')
  })

  it('warns about a repeat and saves nothing', async () => {
    answer({
      find_repeat: () =>
        json([{ id, role: 'React intern', company_name: 'Company A', date_applied: '2026-12-03' }]),
    })
    const res = await save(valid)
    expect(res.status).toBe(409)
    expect(res.body.repeat).toEqual({ id, role: 'React intern', companyName: 'Company A', dateApplied: '2026-12-03' })
    expect(calls()).toEqual(['find_repeat'])
  })

  it('saves a repeat when the user wants it', async () => {
    answer()
    const res = await save({ ...valid, saveAnyway: true })
    expect(res.status).toBe(201)
    expect(calls()).not.toContain('find_repeat')
  })

  it('says what is wrong with each field', async () => {
    const res = await save({ companyName: ' ', role: '', dateApplied: 'yesterday' })
    expect(res.status).toBe(400)
    expect(res.body.fields).toEqual({
      companyName: 'Enter the company name',
      role: 'Enter the role you applied for',
      dateApplied: 'Enter the date you applied',
    })
    expect(database).not.toHaveBeenCalled()
  })

  it.each(['javascript:alert(1)', 'ftp://example.com', 'data:text/html,hi', 'not a link', 'https://'])(
    'refuses the link %s',
    async (jobLink) => {
      const res = await save({ ...valid, jobLink })
      expect(res.status).toBe(400)
      expect(res.body.fields).toEqual({ jobLink: 'Enter a link such as https://example.com' })
    },
  )

  it.each([
    ['date_in_future', 400, 'The date can’t be in the future'],
    ['daily_limit', 429, 'You can add 30 applications a day. Try again tomorrow.'],
    ['setup_needed', 403, 'Finish setup first'],
  ])('explains the database answer %s', async (code, status, message) => {
    answer({ create_application: () => json({ code: 'P0001', message: code }, 400) })
    const res = await save(valid)
    expect(res.status).toBe(status)
    expect(res.body.error).toBe(message)
  })
})

describe('reading an application', () => {
  const read = (value: string) => request(app).get(`/api/applications/${value}`).set('Authorization', login())

  it('shows the user’s own application', async () => {
    database.mockReturnValue(json([row]))
    expect((await read(id)).body).toEqual({ application })
  })

  it('says the same for a missing one and for someone else’s', async () => {
    database.mockReturnValue(json([]))
    expect((await read(id)).status).toBe(404)
    expect((await read('abc')).status).toBe(404)
  })
})

describe('company search', () => {
  const search = (q: string) => request(app).get('/api/companies/search').query({ q }).set('Authorization', login())

  it('returns suggestions', async () => {
    const companies = [{ id, name: 'Company A', city: null }]
    database.mockReturnValue(json(companies))
    const res = await search(' Compny ')
    expect(res.body).toEqual({ companies })
    expect(sentTo('search_companies')).toEqual({ p_text: 'Compny' })
  })

  it('needs at least two letters', async () => {
    expect((await search('c')).status).toBe(400)
    expect(database).not.toHaveBeenCalled()
  })
})

describe('the list', () => {
  const list = (query: object = {}) =>
    request(app).get('/api/applications').query(query).set('Authorization', login())
  const listRow = {
    id,
    role: 'React intern',
    company_name: 'Company A',
    company_city: null,
    date_applied: '2026-12-03',
    source: 'linkedin',
    status: 'interview',
    status_on: '2026-12-20',
    interview_at: '2026-12-29T06:00:00+00:00',
    total: 21,
  }

  afterEach(() => vi.useRealTimers())

  it('returns one page with the total', async () => {
    database.mockReturnValue(json([listRow]))
    const res = await list()
    expect(res.body).toEqual({
      applications: [
        {
          id,
          role: 'React intern',
          companyName: 'Company A',
          companyCity: null,
          dateApplied: '2026-12-03',
          source: 'linkedin',
          status: 'interview',
          statusOn: '2026-12-20',
          interviewAt: '2026-12-29T06:00:00+00:00',
        },
      ],
      total: 21,
      nextPage: 1,
    })
    database.mockReturnValue(json([listRow]))
    expect((await list({ page: 1 })).body).not.toHaveProperty('nextPage')
  })

  it('sends the search, filters and sorting', async () => {
    database.mockReturnValue(json([]))
    const res = await list({ search: ' react ', status: 'applied', source: 'email', sort: 'oldest', page: 2 })
    expect(res.body).toEqual({ applications: [], total: 0 })
    expect(sentTo('list_applications')).toEqual({
      p_search: 'react',
      p_status: 'applied',
      p_source: 'email',
      p_oldest_first: true,
      p_offset: 40,
      p_limit: 20,
    })
  })

  it.each([
    ['week', { p_from: '2026-12-22' }],
    ['month', { p_from: '2026-11-29' }],
    ['older', { p_until: '2026-11-28' }],
  ])('uses the date in Pakistan for %s', async (date, expected) => {
    // Already 29 December in Pakistan.
    vi.useFakeTimers({ now: new Date('2026-12-28T20:00:00Z'), toFake: ['Date'] })
    database.mockReturnValue(json([]))
    await list({ date })
    expect(sentTo('list_applications')).toMatchObject(expected)
  })

  it('refuses a filter that doesn’t exist', async () => {
    expect((await list({ status: 'maybe' })).status).toBe(400)
    expect(database).not.toHaveBeenCalled()
  })
})

describe('changing the status', () => {
  const send = (path: string, body: object) =>
    request(app).post(`/api/applications/${path}`).set('Authorization', login()).send(body)

  const saved = (event_id: number | null, current_status: string) => json([{ event_id, current_status }])

  it('adds a status and says how to undo it', async () => {
    database.mockReturnValue(saved(7, 'replied'))
    const res = await send(`${id}/status`, { status: 'replied' })
    expect(res.body).toEqual({ eventId: 7, status: 'replied' })
    expect(sentTo('save_status')).toEqual({
      p_application_id: id,
      p_status: 'replied',
      p_change_interview: false,
    })
  })

  it('saves the date and the interview time', async () => {
    database.mockReturnValue(saved(null, 'interview'))
    const body = { status: 'interview', happenedOn: '2026-12-16', interviewAt: '2026-12-29T11:00:00+05:00' }
    expect((await send(`${id}/status`, body)).body).toEqual({ eventId: null, status: 'interview' })
    expect(sentTo('save_status')).toMatchObject({
      p_happened_on: '2026-12-16',
      p_interview_at: '2026-12-29T11:00:00+05:00',
      p_change_interview: true,
    })
  })

  it('can clear the interview time', async () => {
    database.mockReturnValue(saved(8, 'interview'))
    await send(`${id}/status`, { status: 'interview', interviewAt: null })
    expect(sentTo('save_status')).toMatchObject({ p_interview_at: null, p_change_interview: true })
  })

  it('undoes a status', async () => {
    database.mockReturnValue(json('applied'))
    const res = await send(`${id}/undo`, { eventId: 7 })
    expect(res.body).toEqual({ status: 'applied' })
    expect(sentTo('undo_status')).toEqual({ p_event_id: 7 })
  })

  it('refuses wrong values', async () => {
    expect((await send(`${id}/status`, { status: 'maybe' })).status).toBe(400)
    expect((await send(`${id}/status`, { status: 'offer', happenedOn: '16 Dec' })).status).toBe(400)
    // Without a time zone we can't know the exact moment.
    expect((await send(`${id}/status`, { status: 'interview', interviewAt: '2026-12-29T11:00' })).status).toBe(400)
    expect((await send('abc/status', { status: 'replied' })).status).toBe(404)
    expect((await send(`${id}/undo`, { eventId: '7' })).status).toBe(400)
    expect(database).not.toHaveBeenCalled()
  })

  it.each([
    ['application_not_found', 404],
    ['status_not_found', 409],
  ])('explains the database answer %s', async (code, status) => {
    database.mockReturnValue(json({ code: 'P0001', message: code }, 400))
    expect((await send(`${id}/undo`, { eventId: 7 })).status).toBe(status)
  })
})

describe('editing an application', () => {
  const edit = (body: object) =>
    request(app).put(`/api/applications/${id}`).set('Authorization', login()).send(body)

  it('saves the whole form', async () => {
    database.mockImplementation((url) => (url.includes('/rpc/') ? json(null) : json([row])))
    const res = await edit({ ...valid, notes: ' Ask about hours ', cvLabel: '' })
    expect(res.body).toEqual({ application })
    expect(sentTo('update_application')).toEqual({
      p_application_id: id,
      p_company_name: 'Company A',
      p_role: 'React intern',
      p_date_applied: '2026-12-03',
      p_notes: 'Ask about hours',
    })
  })

  it('refuses wrong values', async () => {
    const res = await edit({ ...valid, role: ' ' })
    expect(res.status).toBe(400)
    expect(res.body.fields).toEqual({ role: 'Enter the role you applied for' })
    expect(database).not.toHaveBeenCalled()
  })

  it.each([
    ['application_not_found', 404],
    ['date_after_status', 400],
  ])('explains the database answer %s', async (code, status) => {
    database.mockReturnValue(json({ code: 'P0001', message: code }, 400))
    expect((await edit(valid)).status).toBe(status)
  })
})

describe('deleting an application', () => {
  const remove = () => request(app).delete(`/api/applications/${id}`).set('Authorization', login())

  it('deletes only the chosen one', async () => {
    database.mockReturnValue(json([{ id }]))
    expect((await remove()).status).toBe(200)
    const [url, init] = database.mock.calls[0] ?? []
    expect(init?.method).toBe('DELETE')
    expect(new URL(String(url)).searchParams.get('id')).toBe(`eq.${id}`)
  })

  it('says when there is nothing to delete', async () => {
    database.mockReturnValue(json([]))
    expect((await remove()).status).toBe(404)
  })
})

describe('the calendar file', () => {
  const calendar = () => request(app).get(`/api/applications/${id}/calendar`).set('Authorization', login())

  it('opens as 11:00 AM in Pakistan', async () => {
    database.mockReturnValue(json([row]))
    const res = await calendar()
    expect(res.headers['content-type']).toContain('text/calendar')
    expect(res.text).toContain('\r\nDTSTART:20261229T060000Z\r\nDTEND:20261229T070000Z\r\n')
    expect(res.text).toContain('SUMMARY:Interview: React intern\\, Company A\r\n')
  })

  it('keeps every line short, also in Urdu', async () => {
    const role = 'سافٹ ویئر انجینئر '.repeat(6).trim()
    database.mockReturnValue(json([{ ...row, role }]))
    const { text } = await calendar()
    expect(text.split('\r\n').every((line: string) => Buffer.byteLength(line) <= 75)).toBe(true)
    expect(text.replaceAll('\r\n ', '')).toContain(role)
  })

  it('needs an interview time', async () => {
    database.mockReturnValue(json([{ ...row, interview_at: null }]))
    expect((await calendar()).status).toBe(404)
  })
})
