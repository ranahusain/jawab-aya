import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../src/app.js'
import { database, json, makeToken, useFakeSupabase } from './fakeSupabase.js'

const id = '00000000-0000-4000-8000-000000000001'
const login = () => `Bearer ${makeToken()}`

beforeEach(useFakeSupabase)
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Home', () => {
  const home = () => request(app).get('/api/home').set('Authorization', login())

  it('needs a login', async () => {
    expect((await request(app).get('/api/home')).status).toBe(401)
    expect(database).not.toHaveBeenCalled()
  })

  it('sends everything the page shows', async () => {
    database.mockReturnValue(
      json({
        sent: 5,
        replies: 2,
        interviews: 1,
        waiting: 2,
        sources: [{ source: 'linkedin', sent: 2, replies: 1 }],
        next_interview: {
          id,
          role: 'React intern',
          company_name: 'Company A',
          interview_at: '2026-12-29T06:00:00+00:00',
        },
        questions: 1,
        question: {
          id,
          role: 'Junior developer',
          company_name: 'Company B',
          date_applied: '2026-12-05',
          source: 'rozee',
        },
        latest: [
          {
            id,
            role: 'Backend developer',
            company_name: 'Company E',
            company_city: null,
            date_applied: '2026-12-22',
            source: 'company_website',
            status: 'applied',
            status_on: '2026-12-22',
            interview_at: null,
            total: 5,
            place: 1,
          },
        ],
      }),
    )
    const res = await home()
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      totals: { sent: 5, replies: 2, interviews: 1, waiting: 2 },
      sources: [{ source: 'linkedin', sent: 2, replies: 1 }],
      nextInterview: { id, companyName: 'Company A', interviewAt: '2026-12-29T06:00:00+00:00' },
      question: { id, companyName: 'Company B', dateApplied: '2026-12-05', source: 'rozee' },
      questionCount: 1,
      latest: [{ companyName: 'Company E', status: 'applied' }],
    })
  })

  it('works for a new user', async () => {
    database.mockReturnValue(
      json({
        sent: 0,
        replies: 0,
        interviews: 0,
        waiting: 0,
        sources: [],
        next_interview: null,
        questions: 0,
        question: null,
        latest: [],
      }),
    )
    expect((await home()).body).toEqual({
      totals: { sent: 0, replies: 0, interviews: 0, waiting: 0 },
      sources: [],
      nextInterview: null,
      question: null,
      questionCount: 0,
      latest: [],
    })
  })

  it('hides the reason when the database fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    database.mockReturnValue(json({ message: 'secret detail', code: 'XX000' }, 500))
    const res = await home()
    expect(res.status).toBe(500)
    expect(res.text).not.toContain('secret')
  })
})

describe('answering "Not yet"', () => {
  const answer = (application: string) =>
    request(app).post(`/api/applications/${application}/not-yet`).set('Authorization', login())

  it('sends the date when we ask again', async () => {
    database.mockReturnValue(json('2027-01-11'))
    const res = await answer(id)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ askAgainOn: '2027-01-11' })
  })

  it('knows when the application doesn’t exist', async () => {
    database.mockReturnValue(json({ code: 'P0001', message: 'application_not_found' }, 400))
    expect((await answer(id)).status).toBe(404)
    expect((await answer('something')).status).toBe(404)
  })
})
