import { databaseError } from './databaseErrors.js'
import type { UserClient } from './supabase.js'

// Runs one of the admin functions in the database. Each of them first checks
// that the signed-in user is an admin.
async function run(db: UserClient, name: string, values: object = {}): Promise<unknown> {
  const { data, error } = await db.rpc(name, values)
  if (error) throw databaseError(`Could not run ${name}`, error)
  return data
}

// The database writes suggested_on, and the website reads suggestedOn.
function toCamelCase(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toCamelCase)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, inside]) => [
      key.replace(/_(\w)/g, (_match, letter: string) => letter.toUpperCase()),
      toCamelCase(inside),
    ]),
  )
}

export const isAdmin = async (db: UserClient) => (await run(db, 'is_admin')) === true

export const getAdminPage = async (db: UserClient) => toCamelCase(await run(db, 'admin_page'))

export const getHistory = async (db: UserClient, companyIds: string[]) =>
  toCamelCase(await run(db, 'admin_history', { p_company_ids: companyIds }))

export type CompanyDetails = { name: string; city?: string; website?: string }

// Also approves a company that is still new.
export const saveCompany = (db: UserClient, id: string, { name, city, website }: CompanyDetails) =>
  run(db, 'admin_save_company', { p_company_id: id, p_name: name, p_city: city, p_website: website })

export const rejectCompany = (db: UserClient, id: string) => run(db, 'admin_reject_company', { p_company_id: id })

export const mergeCompanies = (db: UserClient, keepId: string, otherId: string) =>
  run(db, 'admin_merge', { p_keep_id: keepId, p_other_id: otherId })

export const markNotDuplicate = (db: UserClient, firstId: string, secondId: string) =>
  run(db, 'admin_not_duplicate', { p_first_id: firstId, p_second_id: secondId })

export const pauseScore = (db: UserClient, id: string, paused: boolean) =>
  run(db, 'admin_pause', { p_company_id: id, p_paused: paused })

export const checkReport = (db: UserClient, id: number) => run(db, 'admin_check_report', { p_report_id: id })

export const refreshScores = (db: UserClient) => run(db, 'admin_refresh_scores')

export type CollectedRecord = {
  companyId?: string
  companyName?: string
  companyCity?: string
  personCode: string
  dateApplied: string
  repliedOn?: string
  type?: string
  pay?: string
}

export const addRecord = (db: UserClient, record: CollectedRecord) =>
  run(db, 'admin_add_record', {
    p_company_id: record.companyId,
    p_company_name: record.companyName,
    p_company_city: record.companyCity,
    p_person_code: record.personCode,
    p_date_applied: record.dateApplied,
    p_replied_on: record.repliedOn,
    p_type: record.type,
    p_pay: record.pay,
  })

export const deleteRecord = (db: UserClient, id: number) => run(db, 'admin_delete_record', { p_record_id: id })
