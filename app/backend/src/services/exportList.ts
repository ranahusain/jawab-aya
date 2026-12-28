import { z } from 'zod'
import { makeCsv } from './csv.js'
import { databaseError } from './databaseErrors.js'
import type { UserClient } from './supabase.js'

const statusLabels: Record<string, string> = {
  applied: 'Applied',
  replied: 'Replied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
  no_reply: 'No reply',
  withdrawn: 'Withdrawn',
}

const otherLabels: Record<string, string> = {
  job: 'Job',
  internship: 'Internship',
  linkedin: 'LinkedIn',
  rozee: 'Rozee.pk',
  email: 'Email',
  company_website: 'Company website',
  referral: 'Referral',
  other: 'Other',
  paid: 'Paid',
  unpaid: 'Unpaid',
  not_sure: 'Not sure',
}

const row = z.object({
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
  companies: z.object({ name: z.string(), city: z.string().nullable() }),
  status_events: z.array(z.object({ id: z.number(), status: z.string(), happened_on: z.string() })),
})

type Row = z.output<typeof row>

// Written as 2026-12-29 11:00.
const pakistanTime = new Intl.DateTimeFormat('sv-SE', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Karachi',
})

const label = (value: string | null) => value && (otherLabels[value] ?? value)
const statusLabel = (value: string) => statusLabels[value] ?? value

const columns: Record<string, (application: Row) => string | number | null> = {
  Company: (a) => a.companies.name,
  City: (a) => a.companies.city,
  Role: (a) => a.role,
  'Date applied': (a) => a.date_applied,
  Status: (a) => statusLabel(a.status),
  'Interview (Pakistan time)': (a) => a.interview_at && pakistanTime.format(new Date(a.interview_at)),
  Type: (a) => label(a.type),
  Source: (a) => label(a.source),
  Pay: (a) => label(a.pay),
  'Monthly amount (Rs)': (a) => a.monthly_amount,
  'CV version': (a) => a.cv_label,
  Contact: (a) => a.contact,
  'Job link': (a) => a.job_link,
  'Job description': (a) => a.job_description,
  Notes: (a) => a.notes,
  Timeline: (a) =>
    a.status_events
      .toSorted((x, y) => x.happened_on.localeCompare(y.happened_on) || x.id - y.id)
      .map((event) => `${event.happened_on} ${statusLabel(event.status)}`)
      .join('; '),
}

// Supabase sends at most 1,000 rows at a time.
const pageSize = 1000

// Every application of the user, newest first.
export async function exportList(db: UserClient) {
  const applications: Row[] = []
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await db
      .from('applications')
      .select(
        `role, date_applied, type, source, pay, monthly_amount, job_link, job_description, cv_label,
        contact, notes, status, interview_at, companies(name, city), status_events(id, status, happened_on)`,
      )
      .eq('status_events.cancelled', false)
      .order('date_applied', { ascending: false })
      .order('id')
      .range(start, start + pageSize - 1)
    if (error) throw databaseError('Could not read the list', error)
    const page = z.array(row).parse(data)
    applications.push(...page)
    if (page.length < pageSize) break
  }
  const values = Object.values(columns)
  return makeCsv([Object.keys(columns), ...applications.map((application) => values.map((read) => read(application)))])
}
