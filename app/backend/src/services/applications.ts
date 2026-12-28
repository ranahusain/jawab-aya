import { z } from 'zod'
import { databaseError } from './databaseErrors.js'
import type { UserClient } from './supabase.js'

export type NewApplication = {
  companyId?: string
  companyName: string
  role: string
  dateApplied: string
  type?: string
  source?: string
  pay?: string
  monthlyAmount?: number
  jobLink?: string
  jobDescription?: string
  cvLabel?: string
  contact?: string
  notes?: string
}

const summaryRow = z
  .object({
    id: z.string(),
    role: z.string(),
    date_applied: z.string(),
    status: z.string(),
    companies: z.object({ name: z.string(), city: z.string().nullable() }),
  })
  .transform((row) => ({
    id: row.id,
    role: row.role,
    dateApplied: row.date_applied,
    status: row.status,
    companyName: row.companies.name,
    companyCity: row.companies.city,
  }))

const repeatRows = z.array(
  z
    .object({ id: z.string(), role: z.string(), company_name: z.string(), date_applied: z.string() })
    .transform((row) => ({
      id: row.id,
      role: row.role,
      companyName: row.company_name,
      dateApplied: row.date_applied,
    })),
)

const listRow = z
  .object({
    id: z.string(),
    role: z.string(),
    company_name: z.string(),
    company_city: z.string().nullable(),
    date_applied: z.string(),
    source: z.string().nullable(),
    status: z.string(),
    status_on: z.string(),
    interview_at: z.string().nullable(),
    total: z.number(),
  })
  .transform((row) => ({
    total: row.total,
    application: {
      id: row.id,
      role: row.role,
      companyName: row.company_name,
      companyCity: row.company_city,
      dateApplied: row.date_applied,
      source: row.source,
      status: row.status,
      statusOn: row.status_on,
      interviewAt: row.interview_at,
    },
  }))

export type ListFilters = {
  search?: string
  status?: string
  source?: string
  from?: string
  until?: string
  oldestFirst: boolean
}

const pageSize = 20

// Pages start at 0. There is no nextPage after the last one.
export async function listApplications(db: UserClient, filters: ListFilters, page: number) {
  const { data, error } = await db.rpc('list_applications', {
    p_search: filters.search,
    p_status: filters.status,
    p_source: filters.source,
    p_from: filters.from,
    p_until: filters.until,
    p_oldest_first: filters.oldestFirst,
    p_offset: page * pageSize,
    p_limit: pageSize,
  })
  if (error) throw databaseError('Could not list the applications', error)
  const rows = z.array(listRow).parse(data)
  const total = rows[0]?.total ?? 0
  return {
    applications: rows.map((row) => row.application),
    total,
    nextPage: total > (page + 1) * pageSize ? page + 1 : undefined,
  }
}

// Adds the status to the history. The answer is the number to use for Undo.
export async function addStatus(db: UserClient, id: string, status: string) {
  const { data, error } = await db.rpc('add_status', { p_application_id: id, p_status: status })
  if (error) throw databaseError('Could not change the status', error)
  return z.number().parse(data)
}

// The answer is the status that the application has now.
export async function undoStatus(db: UserClient, eventId: number) {
  const { data, error } = await db.rpc('undo_status', { p_event_id: eventId })
  if (error) throw databaseError('Could not undo the status', error)
  return z.string().parse(data)
}

// The database shows each user only their own applications.
export async function getApplication(db: UserClient, id: string) {
  const { data, error } = await db
    .from('applications')
    .select('id, role, date_applied, status, companies(name, city)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw databaseError('Could not read the application', error)
  return data && summaryRow.parse(data)
}

// An earlier application at the same company for a very similar role.
export async function findRepeat(db: UserClient, application: NewApplication) {
  const { data, error } = await db.rpc('find_repeat', {
    p_role: application.role,
    p_company_id: application.companyId,
    p_company_name: application.companyName,
  })
  if (error) throw databaseError('Could not check for a repeat', error)
  return repeatRows.parse(data)[0]
}

export async function createApplication(db: UserClient, application: NewApplication) {
  const { data, error } = await db.rpc('create_application', {
    p_role: application.role,
    p_company_id: application.companyId,
    p_company_name: application.companyName,
    p_date_applied: application.dateApplied,
    p_type: application.type,
    p_source: application.source,
    p_pay: application.pay,
    p_monthly_amount: application.monthlyAmount,
    p_job_link: application.jobLink,
    p_job_description: application.jobDescription,
    p_cv_label: application.cvLabel,
    p_contact: application.contact,
    p_notes: application.notes,
  })
  if (error) throw databaseError('Could not save the application', error)
  return z.string().parse(data)
}
