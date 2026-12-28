import { z } from 'zod'
import { listRow } from './applications.js'
import { databaseError } from './databaseErrors.js'
import type { UserClient } from './supabase.js'

const homePage = z
  .object({
    sent: z.number(),
    replies: z.number(),
    interviews: z.number(),
    waiting: z.number(),
    sources: z.array(z.object({ source: z.string(), sent: z.number(), replies: z.number() })),
    next_interview: z
      .object({ id: z.string(), role: z.string(), company_name: z.string(), interview_at: z.string() })
      .nullable(),
    questions: z.number(),
    question: z
      .object({
        id: z.string(),
        role: z.string(),
        company_name: z.string(),
        date_applied: z.string(),
        source: z.string().nullable(),
      })
      .nullable(),
    latest: z.array(listRow),
  })
  .transform(({ next_interview: interview, question, questions, sources, latest, ...totals }) => ({
    totals,
    sources,
    nextInterview: interview && {
      id: interview.id,
      role: interview.role,
      companyName: interview.company_name,
      interviewAt: interview.interview_at,
    },
    // The application to ask about first, and how many there are.
    question: question && {
      id: question.id,
      role: question.role,
      companyName: question.company_name,
      dateApplied: question.date_applied,
      source: question.source,
    },
    questionCount: questions,
    latest: latest.map((row) => row.application),
  }))

export async function getHome(db: UserClient) {
  const { data, error } = await db.rpc('home_page')
  if (error) throw databaseError('Could not read Home', error)
  return homePage.parse(data)
}
