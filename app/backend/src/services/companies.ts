import { z } from 'zod'
import { databaseError } from './databaseErrors.js'
import type { UserClient } from './supabase.js'

const companyRows = z.array(z.object({ id: z.string(), name: z.string(), city: z.string().nullable() }))

export async function searchCompanies(db: UserClient, text: string) {
  const { data, error } = await db.rpc('search_companies', { p_text: text })
  if (error) throw databaseError('Could not search companies', error)
  return companyRows.parse(data)
}
