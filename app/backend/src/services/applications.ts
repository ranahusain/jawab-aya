import { z } from 'zod'
import { databaseError } from './databaseErrors.js'
import type { UserClient } from './supabase.js'

export type ApplicationForm = {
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

const detailsRow = z
  .object({
    id: z.string(),
    company_id: z.string(),
    role: z.string(),
    date_applied: z.string(),
    type: z.string().nullable(),
    source: z.string().nullable(),
    pay: z.string().nullable(),
    monthly_amount: z.number().nullable(),
    job_link: z.string().nullable(),
    job_description: z.string().nullable(),
    cv_label: z.string().nullable(),
    contact: z.string().nullable(),
    notes: z.string().nullable(),
    status: z.string(),
    interview_at: z.string().nullable(),
    ask_again_on: z.string().nullable(),
    companies: z.object({ name: z.string() }),
    status_events: z.array(z.object({ id: z.number(), status: z.string(), happened_on: z.string() })),
  })
  .transform((row) => ({
    id: row.id,
    companyId: row.company_id,
    companyName: row.companies.name,
    role: row.role,
    dateApplied: row.date_applied,
    type: row.type,
    source: row.source,
    pay: row.pay,
    monthlyAmount: row.monthly_amount,
    jobLink: row.job_link,
    jobDescription: row.job_description,
    cvLabel: row.cv_label,
    contact: row.contact,
    notes: row.notes,
    status: row.status,
    interviewAt: row.interview_at,
    askAgainOn: row.ask_again_on,
    // Oldest first.
    timeline: row.status_events
      .toSorted((a, b) => a.happened_on.localeCompare(b.happened_on) || a.id - b.id)
      .map((event) => ({ id: event.id, status: event.status, date: event.happened_on })),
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

export const listRow = z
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

export type StatusUpdate = {
  status: string
  happenedOn?: string
  // Empty means that the user didn't fill it in. Not there means "keep it".
  interviewAt?: string | null
}

const savedStatus = z
  .tuple([z.object({ event_id: z.number().nullable(), current_status: z.string() })])
  .transform(([row]) => ({ eventId: row.event_id, status: row.current_status }))

// Adds the status to the history. eventId is for Undo. It is empty when the
// history already had this status on this day.
export async function saveStatus(db: UserClient, id: string, update: StatusUpdate) {
  const { data, error } = await db.rpc('save_status', {
    p_application_id: id,
    p_status: update.status,
    p_happened_on: update.happenedOn,
    p_interview_at: update.interviewAt,
    p_change_interview: update.interviewAt !== undefined,
  })
  if (error) throw databaseError('Could not change the status', error)
  return savedStatus.parse(data)
}

// The answer is the status that the application has now.
export async function undoStatus(db: UserClient, eventId: number) {
  const { data, error } = await db.rpc('undo_status', { p_event_id: eventId })
  if (error) throw databaseError('Could not undo the status', error)
  return z.string().parse(data)
}

// "Not yet" on Home. The answer is the date when we ask again.
export async function askAgainLater(db: UserClient, id: string) {
  const { data, error } = await db.rpc('ask_again_later', { p_application_id: id })
  if (error) throw databaseError('Could not save the answer', error)
  return z.string().parse(data)
}

// The database shows each user only their own applications.
export async function getApplication(db: UserClient, id: string) {
  const { data, error } = await db
    .from('applications')
    .select(
      `id, company_id, role, date_applied, type, source, pay, monthly_amount, job_link,
      job_description, cv_label, contact, notes, status, interview_at, ask_again_on,
      companies(name), status_events(id, status, happened_on)`,
    )
    .eq('id', id)
    .eq('status_events.cancelled', false)
    .maybeSingle()
  if (error) throw databaseError('Could not read the application', error)
  return data && detailsRow.parse(data)
}

// An earlier application at the same company for a very similar role.
export async function findRepeat(db: UserClient, application: ApplicationForm) {
  const { data, error } = await db.rpc('find_repeat', {
    p_role: application.role,
    p_company_id: application.companyId,
    p_company_name: application.companyName,
  })
  if (error) throw databaseError('Could not check for a repeat', error)
  return repeatRows.parse(data)[0]
}

// The names that the database functions use for the values in the form.
const toDatabase = (form: ApplicationForm) => ({
  p_role: form.role,
  p_company_id: form.companyId,
  p_company_name: form.companyName,
  p_date_applied: form.dateApplied,
  p_type: form.type,
  p_source: form.source,
  p_pay: form.pay,
  p_monthly_amount: form.monthlyAmount,
  p_job_link: form.jobLink,
  p_job_description: form.jobDescription,
  p_cv_label: form.cvLabel,
  p_contact: form.contact,
  p_notes: form.notes,
})

export async function createApplication(db: UserClient, form: ApplicationForm) {
  const { data, error } = await db.rpc('create_application', toDatabase(form))
  if (error) throw databaseError('Could not save the application', error)
  return z.string().parse(data)
}

export async function updateApplication(db: UserClient, id: string, form: ApplicationForm) {
  const { error } = await db.rpc('update_application', { p_application_id: id, ...toDatabase(form) })
  if (error) throw databaseError('Could not change the application', error)
}

// The answer says if there was something to delete.
export async function deleteApplication(db: UserClient, id: string) {
  const { data, error } = await db.from('applications').delete().eq('id', id).select('id')
  if (error) throw databaseError('Could not delete the application', error)
  return data.length > 0
}
