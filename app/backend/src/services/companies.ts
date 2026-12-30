import { z } from 'zod'
import { HttpError } from '../middleware/errors.js'
import { databaseError } from './databaseErrors.js'
import type { UserClient } from './supabase.js'

const companyRows = z.array(z.object({ id: z.string(), name: z.string(), city: z.string().nullable() }))

export async function searchCompanies(db: UserClient, text: string) {
  const { data, error } = await db.rpc('search_companies', { p_text: text })
  if (error) throw databaseError('Could not search companies', error)
  return companyRows.parse(data)
}

// The database leaves out every number the user may not see.
const scoreColumns = {
  state: z.enum(['open', 'locked', 'paused', 'unlisted', 'rejected']),
  students: z.number().nullable(),
  replied: z.number().nullable(),
  median_days: z.number().nullable(),
  internships_paid: z.number().nullable(),
  internships_total: z.number().nullable(),
}
const scoreRow = z.object(scoreColumns).transform((row) => ({
  state: row.state,
  students: row.students,
  replied: row.replied,
  medianDays: row.median_days,
  internshipsPaid: row.internships_paid,
  internshipsTotal: row.internships_total,
}))

const listRow = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string().nullable(),
  applied: z.boolean(),
  total: z.number(),
  ...scoreColumns,
})

const pageSize = 20

type ListOptions = {
  search?: string
  city?: string
  paid: boolean
  scored: boolean
  sort: string
  page: number
}

export async function listCompanies(db: UserClient, { search, city, paid, scored, sort, page }: ListOptions) {
  const { data, error } = await db.rpc('list_companies', {
    p_search: search || null,
    p_city: city || null,
    p_paid: paid,
    p_scored: scored,
    p_sort: sort,
    p_limit: pageSize,
    p_offset: page * pageSize,
  })
  if (error) throw databaseError('Could not list the companies', error)
  const rows = z.array(listRow).parse(data)
  const total = rows[0]?.total ?? 0
  return {
    companies: rows.map(({ id, name, city, applied, total: _total, ...score }) => ({
      id,
      name,
      city,
      applied,
      score: scoreRow.parse(score),
    })),
    total,
    nextPage: total > (page + 1) * pageSize ? page + 1 : undefined,
  }
}

export async function listCities(db: UserClient) {
  const { data, error } = await db.rpc('list_company_cities')
  if (error) throw databaseError('Could not list the cities', error)
  return z.array(z.string()).parse(data)
}

const companyPage = z
  .object({
    id: z.string(),
    name: z.string(),
    city: z.string().nullable(),
    website: z.string().nullable(),
    refreshed_on: z.string().nullable(),
    own: z
      .object({ id: z.string(), role: z.string(), status: z.string(), date_applied: z.string() })
      .nullable(),
    ...scoreColumns,
  })
  .transform(({ id, name, city, website, refreshed_on: refreshedOn, own, ...score }) => ({
    id,
    name,
    city,
    website,
    refreshedOn,
    score: scoreRow.parse(score),
    own: own && { id: own.id, role: own.role, status: own.status, dateApplied: own.date_applied },
  }))

export async function reportCompany(db: UserClient, id: string, reason: string, message?: string) {
  const { error } = await db.rpc('report_company', { p_company_id: id, p_reason: reason, p_message: message })
  if (error) throw databaseError('Could not save the report', error)
}

export async function getCompany(db: UserClient, id: string) {
  const notFound = () => new HttpError(404, 'This company doesn’t exist')
  if (!z.uuid().safeParse(id).success) throw notFound()
  const { data, error } = await db.rpc('get_company', { p_company_id: id })
  if (error) throw databaseError('Could not read the company', error)
  if (!data) throw notFound()
  return companyPage.parse(data)
}
