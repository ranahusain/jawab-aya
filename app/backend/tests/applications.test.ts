import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/app.js'
import { database, json, makeToken, useFakeSupabase } from './fakeSupabase.js'

const id = '00000000-0000-4000-8000-000000000001'
const row = {
  id,
  role: 'React intern',
  date_applied: '2026-12-03',
  status: 'applied',
  companies: { name: 'Company A', city: 'Lahore' },
}
const application = {
  id,
  role: 'React intern',
  dateApplied: '2026-12-03',
  status: 'applied',
  companyName: 'Company A',
  companyCity: 'Lahore',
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
