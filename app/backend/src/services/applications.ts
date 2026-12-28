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
